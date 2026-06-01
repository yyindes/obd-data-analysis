const { createClient } = require('@clickhouse/client');

const client = createClient({
    url: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123', // From services/clickhouse.js
    database: 'obd_data',
});

const patterns = [
    "vin LIKE 'PROF_CLEAN_TEST_%'",
    "vin LIKE 'STATUS_LOG_TEST_%'",
    "vin LIKE 'TEST_VIN_%'",
    "vin LIKE 'UNIFIED_VIN_%'"
];

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function clearData() {
    console.log('🧹 Starting cleanup of test data...');

    for (const pattern of patterns) {
        try {
            // Delete from Raw Data
            console.log(`   - Deleting ${pattern} from obd_data.obd_raw_data...`);
            await client.query({
                query: `ALTER TABLE obd_data.obd_raw_data DELETE WHERE ${pattern}`,
                format: 'JSONEachRow'
            });

            // Delete from Clean Data
            console.log(`   - Deleting ${pattern} from obd_data.obd_clean_data...`);
            await client.query({
                query: `ALTER TABLE obd_data.obd_clean_data DELETE WHERE ${pattern}`,
                format: 'JSONEachRow'
            });

        } catch (error) {
            console.error(`❌ Failed to delete pattern ${pattern}:`, error.message);
        }
    }

    console.log('⏳ Waiting for mutations to finish...');
    await sleep(2000);

    console.log('✅ Cleanup commands issued. Data should disappear shortly.');
    process.exit(0);
}

clearData().catch((err) => {
    console.error(err);
    process.exit(1);
});
