require('dotenv').config({ path: '../.env' });
const { initDatabase, queryOne, closeDatabase } = require('./db');

async function checkUsers() {
    await initDatabase();
    const result = await queryOne('SELECT COUNT(*) as count FROM users');
    console.log('Local User Count:', result.count);

    // Also check if any user has 'casdoor-managed' password type which implies they came from Casdoor
    const casdoorUsers = await queryOne("SELECT COUNT(*) as count FROM users WHERE password = 'casdoor-managed'");
    console.log('Casdoor-Linked Users:', casdoorUsers.count);

    await closeDatabase();
}

checkUsers();
