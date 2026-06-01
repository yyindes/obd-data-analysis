const { client, insertCleanData } = require('./clickhouse');
const logger = require('./logger');
const taskRegistry = require('./taskRegistry');

/**
 * cleanerAgent.js
 * Background service to clean and process OBD data.
 * Reads from obd_raw_data, applies rules, writes to obd_clean_data.
 */

// Cleaning Thresholds (Regulatory & Research Based)
const RULES = {
    SPEED_MAX: 120, // km/h
    RPM_MAX: 3500, // rpm
    RPM_MIN_RUNNING: 500, // rpm
    TORQUE_MIN: -20, // %
    TORQUE_MAX: 120, // %
    NOX_MAX: 5000, // ppm
    SCR_TEMP_MAX: 850, // °C
    SCR_TEMP_MIN: -40, // °C
    SCR_DEWPOINT: 100, // °C (NOx Sensor Protect Temp)
    MILEAGE_DELTA_MAX: 10, // km (per point)
    MILEAGE_RESET_THRESHOLD: -30, // km
    LOGIC_SPEED_CONFLICT_THRESHOLD: 10, // km/h (Engine must be on if speed > 10)
    ACCELERATION_MAX: 3.0, // m/s² (Maximum realistic heavy-duty acceleration)
};

class CleanerAgent {
    constructor() {
        this.batchSize = 10000;
    }

    async run() {
        console.log('🚀 [Cleaner] 正在启动数据清洗任务...');
        const taskId = taskRegistry.registerTask('obd_cleaning', 'all', '自动数据清洗任务');

        try {
            const vins = await this.getAllVins();
            console.log(`🧠 [Cleaner] 发现 ${vins.length} 辆车的数据需处理`);
            taskRegistry.updateTask(taskId, 5, 'running', `发现 ${vins.length} 辆车的数据需处理`);

            let count = 0;
            for (const vin of vins) {
                count++;
                this.lastActivity = Date.now(); // Heartbeat update
                const progress = Math.floor(5 + (90 * (count / vins.length)));
                taskRegistry.updateTask(taskId, progress, 'running', `正在处理车辆: ${vin} (${count}/${vins.length})`);
                await this.processVehicle(vin);

                // Critical: Yield to event loop to allow HTTP requests (website) to be processed
                await new Promise(resolve => setImmediate(resolve));
            }

            console.log('✅ [Cleaner] 数据清洗完成');
            taskRegistry.completeTask(taskId, { vehicles_processed: vins.length });
        } catch (error) {
            console.error('❌ [Cleaner] 清洗任务失败:', error);
            taskRegistry.failTask(taskId, error.message);
        }
    }

    async getAllVins() {
        this.lastActivity = Date.now(); // Heartbeat
        const query = 'SELECT DISTINCT vin FROM obd_data.obd_raw_data';
        const resultSet = await client.query({ query, format: 'JSONEachRow' });
        const rows = await resultSet.json();
        return rows.map(r => r.vin);
    }

    async processVehicle(vin) {
        this.lastActivity = Date.now(); // Heartbeat
        // 1. Get Resume Point (Last Cleaned Timestamp)
        const lastTimeResult = await client.query({
            query: `SELECT max(collect_time) as last_time FROM obd_data.obd_clean_data WHERE vin = '${vin}'`,
            format: 'JSONEachRow'
        });
        const lastTimeRows = await lastTimeResult.json();
        const lastTime = lastTimeRows.length > 0 && lastTimeRows[0].last_time ? lastTimeRows[0].last_time : '2000-01-01 00:00:00';

        // ... (validation skipped for brevity in search, keeping logic intact via surrounding code match) ...
        const validVinPattern = /^[A-HJ-NPR-Z0-9]{17}$/;
        if (!validVinPattern.test(vin)) {
            // console.log(`⚠️ [Cleaner] VIN 格式校验失败 (${vin})，跳过清洗...`);
            return;
        }

        // console.log(`⚙️ [Cleaner] 正在处理 VIN: ${vin} (从 ${lastTime} 开始断点续传)...`);

        // 2. Fetch NEW data only
        const query = `
            SELECT * FROM obd_data.obd_raw_data 
            WHERE vin = '${vin}' AND collect_time > '${lastTime}'
            ORDER BY collect_time ASC
        `;
        const resultSet = await client.query({ query, format: 'JSONEachRow' });
        const stream = resultSet.stream();

        let batch = [];
        let previousRow = null;

        // Context loading
        if (lastTime !== '2000-01-01 00:00:00') {
            const contextResult = await client.query({
                query: `SELECT * FROM obd_data.obd_clean_data WHERE vin = '${vin}' ORDER BY collect_time DESC LIMIT 1`,
                format: 'JSONEachRow'
            });
            const contextRows = await contextResult.json();
            if (contextRows.length > 0) previousRow = contextRows[0];
        }

        let processedCount = 0;

        for await (const rows of stream) {
            this.lastActivity = Date.now(); // Heartbeat in stream loop

            const rowArray = Array.isArray(rows) ? rows : [rows];
            for (let row of rowArray) {
                if (row && row.text) {
                    try { row = JSON.parse(row.text); } catch (e) { continue; }
                }
                if (!row || typeof row !== 'object') continue;

                const cleanRow = this.cleanRow(row, previousRow);
                if (cleanRow) {
                    batch.push(cleanRow);
                    previousRow = cleanRow;
                }

                if (batch.length >= this.batchSize) {
                    await insertCleanData(batch);
                    processedCount += batch.length;
                    batch = [];
                    // process.stdout.write(`\r  > 已处理 ${processedCount} 条记录...`);
                    // Yield even inside heavy batch processing if needed, though insert is async await
                }
            }
        }

        // Insert remaining
        if (batch.length > 0) {
            await insertCleanData(batch);
            processedCount += batch.length;
        }
        // console.log(`\r  > ${vin} 处理完成，共计 ${processedCount} 条记录。`);
    }

    cleanRow(row, prevRow) {
        if (!row || typeof row !== 'object') return null;

        // Helper to get value from various possible keys
        const getNum = (obj, keys) => {
            for (const key of keys) {
                if (obj[key] !== undefined && obj[key] !== null) {
                    return Number(obj[key]);
                }
            }
            return 0;
        };

        const vin = row.vin || row.VIN || row['车架号'] || 'UNKNOWN';
        const collect_time = row.collect_time || row['采集时间'] || row.collect_time;

        const data = {
            vin,
            collect_time,

            // 基础字段映射 (From User's Request)
            car_speed: getNum(row, ['vehicle_speed', 'car_speed', '车速']),
            engine_speed: getNum(row, ['engine_speed', '发动机转速']),
            engine_torque: getNum(row, ['engine_torque', '发动机净输出扭矩']),
            friction_torque: getNum(row, ['friction_torque', '摩擦扭矩']),
            engine_flow_rate: getNum(row, ['fuel_flow_rate', 'engine_flow_rate', '发动机燃料流量']),

            scr_nox_input: getNum(row, ['scr_nox_input', 'SCR上游NOX传感器输出值']),
            scr_nox_output: getNum(row, ['scr_nox_output', 'SCR下游NOX传感器输出值']),
            scr_temper_input: getNum(row, ['scr_temper_input', 'SCR入口温度']),
            scr_temper_output: getNum(row, ['scr_temper_output', 'SCR出口温度']),
            dpf_pressure: getNum(row, ['dpf_pressure', 'DPF压差']),

            tank_liquid: getNum(row, ['tank_liquid', '油箱液位']),
            reaction_agent_allow: getNum(row, ['reaction_agent_allow', '反应剂余量']),
            air_inflow: getNum(row, ['air_inflow', '进气量']),
            engine_coolant: getNum(row, ['engine_coolant', '发动机冷却液温度']),

            position_state: Math.floor(getNum(row, ['position_state', '定位状态'])),
            lng: getNum(row, ['lng', '经度']),
            lat: getNum(row, ['lat', '纬度']),
            mileage: getNum(row, ['mileage', '累计里程']),

            // Calculated / Extended Fields
            acceleration: 0,
            scr_efficiency: 0,
            engine_load: getNum(row, ['engine_torque']), // Usually net torque is used as a load proxy

            // Flags
            is_driving: 0,
            is_valid_nox: 0,
            is_logic_conflict: 0,
            is_dewpoint: 0,
            is_motoring: 0,

            // Metadata
            clean_timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19)
        };

        // 1. Physical Range Checks & Safeguards
        if (data.car_speed > RULES.SPEED_MAX) data.car_speed = 0;
        if (data.engine_speed > RULES.RPM_MAX) data.engine_speed = 0;
        if (data.scr_nox_input > RULES.NOX_MAX) data.scr_nox_input = 0;
        if (data.scr_nox_output > RULES.NOX_MAX) data.scr_nox_output = 0;

        // 2. Logic: Time Delta & Acceleration (m/s²)
        if (prevRow) {
            const dt = (new Date(data.collect_time) - new Date(prevRow.collect_time)) / 1000;
            if (dt > 0 && dt < 60) { // Only calculate for continuous data (within 1 min)
                const dv = (data.car_speed - prevRow.car_speed) / 3.6; // km/h -> m/s
                data.acceleration = dv / dt;

                // Acceleration Safeguard: If > 3.0 m/s², it's likely a GPS jump
                if (Math.abs(data.acceleration) > RULES.ACCELERATION_MAX) {
                    // data.car_speed = prevRow.car_speed; // Optional: Smooth speed? 
                    // Better to just flag it or cap it. For now, keep as is but awareness.
                }

                // Mileage Cleaning (Persistence check)
                const mileageDelta = data.mileage - prevRow.mileage;
                if (mileageDelta < 0 && mileageDelta >= RULES.MILEAGE_RESET_THRESHOLD) {
                    data.mileage = prevRow.mileage;
                } else if (mileageDelta > RULES.MILEAGE_DELTA_MAX) {
                    data.mileage = prevRow.mileage;
                }
            }
        }

        // 3. Identification: Special Conditions & Regulatory Flags
        data.is_driving = data.car_speed > 3 ? 1 : 0;

        // Logic Conflict: Speeding while engine off?
        if (data.car_speed > RULES.LOGIC_SPEED_CONFLICT_THRESHOLD && data.engine_speed === 0) {
            data.is_logic_conflict = 1;
        }

        // Dewpoint Protection: Cold start phase
        if (data.scr_temper_input < RULES.SCR_DEWPOINT) {
            data.is_dewpoint = 1;
        }

        // Motoring: Engine braking (negative/low net torque vs high friction, near zero fuel)
        if (data.friction_torque > data.engine_torque && data.engine_flow_rate < 0.5) {
            data.is_motoring = 1;
        }

        // NOx Validity: Engine on (>500rpm) AND NOT in Dewpoint protection
        const isEngineOn = data.engine_speed > RULES.RPM_MIN_RUNNING;
        data.is_valid_nox = (isEngineOn && !data.is_dewpoint) ? 1 : 0;

        // 4. Analysis: SCR Efficiency (with 1s Lag Compensation)
        // Formula: 1 - (NOx_out / NOx_in_lagged)
        if (data.is_valid_nox && data.scr_nox_input > 10) {
            // Use current output vs previous input (1sec lag) if available
            const effectiveIn = (prevRow && prevRow.scr_nox_input > 10) ? prevRow.scr_nox_input : data.scr_nox_input;
            const efficiency = 1 - (data.scr_nox_output / effectiveIn);
            data.scr_efficiency = Math.max(-1, Math.min(1, efficiency));
        }

        return data;
    }
}

module.exports = new CleanerAgent();
