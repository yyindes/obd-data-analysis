const path = require('path');
const dotenv = require('dotenv');

// Load from project root .env
const envPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: envPath });

const { initDatabase, query, closeDatabase } = require('../db');

async function debugTree() {
    try {
        await initDatabase();

        console.log('Fetching departments...');
        const departments = await query('SELECT * FROM departments ORDER BY sort_order ASC');
        console.log(`Fetched ${departments.length} departments.`);

        console.log('Fetching users...');
        const users = await query(`
          SELECT u.id, u.real_name, u.username, u.position, u.department_id, u.avatar, u.status, u.role
          FROM users u
          WHERE u.status = 'active'
        `);
        console.log(`Fetched ${users.length} active users.`);

        // Find YDS
        const targetUser = users.find(u => u.real_name === '尹德生');
        if (targetUser) {
            console.log('Target User (YDS) found in active users list:', targetUser.id, targetUser.department_id);
        } else {
            console.log('CRITICAL: Target User (YDS) NOT found in active users list query!');
        }

        // Build tree structure (Copied from organization.js)
        const buildTree = (parentId = null) => {
            return departments
                .filter(d => d.parent_id === parentId)
                .map(dept => {
                    const children = buildTree(dept.id);
                    const members = users.filter(u => u.department_id === dept.id);
                    return {
                        ...dept,
                        children,
                        members
                    };
                });
        };

        const tree = buildTree();
        console.log(`Tree built with ${tree.length} root nodes.`);

        // Traverse tree to find YDS
        let foundInTree = false;

        function traverse(nodes, path = []) {
            for (const node of nodes) {
                const currentPath = [...path, node.name];

                // Check members
                const member = node.members.find(m => m.real_name === '尹德生');
                if (member) {
                    console.log(`✅ FOUND YDS in tree at: ${currentPath.join(' > ')}`);
                    foundInTree = true;
                }

                // Check children
                if (node.children && node.children.length > 0) {
                    traverse(node.children, currentPath);
                }
            }
        }

        traverse(tree);

        if (!foundInTree) {
            console.log('❌ YDS was NOT found in the built tree structure.');

            // Debug why: Check path for his department
            const deptId = targetUser?.department_id;
            const dept = departments.find(d => d.id === deptId);
            if (dept) {
                console.log(`His department '${dept.name}' (id: ${dept.id}) exists. Parent: ${dept.parent_id}`);
                // Check if parent exists
                const parent = departments.find(d => d.id === dept.parent_id);
                console.log(`Parent '${dept.parent_id}' exists? ${!!parent}`);
                if (parent) {
                    console.log(`Parent name: ${parent.name}, Parent's parent: ${parent.parent_id}`);
                }
            }
        }

    } catch (e) {
        console.error('Error:', e);
    } finally {
        await closeDatabase();
    }
}

debugTree();
