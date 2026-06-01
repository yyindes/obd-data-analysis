
import { createClient } from '@clickhouse/client';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env vars from server root (two levels up)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const clickhouse = createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DB || 'obd_data',
});

async function checkData() {
    try {
        console.log('Querying obd_raw_data...');
        const resultSet = await clickhouse.query({
            query: 'SELECT * FROM obd_data.obd_raw_data LIMIT 1',
            format: 'JSONEachRow',
        });

        const dataset = await resultSet.json();

        if (dataset.length === 0) {
            console.log('No data found in obd_raw_data.');
        } else {
            console.log('Sample Record:', JSON.stringify(dataset[0], null, 2));
        }
    } catch (error) {
        console.error('Error querying ClickHouse:', error);
    } finally {
        await clickhouse.close();
    }
}

checkData();
