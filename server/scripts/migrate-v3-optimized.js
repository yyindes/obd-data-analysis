const { createClient } = require('@clickhouse/client');

const client = createClient({
    url: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
});

async function migrateV3() {
    console.log('🚀 Starting V3 Architecture Upgrade (Aggregations & MVs)...');

    try {
        // 1. Create AggregatingMergeTree Table for Daily Stats
        // Stores pre-aggregated intermediate states (avgState, sumState)
        console.log('📦 Creating obd_daily_stats (AggregatingMergeTree)...');
        await client.command({
            query: `
            CREATE TABLE IF NOT EXISTS obd_data.obd_daily_stats (
                vin LowCardinality(String),
                day Date,
                
                -- Aggregated States
                avg_speed_state AggregateFunction(avg, Float32),
                avg_rpm_state AggregateFunction(avg, Float32),
                avg_torque_state AggregateFunction(avg, Float32),
                avg_nox_out_state AggregateFunction(avg, Float32),
                avg_efficiency_state AggregateFunction(avg, Float32),
                avg_fuel_rate_state AggregateFunction(avg, Float32),
                
                max_nox_state AggregateFunction(max, Float32),
                total_mileage_state AggregateFunction(max, Float64), -- improved: max of timestamp? or delta? simplified to max - min technically but max is a proxy for "latest"
                
                data_points_state AggregateFunction(count, UInt64)
            )
            ENGINE = AggregatingMergeTree()
            PARTITION BY toYYYYMM(day)
            ORDER BY (vin, day)
            PRIMARY KEY (vin, day)
            `
        });

        // 2. Create Materialized View to populate it
        console.log('⚡ Creating mv_obd_daily_stats (Materialized View)...');
        // Drop if exists to ensure definition is fresh (dev only, usually be careful)
        await client.command({ query: `DROP TABLE IF EXISTS obd_data.mv_obd_daily_stats` });

        await client.command({
            query: `
            CREATE MATERIALIZED VIEW obd_data.mv_obd_daily_stats
            TO obd_data.obd_daily_stats
            AS SELECT
                vin,
                toDate(collect_time) as day,
                
                avgState(car_speed) as avg_speed_state,
                avgState(engine_speed) as avg_rpm_state,
                avgState(engine_torque) as avg_torque_state,
                avgState(scr_nox_output) as avg_nox_out_state,
                avgState(scr_efficiency) as avg_efficiency_state,
                avgState(engine_flow_rate) as avg_fuel_rate_state,
                
                maxState(scr_nox_output) as max_nox_state,
                maxState(mileage) as total_mileage_state,
                
                countState() as data_points_state
            FROM obd_data.obd_clean_data
            GROUP BY vin, day
            `
        });

        // 3. Backfill Data (Optimize)
        // Insert existing data into the new table
        console.log('🔄 Backfilling existing data into Aggregates...');
        await client.command({
            query: `
            INSERT INTO obd_data.obd_daily_stats
            SELECT
                vin,
                toDate(collect_time) as day,
                
                avgState(car_speed),
                avgState(engine_speed),
                avgState(engine_torque),
                avgState(scr_nox_output),
                avgState(scr_efficiency),
                avgState(engine_flow_rate),
                
                maxState(scr_nox_output),
                maxState(mileage),
                
                countState()
            FROM obd_data.obd_clean_data
            GROUP BY vin, day
            `
        });

        console.log('✅ V3 Upgrade Complete. Aggregations are live.');
        process.exit(0);
    } catch (e) {
        console.error('❌ Migration Failed:', e);
        process.exit(1);
    }
}

migrateV3();
