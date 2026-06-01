const { createClient } = require('@clickhouse/client');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const client = createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DB || 'obd_data',
});

async function run() {
    console.log('🧹 Scrubbing historical data in obd_clean_data...');
    try {
        const query = `
            ALTER TABLE obd_data.obd_clean_data UPDATE 
                mileage = if(mileage > 2000000 OR mileage < 0, 0, mileage),
                car_speed = if(car_speed > 160 OR car_speed < 0, 0, car_speed),
                engine_speed = if(engine_speed > 4000 OR engine_speed < 0, 0, engine_speed),
                scr_nox_input = if(scr_nox_input > 6000 OR scr_nox_input < 0, 0, scr_nox_input),
                scr_nox_output = if(scr_nox_output > 6000 OR scr_nox_output < 0, 0, scr_nox_output),
                scr_temper_input = if(scr_temper_input > 1000 OR scr_temper_input < -50, 0, scr_temper_input),
                scr_temper_output = if(scr_temper_output > 1000 OR scr_temper_output < -50, 0, scr_temper_output)
            WHERE 1=1
        `;

        await client.command({ query });
        console.log('✅ Mutation command sent. ClickHouse processes this asynchronously.');
    } catch (e) {
        console.error('❌ Failed:', e);
    }
    process.exit(0);
}

run();
