const clickhouseService = require('../services/clickhouse');

async function checkTime() {
    try {
        const query = `
            SELECT 
                min(collect_time) as min_time, 
                max(collect_time) as max_time,
                count(*) as total_rows,
                now() as current_db_time
            FROM obd_data.obd_raw_data
        `;
        const resultSet = await clickhouseService.client.query({
            query,
            format: 'JSONEachRow',
        });
        const rows = await resultSet.json();
        console.log('Time Range Check:', rows);
    } catch (e) {
        console.error(e);
    }
}

checkTime();
