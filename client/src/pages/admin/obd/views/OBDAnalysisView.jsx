import React, { useState, useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { Database, TrendingUp, ShieldAlert, BarChart3, RefreshCw, AlertCircle } from 'lucide-react';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';

const OBDAnalysisView = () => {
    const { dateRange, customDateRange, config } = useOBD();
    const [dimension, setDimension] = useState('day');
    const [chartData, setChartData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Chart Refs
    const operationalChartRef = useRef(null);
    const environmentalChartRef = useRef(null);
    const fleetHealthChartRef = useRef(null);

    const operationalChartInstance = useRef(null);
    const environmentalChartInstance = useRef(null);
    const fleetHealthChartInstance = useRef(null);

    useEffect(() => {
        fetchAnalysis();
    }, [dimension, dateRange, customDateRange?.startDate, customDateRange?.endDate, config?.analysisYear]);

    useEffect(() => {
        if (chartData.length > 0) {
            renderCharts();
        }
    }, [chartData]);

    useEffect(() => {
        const handleResize = () => {
            operationalChartInstance.current?.resize();
            environmentalChartInstance.current?.resize();
            fleetHealthChartInstance.current?.resize();
        };
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
            operationalChartInstance.current?.dispose();
            environmentalChartInstance.current?.dispose();
            fleetHealthChartInstance.current?.dispose();
        };
    }, []);

    const fetchAnalysis = async () => {
        if (loading) return;
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({ dimension, scope: 'fleet', range: dateRange });
            if (config?.analysisYear) {
                params.append('year', config.analysisYear);
            }
            if (dateRange === 'custom' && customDateRange.startDate) {
                params.append('startDate', customDateRange.startDate);
                params.append('endDate', customDateRange.endDate);
            }

            const res = await api.get(`/obd/analysis?${params.toString()}`);
            const data = res.data;

            if (Array.isArray(data)) {
                setChartData(data);
            } else {
                setChartData([]);
                if (data && data.error) setError(data.error);
            }
        } catch (error) {
            console.error('Fetch analysis failed:', error);
            setError(error.message || 'Error fetching analysis');
            setChartData([]);
        } finally {
            setLoading(false);
        }
    };

    const renderCharts = () => {
        const commonGrid = { top: 40, right: 20, bottom: 40, left: 50, containLabel: true };
        const commonXAxis = {
            type: 'category',
            data: chartData.map(d => d.time_key),
            axisLabel: { color: '#94a3b8', fontSize: 10 },
            axisLine: { lineStyle: { color: '#334155' } }
        };

        // 1. Operational Efficiency
        if (!operationalChartRef.current || operationalChartRef.current.clientWidth === 0) return;
        let opChart = echarts.getInstanceByDom(operationalChartRef.current);
        if (!opChart) {
            opChart = echarts.init(operationalChartRef.current);
            operationalChartInstance.current = opChart;
        }
        opChart.setOption({
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                backgroundColor: 'rgba(30, 41, 59, 0.95)',
                borderColor: '#06b6d4',
                borderWidth: 1,
                textStyle: { color: '#f8fafc', fontWeight: 'bold' },
                shadowBlur: 10,
                shadowColor: 'rgba(0,0,0,0.5)',
                valueFormatter: (value) => value !== undefined ? Number(value).toFixed(2) : '-'
            },
            legend: { data: ['平均车速', '油耗率'], top: 0, textStyle: { color: '#cbd5e1' } },
            grid: commonGrid,
            xAxis: commonXAxis,
            yAxis: [
                { type: 'value', name: 'km/h', nameTextStyle: { color: '#64748b' }, splitLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#94a3b8' } },
                { type: 'value', name: 'L/h', nameTextStyle: { color: '#64748b' }, splitLine: { show: false }, axisLabel: { color: '#94a3b8' } }
            ],
            series: [
                { name: '平均车速', type: 'line', smooth: true, data: chartData.map(d => d.avg_speed), itemStyle: { color: '#22d3ee' }, lineStyle: { width: 3 } },
                { name: '油耗率', type: 'bar', yAxisIndex: 1, data: chartData.map(d => d.avg_fuel_rate), itemStyle: { color: 'rgba(34, 211, 238, 0.3)' } }
            ]
        });

        // 2. Environmental Compliance
        if (!environmentalChartRef.current || environmentalChartRef.current.clientWidth === 0) return;
        let envChart = echarts.getInstanceByDom(environmentalChartRef.current);
        if (!envChart) {
            envChart = echarts.init(environmentalChartRef.current);
            environmentalChartInstance.current = envChart;
        }
        envChart.setOption({
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                backgroundColor: 'rgba(30, 41, 59, 0.95)',
                borderColor: '#f43f5e',
                borderWidth: 1,
                textStyle: { color: '#f8fafc', fontWeight: 'bold' },
                valueFormatter: (value) => value !== undefined ? Number(value).toFixed(2) : '-'
            },
            legend: { data: ['NOx输出', '超标点数'], top: 0, textStyle: { color: '#cbd5e1' } },
            grid: commonGrid,
            xAxis: commonXAxis,
            yAxis: [
                { type: 'value', name: 'ppm', splitLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#94a3b8' } },
                { type: 'value', name: 'Count', splitLine: { show: false }, axisLabel: { color: '#94a3b8' } }
            ],
            series: [
                { name: 'NOx输出', type: 'line', smooth: true, data: chartData.map(d => d.avg_nox_out), itemStyle: { color: '#f43f5e' }, lineStyle: { width: 3 }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(244, 63, 94, 0.3)' }, { offset: 1, color: 'transparent' }]) } },
                { name: '超标点数', type: 'bar', yAxisIndex: 1, data: chartData.map(d => d.nox_exceed_count), itemStyle: { color: '#fb7185' } }
            ]
        });

        // 3. Fleet Health
        if (!fleetHealthChartRef.current || fleetHealthChartRef.current.clientWidth === 0) return;
        let healthChart = echarts.getInstanceByDom(fleetHealthChartRef.current);
        if (!healthChart) {
            healthChart = echarts.init(fleetHealthChartRef.current);
            fleetHealthChartInstance.current = healthChart;
        }
        healthChart.setOption({
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                backgroundColor: 'rgba(30, 41, 59, 0.95)',
                borderColor: '#34d399',
                borderWidth: 1,
                textStyle: { color: '#f8fafc', fontWeight: 'bold' },
                valueFormatter: (value) => value !== undefined ? Number(value).toFixed(2) : '-'
            },
            legend: { data: ['转化效率', '活跃车辆'], top: 0, textStyle: { color: '#cbd5e1' } },
            grid: commonGrid,
            xAxis: commonXAxis,
            yAxis: [
                { type: 'value', name: '%', min: 0, max: 100, splitLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#94a3b8' } },
                { type: 'value', name: 'Vehicles', splitLine: { show: false }, axisLabel: { color: '#94a3b8' } }
            ],
            series: [
                { name: '转化效率', type: 'line', step: 'middle', data: chartData.map(d => d.avg_scr_efficiency), itemStyle: { color: '#34d399' }, lineStyle: { width: 3 } },
                { name: '活跃车辆', type: 'bar', yAxisIndex: 1, data: chartData.map(d => d.active_vehicles), itemStyle: { color: 'rgba(52, 211, 153, 0.3)' } }
            ]
        });
    };

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-slate-900/50 p-4 rounded-xl border border-white/10 flex flex-wrap gap-4 items-center justify-between shadow-xl">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-500/10 rounded-lg border border-indigo-500/20">
                        <Database size={20} className="text-indigo-400" />
                    </div>
                    <div>
                        <span className="font-bold text-base text-indigo-100">全量车辆运营趋势</span>
                        <div className="text-[10px] text-slate-500 font-mono font-normal">Vehicles Operational Efficiency Analytics</div>
                    </div>
                </div>

                <div className="flex bg-slate-800 p-1 rounded-xl border border-white/5">
                    {[
                        { id: 'day', label: '日规模' },
                        { id: 'week', label: '周规模' },
                        { id: 'month', label: '月规模' }
                    ].map(d => (
                        <button
                            key={d.id}
                            onClick={() => setDimension(d.id)}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${dimension === d.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/40' : 'text-slate-500 hover:text-white'
                                }`}
                        >
                            {d.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl text-sm flex items-center gap-3">
                    <AlertCircle size={18} />
                    <span className="font-bold">加载失败:</span> {error}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Chart 1: Operational Efficiency */}
                <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 group flex flex-col h-[300px] hover:border-indigo-500/30 transition-all shadow-2xl">
                    <div className="flex items-center gap-2 mb-4">
                        <TrendingUp size={16} className="text-sky-400" />
                        <h3 className="text-slate-300 text-xs font-bold uppercase tracking-widest">运营效率趋势 (Efficiency)</h3>
                    </div>
                    <div className="flex-1 relative">
                        <div ref={operationalChartRef} className="w-full h-full" />
                        {(!chartData || chartData.length === 0) && !loading && (
                            <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-sm italic">暂无运营数据</div>
                        )}
                        {loading && (
                            <div className="absolute inset-0 flex items-center justify-center">
                                <RefreshCw className="animate-spin text-sky-500/20" size={32} />
                            </div>
                        )}
                    </div>
                </div>

                {/* Chart 2: Environmental Compliance */}
                <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 group flex flex-col h-[300px] hover:border-rose-500/30 transition-all shadow-2xl">
                    <div className="flex items-center gap-2 mb-4">
                        <ShieldAlert size={16} className="text-rose-400" />
                        <h3 className="text-slate-300 text-xs font-bold uppercase tracking-widest">排放合规审计 (Compliance)</h3>
                    </div>
                    <div className="flex-1 relative">
                        <div ref={environmentalChartRef} className="w-full h-full" />
                        {(!chartData || chartData.length === 0) && !loading && (
                            <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-sm italic">暂无排放数据</div>
                        )}
                    </div>
                </div>

                {/* Chart 3: Fleet Health */}
                <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 group flex flex-col h-[300px] hover:border-emerald-500/30 transition-all shadow-2xl">
                    <div className="flex items-center gap-2 mb-4">
                        <BarChart3 size={16} className="text-emerald-400" />
                        <h3 className="text-slate-300 text-xs font-bold uppercase tracking-widest">总体健康评估 (Health)</h3>
                    </div>
                    <div className="flex-1 relative">
                        <div ref={fleetHealthChartRef} className="w-full h-full" />
                        {(!chartData || chartData.length === 0) && !loading && (
                            <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-sm italic">暂无健康数据</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OBDAnalysisView;
