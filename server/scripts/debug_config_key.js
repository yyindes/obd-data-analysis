require('dotenv').config();
const { query, initDatabase } = require('../db');

async function debug() {
    try {
        await initDatabase();
        const res = await query("SELECT key, length(key) as len, description FROM system_config WHERE description = '系统Logo'");
        console.log(JSON.stringify(res, null, 2));
    } catch (error) {
        console.error(error);
    } finally {
        process.exit(0);
    }
}

debug();
