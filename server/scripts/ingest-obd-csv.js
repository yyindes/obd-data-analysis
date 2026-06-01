const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { insertOBDData } = require('../services/clickhouse');
const { logger } = require('../services/logger');

// Config
const BATCH_SIZE = 5000;
const PROCESSED_DIR = path.join(__dirname, '../../doc/OBD数据样本/processed');

/**
 * Worker thread or main process function to handle file ingestion
 */
async function processFile(filePath) {
    return new Promise((resolve, reject) => {
        const rows = [];
        let processing = false;

        const stream = fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', async (data) => {
                // Map CSV fields to ClickHouse schema (Supporting Chinese/English aliases)
                try {
                    const getVal = (data, aliases) => {
                        for (const alias of aliases) {
                            if (data[alias] !== undefined) return data[alias];
                        }
                        return 0;
                    };

                    const row = {
                        vin: data.vin || data.VIN || 'UNKNOWN',
                        collect_time: data.collect_time || data['采集时间'],

                        engine_speed: parseFloat(getVal(data, ['engine_speed', '发动机转速'])) || 0,
                        engine_torque: parseFloat(getVal(data, ['engine_torque', '发动机净输出扭矩'])) || 0,
                        friction_torque: parseFloat(getVal(data, ['friction_torque', '摩擦扭矩'])) || 0,
                        engine_flow_rate: parseFloat(getVal(data, ['fuel_flow_rate', 'engine_flow_rate', '发动机燃料流量'])) || 0,

                        scr_nox_input: parseFloat(getVal(data, ['scr_nox_input', 'SCR上游NOX传感器输出值'])) || 0,
                        scr_nox_output: parseFloat(getVal(data, ['scr_nox_output', 'SCR下游NOX传感器输出值'])) || 0,

                        car_speed: parseFloat(getVal(data, ['vehicle_speed', 'car_speed', '车速'])) || 0,
                        mileage: parseFloat(getVal(data, ['mileage', '累计里程'])) || 0,

                        scr_temper_input: parseFloat(getVal(data, ['scr_temper_input', 'SCR入口温度'])) || 0,
                        scr_temper_output: parseFloat(getVal(data, ['scr_temper_output', 'SCR出口温度'])) || 0,
                        dpf_pressure: parseFloat(getVal(data, ['dpf_pressure', 'DPF压差'])) || 0,

                        tank_liquid: parseFloat(getVal(data, ['tank_liquid', '油箱液位'])) || 0,
                        reaction_agent_allow: parseFloat(getVal(data, ['reaction_agent_allow', '反应剂余量'])) || 0,
                        air_inflow: parseFloat(getVal(data, ['air_inflow', '进气量'])) || 0,
                        engine_coolant: parseFloat(getVal(data, ['engine_coolant', '发动机冷却液温度'])) || 0,

                        position_state: parseInt(getVal(data, ['position_state', '定位状态'])) || 0,
                        lng: parseFloat(getVal(data, ['lng', '经度'])) || 0,
                        lat: parseFloat(getVal(data, ['lat', '纬度'])) || 0
                    };

                    rows.push(row);

                    if (rows.length >= BATCH_SIZE) {
                        stream.pause(); // Backpressure
                        const batch = [...rows];
                        rows.length = 0;
                        await insertOBDData(batch);
                        stream.resume();
                    }
                } catch (err) {
                    logger.error(`Error processing row in ${filePath}:`, err);
                }
            })
            .on('end', async () => {
                if (rows.length > 0) {
                    await insertOBDData(rows);
                }
                logger.info(`Completed file: ${path.basename(filePath)}`);
                resolve();
            })
            .on('error', (error) => {
                logger.error(`Stream error for ${filePath}:`, error);
                reject(error);
            });
    });
}

/**
 * Recursively find all CSV files
 */
function getAllCsvFiles(dirPath, arrayOfFiles = []) {
    const files = fs.readdirSync(dirPath);

    files.forEach(function (file) {
        if (fs.statSync(path.join(dirPath, file)).isDirectory()) {
            arrayOfFiles = getAllCsvFiles(path.join(dirPath, file), arrayOfFiles);
        } else {
            if (file.endsWith('.csv')) {
                arrayOfFiles.push(path.join(dirPath, file));
            }
        }
    });

    return arrayOfFiles;
}

/**
 * Main ingestion controller
 */
async function runIngestion() {
    const rootDir = 'F:\\OA\\doc\\OBD数据样本\\202412';

    try {
        logger.info(`Scanning for CSV files in ${rootDir}...`);
        const allFiles = getAllCsvFiles(rootDir);
        logger.info(`Found ${allFiles.length} CSV files to process.`);

        const CONCURRENCY = 5;
        const queue = [...allFiles];
        let processedCount = 0;

        const workers = Array(CONCURRENCY).fill(null).map(async (_, i) => {
            while (queue.length > 0) {
                const filePath = queue.shift();
                try {
                    await processFile(filePath);
                    processedCount++;
                    if (processedCount % 10 === 0) {
                        logger.info(`Progress: ${processedCount}/${allFiles.length} files processed.`);
                    }
                } catch (error) {
                    logger.error(`Failed to process ${filePath}`, error);
                }
            }
        });

        await Promise.all(workers);
        logger.info(' All files processed successfully.');
        process.exit(0);

    } catch (error) {
        logger.error('Ingestion failed:', error);
        process.exit(1);
    }
}

// Check if running directly
if (require.main === module) {
    runIngestion();
}

module.exports = { processFile, runIngestion };
