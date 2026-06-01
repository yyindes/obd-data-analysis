const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { initDatabase, getDatabase, query, closeDatabase } = require('../db');

async function check() {
    try {
        await initDatabase();
        const res = await query('SELECT count(*) as count FROM notifications');
        console.log('Notification count:', res[0].count);

        const notifications = await query('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 1');
        if (notifications.length > 0) {
            console.log('Latest notification:', JSON.stringify(notifications[0], null, 2));
        }
    } catch (e) {
        console.error(e);
    } finally {
        process.exit(0);
    }
}
check();
