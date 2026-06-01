
const path = require('path');
// Load env vars from server root (one level up from scripts)
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), override: true });

const XLSX = require('xlsx');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const { initDatabase, run, query, queryOne, closeDatabase } = require('../db');

const EXCEL_PATH = 'F:\\OA\\doc\\成都机动车环保技术有限公司在职员工20251217.xls';
const DEFAULT_PASS = 'cdvept123456';

async function importEmployees() {
    try {
        console.log('Connecting to database...');
        await initDatabase();

        // 1. Read Excel
        console.log(`Reading Excel file: ${EXCEL_PATH}`);
        const workbook = XLSX.readFile(EXCEL_PATH);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        // Convert to JSON with array of arrays to handle headers manually or blindly
        const rawData = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        // Headers are likely row 0: [ '姓名', '部门', '部门主管', '职位', '电话' ]
        const data = rawData.slice(1).filter(row => row.length > 0);
        console.log(`Found ${data.length} rows.`);

        // 2. Load Existing Data
        const deptMap = new Map(); // Name -> ID
        const depts = await query('SELECT id, name FROM departments');
        depts.forEach(d => deptMap.set(d.name, d.id));
        console.log(`Loaded ${deptMap.size} existing departments.`);

        const userMapByPhone = new Map(); // Phone -> ID
        const userMapByName = new Map(); // RealName -> ID

        const existingUsers = await query('SELECT id, phone, real_name, username FROM users');
        existingUsers.forEach(u => {
            if (u.phone) userMapByPhone.set(u.phone, u.id);
            if (u.real_name) userMapByName.set(u.real_name, u.id);
        });

        // 3. Prepare Password Hash
        const hashedPassword = await bcrypt.hash(DEFAULT_PASS, 10);

        // 4. Process Rows
        const deptSupervisorMap = new Map(); // DeptName -> SupervisorName

        for (const row of data) {
            // row: [Name, Dept, Supervisor, Position, Phone]
            const name = row[0];
            const deptName = row[1];
            const supervisorName = row[2];
            const position = row[3];
            let phone = row[4] ? String(row[4]) : null;

            if (!name) {
                console.log(`Skipping row without name: ${JSON.stringify(row)}`);
                continue;
            }

            // -- Department --
            let deptId = deptMap.get(deptName);
            if (!deptId && deptName) {
                deptId = `dept-${uuidv4().substring(0, 8)}`;
                await run('INSERT INTO departments (id, name, parent_id) VALUES ($1, $2, $3)', [deptId, deptName, 'dept-company']);
                deptMap.set(deptName, deptId);
                console.log(`Created new department: ${deptName} (${deptId})`);
            }

            if (supervisorName && deptName) {
                deptSupervisorMap.set(deptName, supervisorName);
            }

            // -- User --
            // Strategy: Match by Phone first, then by Name.
            let userId = phone ? userMapByPhone.get(phone) : null;
            if (!userId) {
                userId = userMapByName.get(name);
                if (userId) console.log(`Matched user by Name: ${name} (Phone: ${phone})`);
            }

            const email = phone ? `${phone}@cdvept.com` : `u_${uuidv4().substring(0, 8)}@cdvept.com`;

            if (userId) {
                // Update
                // Update phone and username if they are different? User said username = phone.
                // We should update username if it's different, but be careful of conflicts?
                // Let's assume we force update username to phone if phone is present.

                try {
                    await run(`
              UPDATE users 
              SET real_name = $1, department_id = $2, position = $3, phone = $4, username = $5, email = $6, updated_at = NOW()
              WHERE id = $7
            `, [name, deptId, position, phone, phone || name, email, userId]); // Note: using phone as username might conflict if another user has it. 
                    // Better to update username only if phone is valid.
                    console.log(`Updated user: ${name}`);
                } catch (e) {
                    console.error(`Failed to update user ${name}: ${e.message}`);
                }
            } else {
                // Create
                userId = uuidv4();
                // Use phone as username. If no phone, use name (risky) or random.
                // Excel likely has phone for everyone.
                const username = phone || `user_${uuidv4().substring(0, 8)}`;

                try {
                    await run(`
            INSERT INTO users (id, username, email, password, real_name, phone, department_id, position, status, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', NOW(), NOW())
          `, [userId, username, email, hashedPassword, name, phone, deptId, position]);
                    console.log(`Created user: ${name}`);

                    // Update maps
                    if (phone) userMapByPhone.set(phone, userId);
                    userMapByName.set(name, userId);
                } catch (e) {
                    console.error(`Failed to create user ${name}: ${e.message}`);
                }
            }
        }

        // 5. Link Supervisors
        console.log('Linking supervisors...');

        // Refresh user cache to get all IDs by Name for lookup
        const allUsers = await query('SELECT id, real_name, department_id FROM users');
        // Create a lookup: Name -> ID. Handle duplicates by preferring same department?
        // Complex if Name is duplicated.
        const nameToUserIds = new Map(); // Name -> [UserObj, ...]
        allUsers.forEach(u => {
            if (!nameToUserIds.has(u.real_name)) nameToUserIds.set(u.real_name, []);
            nameToUserIds.get(u.real_name).push(u);
        });

        for (const [dName, sName] of deptSupervisorMap) {
            const dId = deptMap.get(dName);
            if (!dId) continue;

            const candidates = nameToUserIds.get(sName);
            if (!candidates || candidates.length === 0) {
                console.warn(`Supervisor not found for ${dName}: ${sName}`);
                continue;
            }

            // Pick best candidate: Prefer one in the same department?
            // But supervisor might be managing the department they are in.
            // Actually, if we just imported them, they should be in that department (or maybe parent?)
            // Let's first look for precise match in dept.
            let supervisorUser = candidates.find(u => u.department_id === dId);
            if (!supervisorUser) {
                // If not found in dept, take the first one (or log warning)
                supervisorUser = candidates[0];
                if (candidates.length > 1) {
                    console.warn(`Multiple users found for supervisor ${sName}, picked one: ${supervisorUser.id}`);
                }
            }

            if (supervisorUser) {
                // Update Department Manager
                await run('UPDATE departments SET manager_id = $1 WHERE id = $2', [supervisorUser.id, dId]);
                console.log(`Set manager for ${dName}: ${sName}`);

                // Update Users in this Dept to have this supervisor
                // Avoid setting supervisor as their own supervisor (though valid in some trees, usually null)
                await run(`
                UPDATE users 
                SET supervisor_id = $1 
                WHERE department_id = $2 AND id != $1
            `, [supervisorUser.id, dId]);
            }
        }

        console.log('Import completed successfully.');

    } catch (error) {
        console.error('Import failed:', error);
    } finally {
        await closeDatabase();
    }
}

importEmployees();
