const { Pool } = require('pg');
const jwt = require('jsonwebtoken');

// Hardcoded credentials from .env
const pool = new Pool({
    user: 'oa_user',
    password: 'oa_password_2025',
    host: 'localhost',
    port: 5432,
    database: 'oa_db'
});

const JWT_SECRET = 'oa-jwt-secret-key-for-production-2025';

async function main() {
    try {
        // Check for admin user
        const res = await pool.query("SELECT * FROM users WHERE role = 'admin' OR role = 'superadmin' LIMIT 1");
        let user = res.rows[0];

        if (!user) {
            console.log('No admin user found. Creating one...');
            try {
                const insertRes = await pool.query(`
            INSERT INTO users (id, username, email, password, role, real_name, status)
            VALUES ($1, $2, $3, $4, $5, $6, 'active')
            RETURNING *
          `, ['admin-test-id', 'admin', 'admin@example.com', 'hash_placeholder', 'admin', 'Admin User']);
                user = insertRes.rows[0];
            } catch (e) {
                if (e.code === '23505') { // unique violation, try finding by username
                    const retryOptions = await pool.query("SELECT * FROM users WHERE username = 'admin'");
                    user = retryOptions.rows[0];
                } else {
                    throw e;
                }
            }
        }

        if (!user) {
            throw new Error("Could not find or create admin user");
        }

        console.log('Using Admin User:', user.username, user.id);

        // Generate Token
        const token = jwt.sign(
            {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        console.log('\n--- TOKEN START ---');
        console.log(token);
        console.log('--- TOKEN END ---\n');

        require('fs').writeFileSync('token.txt', token);
        console.log('Token saved to token.txt');

    } catch (err) {
        console.error('Error:', err);
    } finally {
        pool.end();
    }
}

main();
