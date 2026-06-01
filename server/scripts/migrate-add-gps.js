const { client } = require('../services/clickhouse');

async function migrateAddGps() {
    try {
        console.log('🌍 Adding GPS columns to obd_clean_data...');

        await client.command({
            query: 'ALTER TABLE obd_data.obd_clean_data ADD COLUMN IF NOT EXISTS lng Float64 AFTER tank_level'
        });

        await client.command({
            query: 'ALTER TABLE obd_data.obd_clean_data ADD COLUMN IF NOT EXISTS lat Float64 AFTER lng'
        });

        console.log('✅ Schema updated successfully.');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration Failed:', error);
        process.exit(1);
    }
}

migrateAddGps();
