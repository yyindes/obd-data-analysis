const { client } = require('../services/clickhouse');
const logger = require('../services/logger');

async function initCleanTable() {
    try {
        console.log('Initializing obd_clean_data table...');

        const query = `
        CREATE TABLE IF NOT EXISTS obd_data.obd_clean_data (
            vin LowCardinality(String),
            collect_time DateTime64(3, 'Asia/Shanghai'),
            
            -- Standardized Metrics
            engine_speed Float32,
            engine_torque Float32,
            fuel_rate Float32,      -- Renamed from engine_flow_rate
            nox_in Float32,         -- Renamed from scr_nox_input
            nox_out Float32,        -- Renamed from scr_nox_output
            speed Float32,          -- Renamed from car_speed
            mileage Float64,
            scr_temp_in Float32,    -- Renamed from scr_temper_input
            scr_temp_out Float32,   -- Renamed from scr_temper_output
            dpf_pressure Float32,
            coolant_temp Float32,   -- Renamed from engine_coolant
            tank_level Float32,     -- Renamed from tank_liquid
            
            -- Metadata Flags
            is_driving UInt8,       -- 1 if speed > 3
            is_valid_nox UInt8,     -- 1 if scr_temp_in >= 100
            
            clean_timestamp DateTime DEFAULT now()
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMM(collect_time)
        ORDER BY (vin, collect_time)
        `;

        await client.command({
            query: query,
        });

        console.log('✅ Table obd_clean_data created successfully.');
        process.exit(0);
    } catch (error) {
        console.error('❌ Failed to create table:', error);
        process.exit(1);
    }
}

initCleanTable();
