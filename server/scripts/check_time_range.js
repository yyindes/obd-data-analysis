
import { createClient } from '@clickhouse/client';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const clickhouse = createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DB || 'obd_data',
});

async function checkTimeRange() {
    try {
        console.log('Querying time range...');
        const resultSet = await clickhouse.query({
            query: 'SELECT min(collect_time) as min_time, max(collect_time) as max_time, count() as total FROM obd_data.obd_clean_data',
            format: 'JSONEachRow',
        });
        const data = await resultSet.json();
        console.log('Time Range:', data);
    } catch (error) {
        console.error('Error:', error);
    } finally {
        await clickhouse.close();
    }
}

checkTimeRange();
