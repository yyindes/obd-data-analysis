const { initDatabase, run } = require('../db');
async function main() {
    try {
        await initDatabase();
        console.log('Adding columns FORCE...');
        try {
            await run('ALTER TABLE tasks ADD COLUMN seq_num SERIAL');
            console.log('Added seq_num');
        } catch (e) {
            console.log('seq_num error:', e.message);
        }

        try {
            await run('ALTER TABLE tasks ADD COLUMN task_code TEXT');
            console.log('Added task_code');
        } catch (e) {
            console.log('task_code error:', e.message);
        }

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
main();
