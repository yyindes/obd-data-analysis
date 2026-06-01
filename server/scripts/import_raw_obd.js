const fs = require('fs');
const path = require('path');
const { fork } = require('child_process');

// Configuration
const IMPORT_ROOT = 'F:\\OA\\doc\\OBD数据\\202412';
const MAX_WORKERS = 4; // Parallelism limit

async function runWorker(filePath) {
    return new Promise((resolve, reject) => {
        const worker = fork(path.join(__dirname, 'import_worker.js'));
        let totalImported = 0;

        worker.on('message', (msg) => {
            if (msg.type === 'progress') {
                process.stdout.write('.');
                totalImported += msg.count;
            } else if (msg.type === 'done') {
                resolve(msg.count);
            } else if (msg.type === 'error') {
                console.error(`\nWorker Object Error: ${msg.error}`);
            }
        });

        worker.on('exit', (code) => {
            if (code !== 0) {
                reject(new Error(`Worker stopped with exit code ${code}`));
            }
        });

        worker.send({ type: 'start', filePath });
    });
}

async function main() {
    console.log(`Starting Parallel Import from ${IMPORT_ROOT}`);
    const targetSubdir = process.argv[2];
    const allSubdirs = fs.readdirSync(IMPORT_ROOT, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);

    if (targetSubdir && !allSubdirs.includes(targetSubdir)) {
        console.error(`Subdirectory ${targetSubdir} not found.`);
        process.exit(1);
    }

    const completedSubdirs = ['20241201'];
    const subdirs = (targetSubdir ? [targetSubdir] : allSubdirs).filter(d => !completedSubdirs.includes(d));

    console.log(`Found ${allSubdirs.length} subdirectories. Processing ${subdirs.length} (Skipping: ${completedSubdirs.join(', ')}).`);

    let totalRowsImported = 0;
    const startTime = Date.now();

    for (const subdir of subdirs) {
        const dirPath = path.join(IMPORT_ROOT, subdir);
        console.log(`\nProcessing ${subdir}...`);

        const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.csv'));
        console.log(`  > Found ${files.length} CSV files.`);

        // Process files in batches of MAX_WORKERS
        for (let i = 0; i < files.length; i += MAX_WORKERS) {
            const batch = files.slice(i, i + MAX_WORKERS);
            const promises = batch.map(file => {
                const filePath = path.join(dirPath, file);
                return runWorker(filePath).catch(err => {
                    console.error(`FAILED ${file}: ${err.message}`);
                    return 0;
                });
            });

            const results = await Promise.all(promises);
            totalRowsImported += results.reduce((a, b) => a + b, 0);
        }
    }

    const duration = (Date.now() - startTime) / 1000;
    console.log(`\n\n========================================`);
    console.log(`Import Completed in ${duration.toFixed(2)}s`);
    console.log(`Total Directories: ${subdirs.length}`);
    console.log(`Total Rows Imported: ${totalRowsImported}`);
    console.log(`========================================`);
}

main().catch(err => {
    console.error('Fatal Error:', err);
    process.exit(1);
});
