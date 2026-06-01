/**
 * ClickHouse 物化视图初始化脚本
 * 执行方式: node scripts/init_materialized_views.js
 */

const { createClient } = require('@clickhouse/client');
require('dotenv').config({ path: '../.env' });

const client = createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://127.0.0.1:8123',
    username: process.env.CLICKHOUSE_USER || 'obd_user',
    password: process.env.CLICKHOUSE_PASSWORD || 'obd_password_123',
    database: 'default',
});

const views = [
    {
        name: 'hourly_stats_mv',
        sql: `
            CREATE MATERIALIZED VIEW IF NOT EXISTS obd_data.hourly_stats_mv
            ENGINE = AggregatingMergeTree()
            PARTITION BY toYYYYMM(hour)
            ORDER BY (vin, hour)
            AS SELECT
                vin,
                toStartOfHour(collect_time) as hour,
                avgState(car_speed) as avg_speed_state,
                avgState(engine_speed) as avg_rpm_state,
                avgState(scr_nox_output) as avg_nox_out_state,
                avgState(scr_efficiency) as avg_efficiency_state,
                avgState(engine_torque) as avg_torque_state,
                avgState(engine_coolant) as avg_coolant_state,
                maxState(mileage) as max_mileage_state,
                minState(mileage) as min_mileage_state,
                countState() as point_count_state,
                sumState(is_logic_conflict) as conflict_count_state
            FROM obd_data.obd_clean_data
            GROUP BY vin, hour
        `
    },
    {
        name: 'daily_summary_mv',
        sql: `
            CREATE MATERIALIZED VIEW IF NOT EXISTS obd_data.daily_summary_mv
            ENGINE = AggregatingMergeTree()
            PARTITION BY toYYYYMM(day)
            ORDER BY (vin, day)
            AS SELECT
                vin,
                toStartOfDay(collect_time) as day,
                avgState(car_speed) as avg_speed_state,
                avgState(scr_nox_output) as avg_nox_state,
                avgState(scr_efficiency) as avg_efficiency_state,
                maxState(mileage) as max_mileage_state,
                minState(mileage) as min_mileage_state,
                countState() as record_count_state,
                countIfState(scr_nox_output > 500) as exceed_count_state
            FROM obd_data.obd_clean_data
            GROUP BY vin, day
        `
    },
    {
        name: 'fleet_daily_stats_mv',
        sql: `
            CREATE MATERIALIZED VIEW IF NOT EXISTS obd_data.fleet_daily_stats_mv
            ENGINE = AggregatingMergeTree()
            PARTITION BY toYYYYMM(day)
            ORDER BY (day)
            AS SELECT
                toStartOfDay(collect_time) as day,
                uniqState(vin) as unique_vehicles_state,
                avgState(scr_efficiency) as fleet_avg_efficiency_state,
                avgState(scr_nox_output) as fleet_avg_nox_state,
                avgState(engine_flow_rate) as fleet_avg_fuel_rate_state,
                countState() as total_points_state
            FROM obd_data.obd_clean_data
            GROUP BY day
        `
    }
];

async function initViews() {
    console.log('🔧 Initializing ClickHouse Materialized Views...\n');

    try {
        // Test connection
        const ping = await client.query({ query: 'SELECT 1' });
        console.log('✅ ClickHouse connection successful\n');

        for (const view of views) {
            try {
                console.log(`📊 Creating view: ${view.name}...`);
                await client.command({ query: view.sql });
                console.log(`   ✅ ${view.name} created successfully\n`);
            } catch (err) {
                if (err.message.includes('already exists')) {
                    console.log(`   ⚠️ ${view.name} already exists (skipped)\n`);
                } else {
                    console.log(`   ❌ Failed to create ${view.name}: ${err.message}\n`);
                }
            }
        }

        console.log('\n========================================');
        console.log('  Materialized Views Initialization Done');
        console.log('========================================\n');

    } catch (err) {
        console.error('❌ ClickHouse connection failed:', err.message);
        process.exit(1);
    } finally {
        await client.close();
    }
}

initViews();
