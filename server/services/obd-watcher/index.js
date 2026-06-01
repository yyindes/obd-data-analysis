const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const chokidar = require('chokidar');
const { createClient } = require('@clickhouse/client');

// ==================== CONFIGURATION ====================
const WATCH_DIR = process.env.OBD_WATCH_DIR || path.resolve(__dirname, '../../data/obd');
const STATE_FILE = process.env.OBD_IMPORT_STATE_FILE || path.join(WATCH_DIR, '.import_state.json');
const BATCH_SIZE = 20000;
const DEBOUNCE_MS = 5000; // Wait 5 seconds after last file change before importing

const client = createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DB || 'obd_data',
});

const DB_COLUMNS = [
    'vin', 'collect_time', 'car_speed', 'engine_torque', 'friction_torque',
    'engine_speed', 'engine_flow_rate', 'scr_nox_input', 'scr_nox_output',
    'reaction_agent_allow', 'air_inflow', 'scr_temper_input', 'scr_temper_output',
    'dpf_pressure', 'engine_coolant', 'tank_liquid', 'position_state',
    'lng', 'lat', 'mileage'
];

// ==================== STATE MANAGEMENT ====================
let importedFiles = new Set();

function loadState() {
    try {
        if (fs.existsSync(STATE_FILE)) {
            const data = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
            importedFiles = new Set(data.importedFiles || []);
            console.log(`[State] Loaded ${importedFiles.size} previously imported files`);
        }
    } catch (err) {
        console.error('[State] Failed to load state:', err.message);
    }
}

function saveState() {
    try {
        fs.writeFileSync(STATE_FILE, JSON.stringify({
            importedFiles: Array.from(importedFiles),
            lastUpdated: new Date().toISOString()
        }, null, 2));
    } catch (err) {
        console.error('[State] Failed to save state:', err.message);
    }
}

// ==================== IMPORT LOGIC ====================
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
        process.stdout.write('.');
    } catch (error) {
        console.error('\n[Import] Batch insert error:', error.message);
    }
}

async function processFile(filePath) {
    return new Promise((resolve, reject) => {
        const rows = [];
        const stream = fs.createReadStream(filePath).pipe(csv());
        let totalRows = 0;

        stream.on('data', (row) => {
            rows.push(mapRow(row));
            totalRows++;

            if (rows.length >= BATCH_SIZE) {
                stream.pause();
                const batch = rows.splice(0, rows.length);
                insertBatch(batch).then(() => stream.resume()).catch(reject);
            }
        });

        stream.on('end', async () => {
            if (rows.length > 0) await insertBatch(rows);
            resolve(totalRows);
        });

        stream.on('error', reject);
    });
}

async function importFile(filePath) {
    const relPath = path.relative(WATCH_DIR, filePath);

    if (importedFiles.has(relPath)) {
        console.log(`[Skip] Already imported: ${relPath}`);
        return;
    }

    console.log(`\n[Import] Starting: ${relPath}`);
    const startTime = Date.now();

    try {
        const rowCount = await processFile(filePath);
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);

        importedFiles.add(relPath);
        saveState();

        console.log(`\n[Import] Completed: ${relPath} (${rowCount} rows in ${duration}s)`);
    } catch (err) {
        console.error(`\n[Import] Failed: ${relPath} - ${err.message}`);
    }
}

// ==================== FILE WATCHER ====================
let pendingFiles = [];
let debounceTimer = null;

function queueFile(filePath) {
    if (!filePath.endsWith('.csv')) return;
    if (!pendingFiles.includes(filePath)) {
        pendingFiles.push(filePath);
    }

    // Debounce: wait for file copy to complete
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(processPendingFiles, DEBOUNCE_MS);
}

async function processPendingFiles() {
    if (pendingFiles.length === 0) return;

    const files = [...pendingFiles];
    pendingFiles = [];

    console.log(`\n[Watcher] Processing ${files.length} new file(s)...`);

    for (const file of files) {
        await importFile(file);
    }

    console.log(`[Watcher] Batch complete. Waiting for new files...`);
}

// ==================== MAIN ====================
async function main() {
    console.log('==================================================');
    console.log('  OBD Data Auto-Import Watcher Service');
    console.log('==================================================');
    console.log(`Watching: ${WATCH_DIR}`);
    console.log(`State file: ${STATE_FILE}`);
    console.log('');

    fs.mkdirSync(WATCH_DIR, { recursive: true });
    loadState();

    // Initialize watcher
    const watcher = chokidar.watch(WATCH_DIR, {
        persistent: true,
        ignoreInitial: false, // Process existing files on startup
        depth: 3, // YYYYMM/YYYYMMDD/*.csv
        awaitWriteFinish: {
            stabilityThreshold: 2000,
            pollInterval: 500
        }
    });

    watcher
        .on('add', filePath => queueFile(filePath))
        .on('error', error => console.error('[Watcher] Error:', error))
        .on('ready', () => {
            console.log('[Watcher] Initial scan complete. Watching for changes...');
            // Process any files found during initial scan
            setTimeout(processPendingFiles, 3000);
        });

    // Graceful shutdown
    process.on('SIGINT', async () => {
        console.log('\n[Shutdown] Closing watcher and database connection...');
        await watcher.close();
        await client.close();
        saveState();
        process.exit(0);
    });
}

main().catch(err => {
    console.error('Fatal Error:', err);
    process.exit(1);
});
