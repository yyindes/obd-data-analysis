require('dotenv').config();
const { query, initDatabase } = require('../db');

async function migrate() {
    try {
        await initDatabase();

        // Check if hidden_menus exists
        const res = await query("SELECT key FROM system_config WHERE key = 'hidden_menus'");

        if (res.length === 0) {
            console.log('Adding hidden_menus to system_config...');
            await query(
                "INSERT INTO system_config (key, value, description, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW())",
                ['hidden_menus', '[]', '隐藏的菜单ID列表']
            );
            console.log('Done.');
        } else {
            console.log('hidden_menus already exists.');
        }
    } catch (error) {
        console.error('Migration failed:', error);
    } finally {
        process.exit(0);
    }
}

migrate();
