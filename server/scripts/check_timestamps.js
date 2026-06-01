
const { createClient } = require('@clickhouse/client');

const client = createClient({
    host: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
});

(async () => {
    try {
        const query = `
            SELECT vin, collect_time 
            FROM obd_raw_data 
            ORDER BY collect_time DESC 
            LIMIT 5
        `;
        const resultSet = await client.query({ query, format: 'JSONEachRow' });
        const rows = await resultSet.json();

        console.log('--- Sample Raw Data Timestamps ---');
        console.log(JSON.stringify(rows, null, 2));

        const minMaxQuery = `
            SELECT min(collect_time) as min_time, max(collect_time) as max_time 
            FROM obd_raw_data
        `;
        const minMaxResult = await client.query({ query: minMaxQuery, format: 'JSONEachRow' });
        const minMaxRows = await minMaxResult.json();
        console.log('--- Min/Max Timestamps ---');
        console.log(JSON.stringify(minMaxRows, null, 2));

    } catch (err) {
        console.error(err);
    } finally {
        await client.close();
    }
})();
