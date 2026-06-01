
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { createClient } = require('@clickhouse/client');

const BATCH_SIZE = 20000;
const IMPORT_DIR = 'F:\\OA\\doc\\OBD数据样本\\202412';

const client = createClient({
    host: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
    clickhouse_settings: {
        async_insert: 1,
        wait_for_async_insert: 0,
    }
});

async function findCsvFiles(dir, fileList = []) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
            findCsvFiles(filePath, fileList);
        } else if (file.endsWith('.csv')) {
            fileList.push(filePath);
        }
    }
    return fileList;
}

function parseValue(key, value) {
    if (value === '' || value === undefined || value === null) return null;

    // Numeric fields check
    if (['car_speed', 'atmos_pressure', 'engine_torque', 'friction_torque', 'engine_speed',
        'engine_flow_rate', 'scr_nox_input', 'scr_nox_output', 'reaction_agent_allow',
        'air_inflow', 'scr_temper_input', 'scr_temper_output', 'dpf_pressure',
        'engine_coolant', 'tank_liquid', 'lng', 'lat', 'mileage'].includes(key)) {
        return parseFloat(value) || 0;
    }
    if (['position_state'].includes(key)) {
        return parseInt(value, 10) || 0;
    }
    return value;
}

async function insertBatch(rows) {
    if (rows.length === 0) return;
    try {
        await client.insert({
            table: 'obd_raw_data',
            values: rows,
            format: 'JSONEachRow'
        });
        // process.stdout.write('.');
    } catch (err) {
        console.error('\nInsert Error:', err.message);
        // console.error('First row of failed batch:', rows[0]);
    }
}

(async () => {
    console.log(`Scanning for CSV files in ${IMPORT_DIR}...`);
    const csvFiles = await findCsvFiles(IMPORT_DIR);
    console.log(`Found ${csvFiles.length} CSV files.`);

    let totalRows = 0;
    let fileCount = 0;
    const startTime = Date.now();

    for (const file of csvFiles) {
        // console.log(`Processing ${file}...`);
        let batch = [];

        await new Promise((resolve, reject) => {
            fs.createReadStream(file)
                .pipe(csv())
                .on('data', (row) => {
                    // Filter and transform
                    // Exclude geometry, it is not in the schema and is redundant with lng/lat
                    const { geometry, ...rest } = row;

                    // Transform types
                    const transformedRow = {};
                    for (const [key, val] of Object.entries(rest)) {
                        transformedRow[key] = parseValue(key, val);
                    }

                    batch.push(transformedRow);

                    if (batch.length >= BATCH_SIZE) {
                        insertBatch([...batch]); // insert copy
                        totalRows += batch.length;
                        batch = [];
                    }
                })
                .on('end', async () => {
                    if (batch.length > 0) {
                        await insertBatch(batch);
                        totalRows += batch.length;
                    }
                    fileCount++;
                    process.stdout.write(`\rFiles: ${fileCount}/${csvFiles.length} | Rows: ${totalRows} | Speed: ${Math.round(totalRows / ((Date.now() - startTime) / 1000))} rows/sec`);
                    resolve();
                })
                .on('error', (err) => {
                    console.error(`\nError reading ${file}:`, err);
                    reject(err);
                });
        });
    }

    console.log(`\n\nImport Complete!`);
    console.log(`Total Files: ${fileCount}`);
    console.log(`Total Rows: ${totalRows}`);
    console.log(`Time Elapsed: ${((Date.now() - startTime) / 1000).toFixed(2)}s`);
    await client.close();
})();
