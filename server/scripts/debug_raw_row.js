const { client } = require('../services/clickhouse');

async function debugRawRow() {
    try {
        console.log('🔍 Debugging Raw Row Structure...');

        // Fetch 1 row
        const query = `
            SELECT * FROM obd_data.obd_raw_data 
            LIMIT 1
        `;
        const resultSet = await client.query({ query, format: 'JSONEachRow' });
        const rows = await resultSet.json();

        if (rows.length === 0) {
            console.log('❌ No raw data found.');
        } else {
            console.log('✅ Sample Raw Row:');
            console.log(rows[0]);

            const row = rows[0];
            // Test mapping logic
            const mapped = {
                speed: parseFloat(row.car_speed) || 0,
                rpm: parseFloat(row.engine_speed) || 0,
                torque: parseFloat(row.engine_torque) || 0
            };
            console.log('Mapped Test:', mapped);
        }
        process.exit(0);
    } catch (error) {
        console.error('❌ Debug Failed:', error);
        process.exit(1);
    }
}

debugRawRow();
