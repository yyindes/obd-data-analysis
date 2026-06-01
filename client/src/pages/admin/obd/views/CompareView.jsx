import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as echarts from 'echarts';
import { GitCompareArrows, Plus, X, RefreshCw, Gauge, Wind, Activity } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';
import { ExportButton } from '../components';

/**
 * CompareView - 多车辆对比分析视图
 * 支持选择 2-4 辆车进行关键指标对比
 */
const CompareView = () => {
    const { vehicles, dateRange, customDateRange, config } = useOBD();
    const [selectedVins, setSelectedVins] = useState([]);
    const [compareData, setCompareData] = useState({});
    const [loading, setLoading] = useState(false);

    const chartRef = useRef(null);
    const chartInstance = useRef(null);

    // 车辆颜色映射
    const vehicleColors = ['#06b6d4', '#f43f5e', '#10b981', '#f59e0b'];

    // 添加车辆
    const addVehicle = (vin) => {
        if (selectedVins.length >= 4) {
            toast.error('最多支持对比 4 辆车');
            return;
        }
        if (selectedVins.includes(vin)) {
            toast.error('该车辆已添加');
            return;
        }
        setSelectedVins(prev => [...prev, vin]);
    };

    // 移除车辆
    const removeVehicle = (vin) => {
        setSelectedVins(prev => prev.filter(v => v !== vin));
    };

    // 获取对比数据
    const fetchCompareData = useCallback(async () => {
        if (selectedVins.length < 2) return;

        setLoading(true);
        try {
            const token = localStorage.getItem('obd_token');
            const results = {};

            for (const vin of selectedVins) {
                const params = new URLSearchParams({ range: dateRange, vin });
                if (config?.analysisYear) params.append('year', config.analysisYear);
                if (dateRange === 'custom' && customDateRange) {
                    params.append('startDate', customDateRange.startDate);
                    params.append('endDate', customDateRange.endDate);
                }

                try {
                    const res = await api.get(`/obd/overview/dashboard?${params.toString()}`);
                    if (res.data) {
                        results[vin] = res.data;
                    }
                } catch (e) {
                    console.error(`Failed to fetch for ${vin}`, e);
                }
            }

            setCompareData(results);
            renderChart(results);
        } catch (error) {
            console.error('对比数据获取失败:', error);
            toast.error('对比数据获取失败');
        } finally {
            setLoading(false);
        }
    }, [selectedVins, dateRange, customDateRange, config?.analysisYear]);

    // 渲染对比图表
    const renderChart = (data) => {
        if (!chartRef.current || Object.keys(data).length < 2) return;

        if (!chartInstance.current) {
            chartInstance.current = echarts.init(chartRef.current);
        }

        const vins = Object.keys(data);
        const metrics = [
            { key: 'avgSpeed', label: '平均车速 (km/h)', field: 'stats.avgSpeed' },
            { key: 'avgNox', label: '平均 NOx (ppm)', field: 'stats.avgNox' },
            { key: 'avgEfficiency', label: 'SCR 效率 (%)', field: 'stats.avgEfficiency' },
            { key: 'avgTorque', label: '平均负荷 (Nm)', field: 'stats.avgTorque' },
        ];

        const option = {
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                backgroundColor: 'rgba(30, 41, 59, 0.95)',
                borderColor: '#06b6d4',
                borderWidth: 1,
                textStyle: { color: '#f8fafc' }
            },
            legend: {
                data: vins.map(vin => vin.substring(0, 8) + '...'),
                top: 10,
                right: 20,
                textStyle: { color: '#94a3b8' }
            },
            grid: { top: 60, right: 40, bottom: 40, left: 60 },
            xAxis: {
                type: 'category',
                data: metrics.map(m => m.label),
                axisLabel: { color: '#94a3b8', fontSize: 10, rotate: 15 },
                axisLine: { lineStyle: { color: '#334155' } }
            },
            yAxis: {
                type: 'value',
                splitLine: { lineStyle: { color: '#1e293b' } },
                axisLabel: { color: '#94a3b8' }
            },
            series: vins.map((vin, idx) => ({
                name: vin.substring(0, 8) + '...',
                type: 'bar',
                data: metrics.map(m => {
                    const stats = data[vin]?.stats || {};
                    return Number(stats[m.key] || 0).toFixed(2);
                }),
                itemStyle: {
                    color: vehicleColors[idx],
                    borderRadius: [4, 4, 0, 0]
                },
                barGap: '20%'
            }))
        };

        chartInstance.current.setOption(option, true);
    };

    // 监听选中车辆变化
    useEffect(() => {
        if (selectedVins.length >= 2) {
            fetchCompareData();
        }
    }, [selectedVins, fetchCompareData]);

    // 图表 resize
    useEffect(() => {
        const handleResize = () => chartInstance.current?.resize();
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
            chartInstance.current?.dispose();
        };
    }, []);

    return (
        <div className="h-full flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Compact control bar - no title */}
            {selectedVins.length >= 2 && (
                <div className="shrink-0 flex justify-end">
                    <button
                        onClick={fetchCompareData}
                        className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-2"
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                        刷新对比
                    </button>
                </div>
            )}

            {/* 车辆选择器 */}
            <div className="shrink-0 bg-slate-900 border border-white/10 rounded-xl p-4">
                <div className="flex items-center gap-4 flex-wrap">
                    <span className="text-xs text-slate-400 font-bold uppercase tracking-widest">选择车辆 (2-4)：</span>

                    {/* 已选车辆标签 */}
                    {selectedVins.map((vin, idx) => (
                        <div
                            key={vin}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono"
                            style={{ backgroundColor: `${vehicleColors[idx]}20`, borderColor: `${vehicleColors[idx]}50`, border: '1px solid' }}
                        >
                            <span style={{ color: vehicleColors[idx] }}>{vin.substring(0, 10)}...</span>
                            <button onClick={() => removeVehicle(vin)} className="hover:text-white transition-colors">
                                <X size={12} />
                            </button>
                        </div>
                    ))}

                    {/* 添加车辆 */}
                    {selectedVins.length < 4 && (
                        <div className="relative group">
                            <button className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/10 rounded-lg text-xs text-slate-400 hover:text-white transition-all">
                                <Plus size={12} />
                                添加车辆
                            </button>
                            <div className="absolute top-full left-0 mt-1 bg-slate-800 border border-white/10 rounded-lg shadow-xl z-50 max-h-48 overflow-y-auto hidden group-hover:block">
                                {vehicles.filter(v => !selectedVins.includes(v)).map(vin => (
                                    <button
                                        key={vin}
                                        onClick={() => addVehicle(vin)}
                                        className="w-full px-4 py-2 text-left text-xs font-mono text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                                    >
                                        {vin}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* 对比图表区域 */}
            <div className="flex-1 bg-slate-900 border border-white/10 rounded-2xl p-6 relative min-h-0">
                {selectedVins.length < 2 ? (
                    <div className="h-full flex items-center justify-center">
                        <div className="text-center">
                            <GitCompareArrows size={48} className="text-slate-700 mx-auto mb-4" />
                            <p className="text-slate-500 font-medium">请选择至少 2 辆车进行对比</p>
                            <p className="text-[10px] text-slate-600 mt-2">点击"添加车辆"开始对比分析</p>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
                            <ExportButton
                                data={Object.entries(compareData).map(([vin, d]) => ({
                                    vin,
                                    avgSpeed: d.stats?.avgSpeed,
                                    avgNox: d.stats?.avgNox,
                                    avgEfficiency: d.stats?.avgEfficiency,
                                    avgTorque: d.stats?.avgTorque
                                }))}
                                filename="车辆对比数据"
                                columns={[
                                    { key: 'vin', label: 'VIN' },
                                    { key: 'avgSpeed', label: '平均车速' },
                                    { key: 'avgNox', label: '平均NOx' },
                                    { key: 'avgEfficiency', label: 'SCR效率' },
                                    { key: 'avgTorque', label: '平均负荷' }
                                ]}
                            />
                        </div>
                        <div ref={chartRef} className="w-full h-full" />

                        {loading && (
                            <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center">
                                <div className="w-10 h-10 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin" />
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* 指标卡片对比 */}
            {selectedVins.length >= 2 && Object.keys(compareData).length >= 2 && (
                <div className="shrink-0 grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        { icon: Gauge, label: '平均车速', key: 'avgSpeed', unit: 'km/h', color: 'cyan' },
                        { icon: Wind, label: '平均 NOx', key: 'avgNox', unit: 'ppm', color: 'rose' },
                        { icon: Activity, label: 'SCR 效率', key: 'avgEfficiency', unit: '%', color: 'emerald' },
                        { icon: Activity, label: '平均负荷', key: 'avgTorque', unit: 'Nm', color: 'amber' },
                    ].map(metric => (
                        <div key={metric.key} className="bg-slate-900 border border-white/10 rounded-xl p-4">
                            <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
                                <metric.icon size={12} className={`text-${metric.color}-400`} />
                                {metric.label}
                            </div>
                            <div className="space-y-2">
                                {selectedVins.map((vin, idx) => (
                                    <div key={vin} className="flex items-center justify-between">
                                        <span className="text-[10px] font-mono text-slate-500">{vin.substring(0, 8)}</span>
                                        <span className="font-mono font-bold" style={{ color: vehicleColors[idx] }}>
                                            {Number(compareData[vin]?.stats?.[metric.key] || 0).toFixed(1)}
                                            <span className="text-[8px] text-slate-500 ml-1">{metric.unit}</span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default CompareView;
