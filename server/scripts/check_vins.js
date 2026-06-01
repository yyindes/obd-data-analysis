require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { client } = require('../services/clickhouse');

async function check() {
    try {
        console.log('Querying distinct VIN count from obd_data.obd_raw_data...');
        const resultSet = await client.query({
            query: 'SELECT count(DISTINCT vin) as count FROM obd_data.obd_raw_data',
            format: 'JSONEachRow'
        });
        const rows = await resultSet.json();
        console.log('Total VINs:', rows[0].count);

        console.log('Fetching VIN list...');
        const vinsResult = await client.query({
            query: 'SELECT DISTINCT vin FROM obd_data.obd_raw_data ORDER BY vin',
            format: 'JSONEachRow'
        });
        const vinRows = await vinsResult.json();
        const vins = vinRows.map(r => r.vin);
        console.log('VIN List:', vins);

        process.exit(0);
    } catch (e) {
        console.error('Error:', e);
        process.exit(1);
    }
}

check();
