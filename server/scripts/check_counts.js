const { createClient } = require('@clickhouse/client');

const client = createClient({
    url: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
});

(async () => {
    try {
        const raw = await client.query({ query: 'SELECT count() as c FROM obd_raw_data', format: 'JSONEachRow' });
        const rawCount = (await raw.json())[0].c;

        const clean = await client.query({ query: 'SELECT count() as c FROM obd_clean_data', format: 'JSONEachRow' });
        const cleanCount = (await clean.json())[0].c;

        const stats = await client.query({ query: 'SELECT count() as c FROM obd_daily_stats', format: 'JSONEachRow' });
        const statsCount = (await stats.json())[0].c;

        console.log(`Raw Data Rows:   ${rawCount}`);
        console.log(`Clean Data Rows: ${cleanCount}`);
        console.log(`Daily Stats Rows:${statsCount}`);
    } catch (err) {
        console.error(err);
    } finally {
        await client.close();
    }
})();
