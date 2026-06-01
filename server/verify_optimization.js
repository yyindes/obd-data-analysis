const fs = require('fs');
const path = require('path');
// Load .env explicitly from parent directory (OA root)
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { initDatabase, query } = require('./db/index');
const { TOOLS } = require('./services/aiTools');

const logFile = './verify_log.txt';

function log(msg) {
    console.log(msg);
    try { fs.appendFileSync(logFile, msg + '\n'); } catch (e) { }
}

const userId = '1';

async function verify() {
    try {
        fs.writeFileSync(logFile, 'Starting Verification...\n');
        log('Loading .env from: ' + path.join(__dirname, '.env'));

        // Construct DATABASE_URL if not set
        if (!process.env.DATABASE_URL && process.env.DB_HOST) {
            log('Constructing DATABASE_URL...');
            const check = (val, name) => { if (!val) throw new Error(name + ' not set'); return val; };
            const user = check(process.env.DB_USER, 'DB_USER');
            const pass = check(process.env.DB_PASSWORD, 'DB_PASSWORD');
            const host = check(process.env.DB_HOST, 'DB_HOST');
            const port = process.env.DB_PORT || 5432;
            const name = check(process.env.DB_NAME, 'DB_NAME');
            process.env.DATABASE_URL = `postgresql://${user}:${pass}@${host}:${port}/${name}`;
            log('DATABASE_URL constructed.');
        }

        log('Init DB...');
        await initDatabase();
        log('✅ DB Initialized');

        // --- P2: Charts in deep_analyze_report ---
        log('\n--- P2 Verification: Charts ---');
        // Try to find report 27
        const result = await TOOLS.deep_analyze_report.execute({ period_number: 27 }, userId);
        if (result.success) {
            log('Analyze Result Success.');
            if (result.data.charts && result.data.charts.length > 0) {
                log('✅ P2 Charts Generated successfully.');
                result.data.charts.forEach(c => log(`   - [${c.type}] ${c.title}`));
            } else {
                log('❌ P2 Charts Missing.');
            }
        } else {
            log('❌ P2 Deep Analyze Failed: ' + result.message);
        }

        // --- P3: Comparison ---
        log('\n--- P3 Verification: Comparison ---');
        const compResult = await TOOLS.compare_report_metrics.execute({ period_count: 5 }, userId);
        if (compResult.success && compResult.data.comparison) {
            log(`Compared ${compResult.data.reports_count} reports.`);
            const first = compResult.data.comparison[0];
            if (first) {
                log('Latest Report Period: ' + first.periodStr);
                log('Metrics found: ' + Object.keys(first.metrics).join(', '));

                if (first.metrics.penalty !== undefined || first.metrics.roadCheck !== undefined) {
                    log('✅ P3 New Metrics (penalty/roadCheck) verified.');
                }

                if (compResult.data.summary) {
                    log('✅ P3 Summary: ' + compResult.data.summary);
                }

                if (compResult.data.charts && compResult.data.charts.length > 0) {
                    log('✅ P3 Comparison Charts: ' + compResult.data.charts.length);
                }
            } else {
                log('❌ P3 Comparison: No reports returned.');
            }
        } else {
            log('❌ P3 Comparison Failed: ' + compResult.message);
        }

    } catch (err) {
        log('Verification Error: ' + err.stack);
    }

    process.exit(0);
}

verify();
