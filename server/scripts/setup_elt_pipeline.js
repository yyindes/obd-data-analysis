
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


async function setupELT() {
    console.log('🚀 Setting up ELT Ingestion Layer (Buffer + MVs)...');

    try {
        // 1. Create obd_raw_buffer (Null Engine)
        // This table doesn't store data, it just triggers MVs
        console.log('📦 Creating obd_raw_buffer (Null Engine)...');
        await client.command({
            query: `
            CREATE TABLE IF NOT EXISTS obd_data.obd_raw_buffer AS obd_data.obd_raw_data
            ENGINE = Null
            `
        });

        // 2. MV: Buffer to Raw (Storage)
        // This keeps the Bronze layer (raw history) intact
        console.log('⚡ Creating mv_raw_to_bronze (Buffer -> Storage)...');
        await client.command({ query: `DROP TABLE IF EXISTS obd_data.mv_raw_to_bronze` });
        await client.command({
            query: `
            CREATE MATERIALIZED VIEW obd_data.mv_raw_to_bronze
            TO obd_data.obd_raw_data
            AS SELECT * FROM obd_data.obd_raw_buffer
            `
        });

        // 3. MV: Buffer to Clean (Simple SQL Cleaning)
        // Note: Complex logic (lag, efficiency) still better handled by cleanerAgent for now,
        // but simple range checks and defaults can be done here.
        console.log('⚡ Creating mv_raw_to_silver (Buffer -> Clean)...');
        await client.command({ query: `DROP TABLE IF EXISTS obd_data.mv_raw_to_silver` });

        // We use a simplified SQL cleaning for immediate availability.
        // Regulatory flags and complex calcs will be "backfilled" or updated by cleanerAgent in a second pass if needed,
        // or we can move them here later.
        await client.command({
            query: `
            CREATE MATERIALIZED VIEW obd_data.mv_raw_to_silver
            TO obd_data.obd_clean_data
            AS SELECT
                vin,
                collect_time,
                -- [CLEANING] Stricter Range Checks based on Physical Limits
                if(engine_speed > 4000 OR engine_speed < 0, 0, engine_speed) as engine_speed,
                engine_torque,
                friction_torque,
                engine_flow_rate,
                if(scr_nox_input > 6000 OR scr_nox_input < 0, 0, scr_nox_input) as scr_nox_input,
                if(scr_nox_output > 6000 OR scr_nox_output < 0, 0, scr_nox_output) as scr_nox_output,
                if(car_speed > 160 OR car_speed < 0, 0, car_speed) as car_speed,
                
                -- [CLEANING] Mileage Sanity Check (0 - 2,000,000 km)
                -- Notes: Does not handle odometer resets (requires stateful processing),
                -- but filters out raw data errors like 2147483647 (int32 max)
                if(mileage > 2000000 OR mileage < 0, 0, mileage) as mileage,
                
                if(scr_temper_input > 1000 OR scr_temper_input < -50, 0, scr_temper_input) as scr_temper_input,
                if(scr_temper_output > 1000 OR scr_temper_output < -50, 0, scr_temper_output) as scr_temper_output,
                
                dpf_pressure,
                tank_liquid,
                reaction_agent_allow,
                air_inflow,
                engine_coolant,
                position_state,
                lng,
                lat,
                
                -- Calculated fields
                (1 - (scr_nox_output / nullIf(scr_nox_input, 0))) * 100 as scr_efficiency,
                0 as is_abnormal
            FROM obd_data.obd_raw_buffer
            `
        });

        console.log('✅ ELT Pipeline Setup Complete.');
        process.exit(0);
    } catch (e) {
        console.error('❌ Setup Failed:', e);
        process.exit(1);
    }
}

setupELT();
