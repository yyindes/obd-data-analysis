
const { createClient } = require('@clickhouse/client');

const client = createClient({
    host: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
});

(async () => {
    try {
        const resultSet = await client.query({
            query: 'DESCRIBE TABLE obd_data.obd_raw_data',
            format: 'JSON',
        });
        const rows = await resultSet.json();
        console.log(JSON.stringify(rows, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        await client.close();
    }
})();
