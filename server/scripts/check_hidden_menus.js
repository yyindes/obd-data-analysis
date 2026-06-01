
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), override: true });
const { initDatabase, queryOne, closeDatabase } = require('../db');

async function main() {
    try {
        await initDatabase();
        console.log('Checking system_config for hidden_menus...');
        const config = await queryOne("SELECT value FROM system_config WHERE key = 'hidden_menus'");
        console.log('Raw value in DB:', config ? config.value : 'NULL');

        if (config) {
            try {
                const parsed = JSON.parse(config.value);
                console.log('Parsed value:', parsed);
                console.log('Is Array?', Array.isArray(parsed));
            } catch (e) {
                console.log('JSON Parse Error:', e.message);
            }
        }
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await closeDatabase();
    }
}

main();
