const { client } = require('../services/clickhouse');

async function checkCount() {
    try {
        const result = await client.query({
            query: 'SELECT count() as count FROM obd_data.obd_clean_data',
            format: 'JSONEachRow'
        });
        const rows = await result.json();
        console.log(`✅ Current Cleaned Row Count: ${rows[0].count}`);
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
checkCount();
