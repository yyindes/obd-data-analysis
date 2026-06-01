const { query } = require('../db');
async function main() {
    try {
        const users = await query("SELECT * FROM users LIMIT 1");
        const depts = await query("SELECT * FROM departments LIMIT 1");
        console.log('User Cols:', users[0] ? Object.keys(users[0]) : 'None');
        console.log('Dept Cols:', depts[0] ? Object.keys(depts[0]) : 'None');

        // Check Dept values
        console.log('Dept Sample:', depts[0]);
        process.exit(0);
    } catch (e) { console.error(e); process.exit(1); }
}
main();
