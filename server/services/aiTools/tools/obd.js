/**
 * OBD 车辆数据分析工具
 * 使用 ClickHouse 进行大数据分析
 */

const clickhouseService = require('../../clickhouse');

const obdTools = {
    // OBD 数据分析
    analyze_obd_data: {
        description: '深度分析 OBD 车辆数据。支持实时诊断 (Real-time) 和 统计分析 (Analysis) 两种模式。',
        parameters: ['metric', 'aggregation', 'time_range', 'vin', 'dimension', 'scope'],
        execute: async (params, userId) => {
            try {
                const { metric, aggregation, time_range = '24h', vin, dimension = 'day', scope = 'fleet' } = params;

                // Time Range Map
                const rangeMap = {
                    '24h': 'INTERVAL 24 HOUR',
                    '7d': 'INTERVAL 7 DAY',
                    '30d': 'INTERVAL 30 DAY',
                    'all': 'INTERVAL 3650 DAY'
                };
                const interval = rangeMap[time_range] || 'INTERVAL 24 HOUR';

                // 1. Multi-Dimensional Analysis
                if (metric === 'analysis' || dimension) {
                    let timeFunc = 'toStartOfDay';
                    let format = '%Y-%m-%d';

                    if (dimension === 'month') {
                        timeFunc = 'toStartOfMonth';
                        format = '%Y-%m';
                    } else if (dimension === 'year') {
                        timeFunc = 'toStartOfYear';
                        format = '%Y';
                    }

                    let whereClause = `collect_time > now() - ${interval}`;
                    let queryParams = {};

                    if (scope === 'single' && vin) {
                        whereClause += ' AND vin = {vin:String}';
                        queryParams.vin = vin;
                    }

                    const query = `
            SELECT 
                formatDateTime(${timeFunc}(collect_time), '${format}') as time_key,
                max(mileage) - min(mileage) as total_distance,
                avg(engine_flow_rate) as avg_fuel_rate,
                avg(scr_nox_output) as avg_nox_out,
                avg(engine_coolant) as avg_coolant,
                count(DISTINCT vin) as active_vehicles
            FROM obd_data.obd_raw_data
            WHERE ${whereClause}
            GROUP BY time_key
            ORDER BY time_key ASC
          `;

                    const resultSet = await clickhouseService.client.query({
                        query,
                        query_params: queryParams,
                        format: 'JSONEachRow',
                    });
                    const result = await resultSet.json();

                    return {
                        success: true,
                        data: result,
                        message: `已完成 ${scope === 'single' ? vin : '车队'} 的 ${dimension} 维度分析`
                    };
                }

                // 2. Real-time/Trend Logic
                const colMap = {
                    'speed': 'car_speed',
                    'rpm': 'engine_speed',
                    'torque': 'engine_torque',
                    'fuel_rate': 'engine_flow_rate',
                    'coolant': 'engine_coolant',
                    'nox_in': 'scr_nox_input',
                    'nox_out': 'scr_nox_output',
                    'dpf_pressure': 'dpf_pressure'
                };
                const col = colMap[metric] || 'car_speed';

                let query = '';
                let queryParams = {};

                if (metric === 'overview') {
                    query = `
            SELECT 
                count(DISTINCT vin) as distinct_vehicles,
                avg(car_speed) as avg_speed,
                avg(engine_flow_rate) as avg_fuel_rate,
                avg(scr_nox_output) as avg_nox,
                avg(dpf_pressure) as avg_dpf
            FROM obd_data.obd_raw_data
            WHERE collect_time > now() - ${interval}
            ${vin ? `AND vin = {vin:String}` : ''}
          `;
                    queryParams = vin ? { vin } : {};
                } else if (aggregation === 'trend') {
                    query = `
            SELECT 
                toStartOfHour(collect_time) as time,
                avg(${col}) as value
            FROM obd_data.obd_raw_data
            WHERE collect_time > now() - ${interval}
            ${vin ? `AND vin = {vin:String}` : ''}
            GROUP BY time
            ORDER BY time ASC
          `;
                    queryParams = vin ? { vin } : {};
                } else {
                    const aggFunc = aggregation === 'max' ? 'max' : (aggregation === 'min' ? 'min' : 'avg');
                    query = `
            SELECT ${aggFunc}(${col}) as value
            FROM obd_data.obd_raw_data
            WHERE collect_time > now() - ${interval}
            ${vin ? `AND vin = {vin:String}` : ''}
          `;
                    queryParams = vin ? { vin } : {};
                }

                const resultSet = await clickhouseService.client.query({
                    query,
                    query_params: queryParams,
                    format: 'JSONEachRow',
                });
                const result = await resultSet.json();

                return {
                    success: true,
                    data: result,
                    message: `已完成 ${metric} 的 ${aggregation || '概览'} 分析 (${time_range})`
                };

            } catch (error) {
                return { success: false, message: 'OBD Analysis Failed: ' + error.message };
            }
        }
    }
};

module.exports = obdTools;
