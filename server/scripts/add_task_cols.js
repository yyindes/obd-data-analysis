const { run } = require('../db');
async function main() {
    try {
        console.log('Adding columns...');
        await run('ALTER TABLE tasks ADD COLUMN IF NOT EXISTS seq_num SERIAL');
        await run('ALTER TABLE tasks ADD COLUMN IF NOT EXISTS task_code TEXT');
        console.log('Columns added successfully');
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
main();
