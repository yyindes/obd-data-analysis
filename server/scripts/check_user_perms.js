
const { Pool } = require('pg');
const pool = new Pool({
    connectionString: 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db'
});

async function checkUser() {
    try {
        const res = await pool.query("SELECT id, username, real_name, role, permissions FROM users WHERE phone = '13668117155' OR real_name = '尹德生'");
        console.log(JSON.stringify(res.rows, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

checkUser();
