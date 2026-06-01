const { client } = require('../services/clickhouse');

async function debugCleanRow() {
    try {
        console.log('🔍 Debugging Clean Row Structure...');

        // Fetch 5 rows to see pattern
        const query = `
            SELECT vin, collect_time, speed, nox_out, clean_timestamp 
            FROM obd_data.obd_clean_data 
            LIMIT 5
        `;
        const resultSet = await client.query({ query, format: 'JSONEachRow' });
        const rows = await resultSet.json();

        if (rows.length === 0) {
            console.log('❌ No clean data found (Table empty).');
        } else {
            console.log('✅ Sample Clean Rows:');
            console.table(rows);

            // Check specific weirdness
            const first = rows[0];
            console.log('Sample Row Details:', JSON.stringify(first, null, 2));

            // Check count of distinct VINs
            const distinctVin = await client.query({ query: 'SELECT uniq(vin) as c FROM obd_data.obd_clean_data', format: 'JSONEachRow' });
            const dRows = await distinctVin.json();
            console.log(`Distinct VIN count: ${dRows[0].c}`);

            // Check year distribution
            const years = await client.query({ query: 'SELECT toYear(collect_time) as y, count() as c FROM obd_data.obd_clean_data GROUP BY y', format: 'JSONEachRow' });
            console.log('Year Distribution:', await years.json());
        }
        process.exit(0);
    } catch (error) {
        console.error('❌ Debug Failed:', error);
        process.exit(1);
    }
}

debugCleanRow();
