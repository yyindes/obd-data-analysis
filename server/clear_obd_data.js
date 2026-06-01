const { createClient } = require('@clickhouse/client');
require('dotenv').config();

const client = createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://127.0.0.1:8123',
    username: process.env.CLICKHOUSE_USER || 'obd_user',
    password: process.env.CLICKHOUSE_PASSWORD || 'obd_password_123',
    database: 'default',
});

async function clearData() {
    try {
        console.log('⚠️  Starting to clear OBD data tables...');

        console.log('Truncating obd_data.obd_raw_data (258M+ rows)...');
        await client.command({ query: 'TRUNCATE TABLE obd_data.obd_raw_data' });
        console.log('✅ obd_raw_data truncated.');

        console.log('Truncating obd_data.obd_clean_data...');
        await client.command({ query: 'TRUNCATE TABLE obd_data.obd_clean_data' });
        console.log('✅ obd_clean_data truncated.');

        console.log('🚀 All OBD data cleared successfully.');
    } catch (error) {
        console.error('❌ Failed to clear data:', error);
    } finally {
        await client.close();
    }
}

clearData();
