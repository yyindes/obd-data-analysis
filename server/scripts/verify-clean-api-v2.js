const { client } = require('../services/clickhouse');

async function verify() {
    try {
        console.log('🔍 Verifying Clean Data Integration (v2)...');

        // 1. Get a VIN that DEFINITELY exists in clean data
        console.log('Fetching a sample VIN from obd_clean_data...');
        const vinResult = await client.query({
            query: 'SELECT DISTINCT vin FROM obd_data.obd_clean_data LIMIT 1',
            format: 'JSONEachRow'
        });
        const vinRows = await vinResult.json();

        if (vinRows.length === 0) {
            console.error('❌ Table obd_clean_data is EMPTY despite high row count reported earlier? Check table engine.');
            process.exit(1);
        }

        const vin = vinRows[0].vin;
        console.log(`✅ Found VIN with data: ${vin}`);

        // 2. Run Aggregation Query
        console.log(`\n🔍 Testing Aggregation Query for VIN: ${vin}`);
        const query = `
            SELECT 
                formatDateTime(toStartOfDay(collect_time), '%Y-%m-%d') as time_key,
                max(mileage) - min(mileage) as total_distance,
                avg(fuel_rate) as avg_fuel_rate,
                avg(engine_torque) as avg_engine_load,
                avg(nox_out) as avg_nox_out,
                countIf(nox_out > 500) as nox_exceed_count,
                count() as data_points
            FROM obd_data.obd_clean_data
            WHERE vin = '${vin}'
            GROUP BY time_key
            ORDER BY time_key ASC
            LIMIT 5
        `;

        const apiResult = await client.query({
            query,
            format: 'JSONEachRow'
        });
        const apiRows = await apiResult.json();

        console.log('📊 Query Results (First 5 Days):');
        console.table(apiRows);

        if (apiRows.length > 0) {
            console.log('✅ API Verification SUCCESS: Data flows correct from obd_clean_data.');
        } else {
            console.warn('⚠️ API Query returned no results. This implies data exists but grouping failed?');
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ Verification Failed:', error);
        process.exit(1);
    }
}

verify();
