const { createClient } = require('@clickhouse/client');

const client = createClient({
    url: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
});

(async () => {
    try {
        console.log('Resetting OBD Data for verification...');

        console.log('Dropping PARTITION 202412 from obd_raw_data...');
        await client.query({ query: "ALTER TABLE obd_raw_data DROP PARTITION '202412'" });

        console.log('Dropping PARTITION 202412 from obd_clean_data...');
        await client.query({ query: "ALTER TABLE obd_clean_data DROP PARTITION '202412'" });

        console.log('Truncating obd_daily_stats...');
        await client.query({ query: "TRUNCATE TABLE obd_daily_stats" });

        console.log('Reset Complete.');
    } catch (err) {
        console.error('Error during reset:', err.message);
    } finally {
        await client.close();
    }
})();
