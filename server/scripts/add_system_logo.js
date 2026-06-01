require('dotenv').config();
const { query, run, end, initDatabase } = require('../db');

async function migrate() {
    try {
        await initDatabase();
        console.log('Database initialized');

        // Check if system_logo exists
        const res = await query("SELECT * FROM system_config WHERE key = 'system_logo'");

        if (res.length === 0) {
            console.log('Adding system_logo config...');
            await run(
                "INSERT INTO system_config (category, key, value, description) VALUES ($1, $2, $3, $4)",
                ['general', 'system_logo', '/logo.png', '系统Logo']
            );
            console.log('system_logo added.');
        } else {
            console.log('system_logo already exists.');
        }

    } catch (error) {
        console.error('Migration failed:', error);
    } finally {
        // await end(); // db.js usually handles pool, but run/query might not expose end. 
        // If the process exits, it's fine.
        process.exit(0);
    }
}

migrate();
