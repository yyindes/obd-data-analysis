
const { initQueue, getQueueStatus } = require('./services/reparseQueue');
const { initDatabase, query } = require('./db');

async function main() {
    await initDatabase();
    const status = await getQueueStatus();
    console.log('--- QUEUE STATUS ---');
    console.log(JSON.stringify(status, null, 2));

    const parsed = await query("SELECT COUNT(*) FROM documents WHERE content IS NOT NULL AND content != ''");
    console.log('\n--- DATABASE STATUS ---');
    console.log(`Parsed documents in DB: ${parsed[0].count}`);

    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
