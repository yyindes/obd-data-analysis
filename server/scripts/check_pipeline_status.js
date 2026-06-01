const { createClient } = require('@clickhouse/client');

const client = createClient({
    url: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
});

(async () => {
    try {
        console.log('--- OBD Data Pipeline Status ---');

        // Raw Data Stats
        const rawResult = await client.query({
            query: "SELECT count() as c, min(collect_time) as min_t, max(collect_time) as max_t FROM obd_raw_data",
            format: 'JSONEachRow'
        });
        const rawRow = (await rawResult.json())[0];
        console.log(`[RAW] Count: ${rawRow.c}, Min: ${rawRow.min_t}, Max: ${rawRow.max_t}`);

        // Clean Data Stats
        const cleanResult = await client.query({
            query: "SELECT count() as c, min(collect_time) as min_t, max(collect_time) as max_t FROM obd_clean_data",
            format: 'JSONEachRow'
        });
        const cleanRow = (await cleanResult.json())[0];
        console.log(`[CLEAN] Count: ${cleanRow.c}, Min: ${cleanRow.min_t}, Max: ${cleanRow.max_t}`);

        // New Data Check (2024-12)
        const newRawResult = await client.query({
            query: "SELECT count() as c FROM obd_raw_data WHERE collect_time >= '2024-12-01 00:00:00'",
            format: 'JSONEachRow'
        });
        const newRawCount = (await newRawResult.json())[0].c;
        console.log(`[RAW 2024-12+] Count: ${newRawCount}`);

    } catch (err) {
        console.error(err);
    } finally {
        await client.close();
    }
})();
