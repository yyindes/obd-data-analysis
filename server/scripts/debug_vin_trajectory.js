
const clickhouseService = require('../services/clickhouse');
const { logger } = require('../services/logger');
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

async function checkTrajectory() {
    const vin = 'LEFAADC28MT093474';
    const startDate = '2025-12-01 00:00:00';
    const endDate = '2025-12-31 23:59:59';

    console.log(`Checking trajectory for ${vin} between ${startDate} and ${endDate}`);

    try {
        // 1. Total Count
        const totalQuery = `
            SELECT count() as c 
            FROM obd_data.obd_clean_data 
            WHERE vin = '${vin}' 
              AND collect_time >= toDateTime('${startDate}')
              AND collect_time <= toDateTime('${endDate}')
        `;
        const totalRes = await clickhouseService.client.query({ query: totalQuery, format: 'JSONEachRow' });
        const total = (await totalRes.json())[0].c;
        console.log(`Total records in range: ${total}`);

        // 2. Valid GPS Count
        const validQuery = `
            SELECT count() as c 
            FROM obd_data.obd_clean_data 
            WHERE vin = '${vin}' 
              AND collect_time >= toDateTime('${startDate}')
              AND collect_time <= toDateTime('${endDate}')
              AND lng > 1 AND lat > 1
        `;
        const validRes = await clickhouseService.client.query({ query: validQuery, format: 'JSONEachRow' });
        const valid = (await validRes.json())[0].c;
        console.log(`Records with valid GPS (lng>1, lat>1): ${valid}`);

        // 3. Sample Data
        if (total > 0) {
            const sampleQuery = `
                SELECT lng, lat, collect_time 
                FROM obd_data.obd_clean_data 
                WHERE vin = '${vin}' 
                  AND collect_time >= toDateTime('${startDate}')
                  AND collect_time <= toDateTime('${endDate}')
                LIMIT 5
            `;
            const sampleRes = await clickhouseService.client.query({ query: sampleQuery, format: 'JSONEachRow' });
            console.log('Sample Raw Data:', await sampleRes.json());
        }

    } catch (err) {
        console.error('Error:', err);
    }
    process.exit();
}

checkTrajectory();
