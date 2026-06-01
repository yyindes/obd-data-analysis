const fs = require('fs');
const csv = require('csv-parser');
const { createClient } = require('@clickhouse/client');

// Configuration
const BATCH_SIZE = 20000;

// Re-create client in worker
const client = createClient({
    url: 'http://localhost:8123',
    username: 'default',
    password: '123456',
    database: 'obd_data',
});

const DB_COLUMNS = [
    'vin', 'collect_time', 'car_speed', 'engine_torque', 'friction_torque',
    'engine_speed', 'engine_flow_rate', 'scr_nox_input', 'scr_nox_output',
    'reaction_agent_allow', 'air_inflow', 'scr_temper_input', 'scr_temper_output',
    'dpf_pressure', 'engine_coolant', 'tank_liquid', 'position_state',
    'lng', 'lat', 'mileage'
];

function mapRow(row) {
    const newRow = {};
    DB_COLUMNS.forEach(col => {
        let val = row[col];
        if (col === 'collect_time' || col === 'vin') {
            newRow[col] = val;
        } else {
            const num = parseFloat(val);
            newRow[col] = isNaN(num) ? 0 : num;
        }
    });
    return newRow;
}

async function insertBatch(batch) {
    if (batch.length === 0) return;
    try {
        await client.insert({
            table: 'obd_data.obd_raw_buffer',
            values: batch,
            format: 'JSONEachRow',
        });
    } catch (error) {
        process.send({ type: 'error', error: error.message });
    }
}

async function processFile(filePath) {
    return new Promise((resolve, reject) => {
        const rows = [];
        const stream = fs.createReadStream(filePath).pipe(csv());
        let totalFileRows = 0;

        stream.on('data', (row) => {
            const mapped = mapRow(row);
            rows.push(mapped);
            totalFileRows++;

            if (rows.length >= BATCH_SIZE) {
                stream.pause();
                const batch = rows.splice(0, rows.length);
                insertBatch(batch).then(() => {
                    process.send({ type: 'progress', count: batch.length });
                    stream.resume();
                }).catch(err => {
                    stream.destroy(err);
                });
            }
        });

        stream.on('end', async () => {
            if (rows.length > 0) {
                await insertBatch(rows);
                process.send({ type: 'progress', count: rows.length });
            }
            resolve(totalFileRows);
        });

        stream.on('error', (err) => {
            reject(err);
        });
    });
}

// Receive file path from master
process.on('message', async (msg) => {
    if (msg.type === 'start') {
        try {
            const count = await processFile(msg.filePath);
            // Close client before exit
            await client.close();
            process.send({ type: 'done', count });
            process.exit(0);
        } catch (err) {
            process.send({ type: 'error', error: err.message });
            process.exit(1);
        }
    }
});
