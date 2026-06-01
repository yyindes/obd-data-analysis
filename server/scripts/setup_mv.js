const { createClient } = require('@clickhouse/client');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../..', '.env') });

const clickhouse = createClient({
    url: process.env.CLICKHOUSE_URL || 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DB || 'obd_data',
    request_timeout: 90000 // 90s timeout
});

async function run() {
    try {
        console.log('Connecting to ClickHouse...');

        // 1. Create Aggregated Target Table
        console.log('Creating target table: daily_overview_agg...');
        await clickhouse.command({
            query: `
                CREATE TABLE IF NOT EXISTS obd_data.daily_overview_agg (
                    day Date,
                    total_records UInt64,
                    unique_vins_state AggregateFunction(uniq, String),
                    avg_eff_state AggregateFunction(avg, Float32)
                )
                ENGINE = AggregatingMergeTree()
                ORDER BY (day)
                PARTITION BY toYYYYMM(day)
            `
        });

        // 2. Create Materialized View
        console.log('Creating Materialized View: daily_overview_mv...');
        await clickhouse.command({
            query: `
                CREATE MATERIALIZED VIEW IF NOT EXISTS obd_data.daily_overview_mv
                TO obd_data.daily_overview_agg
                AS SELECT
                    toDate(collect_time) as day,
                    count() as total_records,
                    uniqState(vin) as unique_vins_state,
                    avgState(scr_efficiency) as avg_eff_state
                FROM obd_data.obd_clean_data
                GROUP BY day
            `
        });

        console.log('Materialized View created successfully.');

        // 3. Populate Last 30 Days
        console.log('Populating last 30 days of data into MV...');
        const now = new Date();
        const lastMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        await clickhouse.command({
            query: `
                INSERT INTO obd_data.daily_overview_agg
                SELECT
                    toDate(collect_time) as day,
                    count() as total_records,
                    uniqState(vin) as unique_vins_state,
                    avgState(scr_efficiency) as avg_eff_state
                FROM obd_data.obd_clean_data
                WHERE collect_time >= '${lastMonth}'
                GROUP BY day
            `,
            clickhouse_settings: {
                max_execution_time: 600
            }
        });
        console.log('Historical data (30 days) populated.');

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await clickhouse.close();
    }
}

run();
