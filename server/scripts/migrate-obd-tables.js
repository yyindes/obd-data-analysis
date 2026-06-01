const { client } = require('../services/clickhouse');

async function migrate() {
    try {
        console.log('Starting ClickHouse schema migration...');

        const tables = ['obd_raw_data', 'obd_clean_data'];

        for (const table of tables) {
            console.log(`Checking table: obd_data.${table}...`);

            // Add columns if they don't exist
            const columnsToAdd = [
                { name: 'friction_torque', type: 'Float32' },
                { name: 'tank_liquid', type: 'Float32' },
                { name: 'reaction_agent_allow', type: 'Float32' },
                { name: 'air_inflow', type: 'Float32' },
                { name: 'position_state', type: 'UInt32' }
            ];

            for (const col of columnsToAdd) {
                try {
                    await client.command({
                        query: `ALTER TABLE obd_data.${table} ADD COLUMN IF NOT EXISTS ${col.name} ${col.type}`
                    });
                    console.log(`  - Column ${col.name} checked/added to ${table}.`);
                } catch (err) {
                    console.warn(`  - Warning adding ${col.name} to ${table}:`, err.message);
                }
            }
        }

        console.log('✅ Migration complete.');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

migrate();
