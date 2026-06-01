const { createClient } = require('@clickhouse/client');
const { logger } = require('./logger');

const clickhouseHost = process.env.CLICKHOUSE_HOST || 'http://clickhouse:8123';
console.log(`🔌 [ClickHouse] Connecting to: ${clickhouseHost}`);

const client = createClient({
    url: clickhouseHost,
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '123456',
    database: 'default',
    // P2: 连接池与性能优化
    max_open_connections: 10,
    request_timeout: 30000,
    compression: {
        response: true,
        request: true
    }
});

/**
 * ClickHouse Service for high-performance time-series data
 */
const clickhouseService = {
    client,

    /**
     * Initialize Schema
     */
    async initSchema() {
        try {
            logger.info('Initializing ClickHouse schema...');

            // Ensure Database Exists
            await client.command({
                query: `CREATE DATABASE IF NOT EXISTS obd_data`,
            });

            // Create OBD Raw Data table
            const query = `
            CREATE TABLE IF NOT EXISTS obd_data.obd_raw_data (
                vin LowCardinality(String),
                collect_time DateTime64(3, 'Asia/Shanghai'),
                engine_speed Float32,
                engine_torque Float32,
                friction_torque Float32,
                engine_flow_rate Float32,
                scr_nox_input Float32,
                scr_nox_output Float32,
                car_speed Float32,
                mileage Float64,
                scr_temper_input Float32,
                scr_temper_output Float32,
                dpf_pressure Float32,
                tank_liquid Float32,
                reaction_agent_allow Float32,
                air_inflow Float32,
                engine_coolant Float32,
                position_state UInt32,
                lng Float64,
                lat Float64
            ) ENGINE = MergeTree()
            PARTITION BY toYYYYMM(collect_time)
            ORDER BY (vin, collect_time)
            `;

            await client.command({
                query: query,
            });

            await client.command({
                query: `
                CREATE TABLE IF NOT EXISTS obd_data.obd_raw_buffer AS obd_data.obd_raw_data
                ENGINE = Null
                `,
            });

            await client.command({
                query: `
                CREATE MATERIALIZED VIEW IF NOT EXISTS obd_data.mv_raw_to_bronze
                TO obd_data.obd_raw_data
                AS SELECT * FROM obd_data.obd_raw_buffer
                `,
            });

            // Create OBD Clean Data table (Missing Fix)
            const cleanQuery = `
            CREATE TABLE IF NOT EXISTS obd_data.obd_clean_data (
                vin LowCardinality(String),
                collect_time DateTime64(3, 'Asia/Shanghai'),
                engine_speed Float32,
                engine_torque Float32,
                friction_torque Float32,
                engine_flow_rate Float32,
                scr_nox_input Float32,
                scr_nox_output Float32,
                car_speed Float32,
                mileage Float64,
                scr_temper_input Float32,
                scr_temper_output Float32,
                dpf_pressure Float32,
                tank_liquid Float32,
                reaction_agent_allow Float32,
                air_inflow Float32,
                engine_coolant Float32,
                position_state UInt32,
                lng Float64,
                lat Float64,
                acceleration Float32 DEFAULT 0,
                scr_efficiency Float32 DEFAULT if(scr_nox_input > 0, greatest(-1, least(1, 1 - (scr_nox_output / scr_nox_input))), 0),
                engine_load Float32 DEFAULT engine_torque,
                urea_level Float32 DEFAULT reaction_agent_allow,
                is_driving UInt8 DEFAULT 0,
                is_valid_nox UInt8 DEFAULT 0,
                is_logic_conflict UInt8 DEFAULT 0,
                is_dewpoint UInt8 DEFAULT 0,
                is_motoring UInt8 DEFAULT 0,
                is_abnormal UInt8 DEFAULT 0,
                clean_timestamp DateTime DEFAULT now()
            ) ENGINE = MergeTree()
            PARTITION BY toYYYYMM(collect_time)
            ORDER BY (vin, collect_time)
            `;

            await client.command({
                query: cleanQuery,
            });

            await client.command({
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
                `,
            });

            await client.command({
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
                `,
            });

            // Auto-init materialized views
            await this.initMaterializedViews();

            logger.info('ClickHouse schema initialized successfully.');
        } catch (error) {
            logger.error('Failed to initialize ClickHouse schema:', error);
            throw error;
        }
    },

    /**
     * Initialize Materialized Views for query optimization
     * Called automatically on service startup
     */
    async initMaterializedViews() {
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
                        maxState(mileage) as max_mileage_state,
                        minState(mileage) as min_mileage_state,
                        countState() as point_count_state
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
                        countState() as record_count_state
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

        logger.info('Initializing ClickHouse materialized views...');

        for (const view of views) {
            try {
                await client.command({ query: view.sql });
                logger.debug(`Materialized view ${view.name} initialized`);
            } catch (err) {
                // Ignore "already exists" errors
                if (!err.message?.includes('already exists')) {
                    logger.warn(`Failed to create ${view.name}: ${err.message}`);
                }
            }
        }

        logger.info('Materialized views initialization complete');
    },

    /**
     * Batch insert data
     * @param {Array} rows 
     */
    async insertOBDData(rows) {
        if (!rows || rows.length === 0) return;

        try {
            await client.insert({
                table: 'obd_data.obd_raw_buffer',
                values: rows,
                format: 'JSONEachRow',
            });
        } catch (error) {
            logger.error('ClickHouse batch insert failed:', error);
            throw error;
        }
    },

    /**
     * Batch insert CLEANED data
     * @param {Array} rows 
     */
    async insertCleanData(rows) {
        if (!rows || rows.length === 0) return;

        try {
            await client.insert({
                table: 'obd_data.obd_clean_data',
                values: rows,
                format: 'JSONEachRow',
            });
        } catch (error) {
            logger.error('ClickHouse CLEAN insert failed:', error);
            throw error;
        }
    },

    /**
     * Health check
     */
    async ping() {
        try {
            const result = await client.query({ query: 'SELECT 1' });
            return !!result;
        } catch (error) {
            logger.error('ClickHouse ping failed:', error);
            return false;
        }
    }
};

module.exports = clickhouseService;
