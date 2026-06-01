const { client } = require('../services/clickhouse');

async function resetTable() {
    try {
        console.log('🗑️ Truncating obd_clean_data...');
        await client.command({
            query: 'TRUNCATE TABLE obd_data.obd_clean_data'
        });
        console.log('✅ Table truncated.');
        process.exit(0);
    } catch (error) {
        console.error('❌ Truncate Failed:', error);
        process.exit(1);
    }
}

resetTable();
