-- =========================================
-- OBD 性能优化 - ClickHouse 物化视图
-- P2: 预聚合高频查询数据
-- =========================================

-- 1. 小时级统计视图 (用于实时查询)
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
GROUP BY vin, hour;

-- 2. 日级统计视图 (用于趋势分析)
-- 注意：obd_data.obd_daily_stats 可能已存在，此处创建备用视图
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
GROUP BY vin, day;

-- 3. 全局车队统计 (用于 dashboard 对比)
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
GROUP BY day;

-- =========================================
-- 查询示例 (使用物化视图)
-- =========================================

-- 小时级查询：
-- SELECT
--     hour,
--     avgMerge(avg_speed_state) as avg_speed,
--     avgMerge(avg_nox_out_state) as avg_nox
-- FROM obd_data.hourly_stats_mv
-- WHERE vin = 'xxx' AND hour > now() - INTERVAL 24 HOUR
-- GROUP BY hour
-- ORDER BY hour;

-- 全局统计：
-- SELECT
--     avgMerge(fleet_avg_efficiency_state) * 100 as fleet_efficiency,
--     avgMerge(fleet_avg_nox_state) as fleet_nox
-- FROM obd_data.fleet_daily_stats_mv
-- WHERE day > now() - INTERVAL 30 DAY;

-- =========================================
-- 注意事项
-- =========================================
-- 1. 物化视图会占用额外存储空间
-- 2. 数据写入时会自动更新物化视图
-- 3. 建议在低峰期执行此脚本
-- 4. 执行前请备份数据或在测试环境验证
