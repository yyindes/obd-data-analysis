const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');

class HRService {

    /**
     * Update Employee Profile (Profile + User table sync)
     */
    async updateEmployeeProfile(userId, profileData) {
        // 1. Check if profile exists
        const checkSql = `SELECT id FROM employee_profiles WHERE user_id = $1`;
        const existing = await queryOne(checkSql, [userId]);

        if (existing) {
            // Update Profile Table
            const updateFields = [];
            const params = [];
            let paramIndex = 1;

            const fields = ['employee_no', 'id_card', 'gender', 'birth_date', 'native_place',
                'education', 'major', 'graduate_school', 'hire_date', 'probation_end_date',
                'regular_date', 'contract_start', 'contract_end', 'contract_type',
                'emergency_contact', 'emergency_phone', 'bank_name', 'bank_account',
                'social_security_no', 'housing_fund_no', 'political_status', 'is_party_member',
                'party_join_date', 'status', 'leave_date', 'leave_reason'];

            fields.forEach(field => {
                if (profileData[field] !== undefined) {
                    updateFields.push(`${field} = $${paramIndex++}`);
                    params.push(profileData[field]);
                }
            });

            if (updateFields.length > 0) {
                updateFields.push(`updated_at = NOW()`);
                params.push(userId);

                const updateSql = `UPDATE employee_profiles SET ${updateFields.join(', ')} WHERE user_id = $${params.length}`;
                await run(updateSql, params);
            }
        } else {
            // Create New Profile
            const profileId = uuidv4();
            const insertSql = `
                INSERT INTO employee_profiles (id, user_id, employee_no, gender, birth_date, education, hire_date, status, created_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
            `;

            const params = [
                profileId, userId,
                profileData.employee_no || null,
                profileData.gender || null,
                profileData.birth_date || null,
                profileData.education || null,
                profileData.hire_date || null,
                profileData.status || 'active'
            ];

            await run(insertSql, params);
        }

        // 2. Update Users Table (Sync Basic Info)
        if (profileData.real_name || profileData.phone || profileData.position || profileData.department_id || profileData.role) {
            const userUpdateFields = [];
            const userParams = [];
            let paramIndex = 1;

            ['real_name', 'phone', 'position', 'department_id', 'role'].forEach(field => {
                if (profileData[field] !== undefined) {
                    userUpdateFields.push(`${field} = $${paramIndex++}`);
                    userParams.push(profileData[field]);
                }
            });

            if (userUpdateFields.length > 0) {
                userParams.push(userId);
                const userUpdateSql = `UPDATE users SET ${userUpdateFields.join(', ')} WHERE id = $${userParams.length}`;
                await run(userUpdateSql, userParams);
            }
        }

        return userId;
    }
}

module.exports = new HRService();
