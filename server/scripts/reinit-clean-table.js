const { client } = require('../services/clickhouse');

async function reinit() {
    try {
        console.log('🗑️ Dropping existing obd_clean_data table...');
        await client.command({ query: 'DROP TABLE IF EXISTS obd_data.obd_clean_data' });

        console.log('✨ Re-creating obd_clean_data table with STRICT User Schema...');
        const query = `
        CREATE TABLE IF NOT EXISTS obd_data.obd_clean_data (
            vin LowCardinality(String),
            collect_time DateTime64(3, 'Asia/Shanghai'),
            
            -- User Specified Standard Fields
            car_speed Float32,           -- '车速'
            engine_speed Float32,        -- '发动机转速'
            engine_torque Float32,       -- '发动机净输出扭矩'
            friction_torque Float32,     -- '摩擦扭矩'
            engine_flow_rate Float32,    -- '发动机燃料流量'
            
            scr_nox_input Float32,       -- 'SCR上游NOX传感器输出值'
            scr_nox_output Float32,      -- 'SCR下游NOX传感器输出值'
            scr_temper_input Float32,    -- 'SCR入口温度'
            scr_temper_output Float32,   -- 'SCR出口温度'
            dpf_pressure Float32,        -- 'DPF压差'
            
            tank_liquid Float32,         -- '油箱液位'
            reaction_agent_allow Float32,-- '反应剂余量' (Urea Level/Allow)
            air_inflow Float32,          -- '进气量'
            engine_coolant Float32,      -- '发动机冷却液温度'
            
            position_state UInt32,       -- '定位状态'
            lng Float64,                 -- '经度'
            lat Float64,                 -- '纬度'
            mileage Float64,             -- '累计里程'
            
            -- [Professional Extension] Advanced Regulatory & Research Fields
            acceleration Float32,        -- 加速度 (m/s²)
            scr_efficiency Float32,      -- SCR 转化效率 (相位对齐后)
            engine_load Float32,         -- 发动机负载率 (%)
            
            is_driving UInt8,            -- 行驶状态 (Speed > 3)
            is_valid_nox UInt8,          -- NOx 有效性 (Engine on & Temp > 100)
            is_logic_conflict UInt8,     -- 指标冲突 (如: 车速>10但转速为0)
            is_dewpoint UInt8,           -- 露点保护阶段 (Temp < 100)
            is_motoring UInt8,           -- 倒拖工况 (滑行/下坡)
            
            clean_timestamp DateTime DEFAULT now()
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMM(collect_time)
        ORDER BY (vin, collect_time)
        `;

        await client.command({ query });
        console.log('✅ obd_clean_data re-initialized successfully with updated schema.');
        process.exit(0);
    } catch (e) {
        console.error('❌ Failed:', e);
        process.exit(1);
    }
}

reinit();
