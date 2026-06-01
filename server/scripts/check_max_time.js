
const { createClient } = require('@clickhouse/client');

const client = createClient({
    host: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
});

(async () => {
    try {
        const query = "SELECT max(collect_time) as last_time FROM obd_clean_data WHERE vin = 'NON_EXISTENT_VIN_TEST'";
        const resultSet = await client.query({ query, format: 'JSONEachRow' });
        const rows = await resultSet.json();
        console.log('--- Max Time for New VIN ---');
        console.log(JSON.stringify(rows, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        await client.close();
    }
})();
