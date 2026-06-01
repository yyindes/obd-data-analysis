import React, { useState, useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { Cpu, RefreshCw, Activity, Zap, Maximize2, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';
import { ExportButton } from '../components';
import FullscreenChartModal from '../components/FullscreenChartModal';

const EngineeringView = ({ refreshTrigger = 0 }) => {
    const { selectedVin, dateRange, customDateRange, config } = useOBD(); // Use Context
    const chartRef = useRef(null);
    const chartInstance = useRef(null);
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState(null); // { map, rde, cf, advice }
    const [mapMode, setMapMode] = useState('nox'); // 'nox' | 'count' | 'efficiency'
    const [maximized, setMaximized] = useState(false);

    useEffect(() => {
        fetchMapData();
    }, [selectedVin, dateRange, customDateRange, config?.analysisYear]);

    // Respond to external refresh trigger from parent
    useEffect(() => {
        if (refreshTrigger > 0) {
            fetchMapData();
        }
    }, [refreshTrigger]);

    useEffect(() => {
        const handleResize = () => chartInstance.current?.resize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const fetchMapData = async () => {
        if (!selectedVin) return;
        setLoading(true);
        try {
            const token = localStorage.getItem('obd_token');
            const params = new URLSearchParams({ vin: selectedVin });
            if (config?.analysisYear) {
                params.append('year', config.analysisYear);
            }
            if (dateRange === 'custom' && customDateRange.startDate) {
                params.append('startDate', customDateRange.startDate);
                params.append('endDate', customDateRange.endDate);
            }

            const res = await api.get(`/obd/engineering/map?${params.toString()}`);
            const result = res.data;

            if (result && Array.isArray(result.map)) {
                setData(result);
                initChart(result.map, mapMode);
            } else {
                console.warn('Engineering Map API returned invalid structure:', result);
                setData(null);
                initChart([], mapMode);
            }
        } catch (error) {
            console.error(error);
            toast.error('获取万有特性图数据失败');
        } finally {
            setLoading(false);
        }
    };

    // Re-render chart when mode changes
    useEffect(() => {
        if (data?.map) {
            initChart(data.map, mapMode);
        }
    }, [mapMode, data]);

    const initChart = (mapData, mode) => {
        if (!chartRef.current || !mapData) return;
        if (chartRef.current.clientWidth === 0) return;

        let chart = echarts.getInstanceByDom(chartRef.current);
        if (!chart) {
            chart = echarts.init(chartRef.current, 'dark');
            chartInstance.current = chart;
        }

        // Data mapping based on mode
        // [rpm, torque, value]
        const heatmapData = mapData.map(item => {
            let val = 0;
            if (mode === 'count') val = item.count;
            if (mode === 'nox') val = Math.round(item.avg_nox);
            if (mode === 'efficiency') val = Math.round(item.avg_efficiency);
            return [item.rpm_bucket.toString(), item.torque_bucket.toString(), val];
        });

        // Config based on mode
        const configMap = {
            count: {
                name: '工况点数',
                color: ['#1e293b', '#06b6d4', '#22d3ee', '#fbbf24', '#f8fafc'], // Blue-Cyan-Amber
                max: Math.max(0, ...mapData.map(d => d.count))
            },
            nox: {
                name: '平均NOx (ppm)',
                color: ['#1e293b', '#4ade80', '#fbbf24', '#f87171', '#ef4444'], // Green-Yellow-Red
                max: 1000 // Fixed scale for emissions
            },
            efficiency: {
                name: '转化效率 (%)',
                color: ['#ef4444', '#f87171', '#fbbf24', '#a3e635', '#22c55e'], // Red (Low) -> Green (High)
                max: 100
            }
        };
        const activeConfig = configMap[mode];

        // Ensure distinct buckets
        const rpmBuckets = mapData.length > 0 ? [...new Set(mapData.map(d => d.rpm_bucket))].sort((a, b) => a - b) : [0, 1000, 2000, 3000];
        const torqueBuckets = mapData.length > 0 ? [...new Set(mapData.map(d => d.torque_bucket))].sort((a, b) => a - b) : [0, 25, 50, 75, 100];

        const option = {
            backgroundColor: 'transparent',
            tooltip: {
                position: 'top',
                backgroundColor: 'rgba(30, 41, 59, 0.95)',
                borderColor: '#22d3ee',
                borderWidth: 1,
                textStyle: { color: '#f8fafc', fontWeight: 'bold' },
                valueFormatter: (value) => value !== undefined ? Number(value).toFixed(0) : '-'
            },
            grid: { top: 40, right: 60, bottom: 60, left: 80 },
            xAxis: {
                type: 'category',
                data: rpmBuckets.map(String),
                name: '转速 (RPM)',
                nameLocation: 'middle',
                nameGap: 30,
                splitLine: { show: false },
                axisLabel: { color: '#94a3b8' }
            },
            yAxis: {
                type: 'category',
                data: torqueBuckets.map(String),
                name: '扭矩 (%)',
                nameLocation: 'middle',
                nameGap: 50,
                splitLine: { show: false },
                axisLabel: { color: '#94a3b8' }
            },
            visualMap: {
                min: 0,
                max: activeConfig.max > 0 ? activeConfig.max : 100,
                calculable: true,
                orient: 'vertical',
                right: '2%',
                top: 'center',
                textStyle: { color: '#cbd5e1' },
                inRange: { color: activeConfig.color }
            },
            series: [{
                name: activeConfig.name,
                type: 'heatmap',
                data: heatmapData,
                emphasis: {
                    itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.5)' }
                }
            }]
        };

        chartInstance.current.setOption(option);
    };

    if (loading && !data) {
        return (
            <div className="h-full flex flex-col gap-4 animate-in fade-in duration-500">
                <div className="h-20 bg-slate-900 animate-pulse rounded-xl border border-white/5" />
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2 bg-slate-900 animate-pulse rounded-2xl border border-white/5" />
                    <div className="flex flex-col gap-4">
                        <div className="flex-1 bg-slate-900 animate-pulse rounded-2xl border border-white/5" />
                        <div className="h-32 bg-slate-900 animate-pulse rounded-2xl border border-white/5" />
                    </div>
                </div>
            </div>
        );
    }

    if (!data) return (
        <div className="h-full flex items-center justify-center border border-white/5 bg-slate-900/50 rounded-2xl">
            <div className="text-center">
                <Cpu size={48} className="text-slate-700 mx-auto mb-4" />
                <p className="text-slate-500 font-mono">ENGINEERING MODULE STANDBY</p>
                <p className="text-[10px] text-slate-600 mt-2">SELECT A VEHICLE TO INITIALIZE CHARACTERISTIC MAPS</p>
            </div>
        </div>
    );

    return (
        <div className="h-full flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-hidden">

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
                {/* Engine Map (Takes 2/3 space, scales to fill) */}
                <div className="lg:col-span-2 bg-slate-900 border border-white/10 rounded-2xl p-4 relative group flex flex-col min-h-0">
                    <div className="absolute top-0 left-0 w-full h-1 bg-blue-500 opacity-20" />
                    <div className="shrink-0 flex items-center justify-between mb-4">
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                            <Zap size={14} className="text-blue-400" /> 发动机万有特性图 (Multi-Dimensional Map)
                        </h3>
                        <div className="flex items-center gap-2">
                            {/* Map Mode Switcher */}
                            <div className="flex bg-slate-800 rounded-lg p-0.5 border border-white/5">
                                <button onClick={() => setMapMode('nox')} className={`px-3 py-1 text-[10px] rounded-md transition-all ${mapMode === 'nox' ? 'bg-rose-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}>NOx排放</button>
                                <button onClick={() => setMapMode('count')} className={`px-3 py-1 text-[10px] rounded-md transition-all ${mapMode === 'count' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}>工况频次</button>
                                <button onClick={() => setMapMode('efficiency')} className={`px-3 py-1 text-[10px] rounded-md transition-all ${mapMode === 'efficiency' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}>转化效率</button>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <ExportButton
                                    data={data?.map}
                                    filename="发动机特性图数据"
                                    columns={[{ key: 'speed_bin', label: '车速档' }, { key: 'load_bin', label: '负荷档' }, { key: 'count', label: '频次' }, { key: 'avg_nox', label: 'NOx(ppm)' }, { key: 'avg_efficiency', label: '效率(%)' }]}
                                />
                                <button onClick={() => setMaximized(true)} className="p-1.5 rounded-lg border border-transparent text-slate-500 hover:text-blue-400 hover:bg-blue-500/10 transition-all" title="最大化">
                                    <Maximize2 size={14} />
                                </button>
                            </div>
                        </div>
                    </div>
                    <div ref={chartRef} className="flex-1 w-full min-h-0" />
                </div>

                {/* RDE & Recommendations (Takes 1/3 space) */}
                <div className="flex flex-col gap-4 min-h-0">
                    <div className="bg-slate-900 border border-white/10 rounded-2xl p-5 flex-1 flex flex-col min-h-0 overflow-hidden">
                        <h3 className="shrink-0 text-[10px] font-bold text-slate-400 mb-6 flex items-center gap-2 uppercase tracking-widest">
                            <Activity size={14} className="text-orange-400" />
                            RDE 实际道路分析
                        </h3>
                        <div className="flex-1 overflow-y-auto space-y-5 pr-1 custom-scrollbar">
                            <RDEProgress label="市区路况 (Urban)" percent={data?.rde?.urban || 0} color="emerald" />
                            <RDEProgress label="郊区路况 (Rural)" percent={data?.rde?.rural || 0} color="blue" />
                            <RDEProgress label="高速路况 (Motorway)" percent={data?.rde?.motorway || 0} color="purple" />

                            <div className="pt-4 border-t border-white/5 mt-4">
                                <div className="flex justify-between items-center bg-rose-500/5 p-3 rounded-xl border border-rose-500/10">
                                    <span className="text-slate-400 text-[10px] font-bold">符合性因子 (CF)</span>
                                    <div className="flex flex-col items-end">
                                        <span className={`text-lg font-black font-mono leading-none ${data?.cf > 1.5 ? 'text-rose-400' : 'text-emerald-400'}`}>
                                            {data?.cf || '-'}
                                        </span>
                                        <span className="text-[8px] text-slate-500 font-mono mt-1 uppercase">Limit: 1.5 (Dynamic)</span>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-white/5 mt-4">
                                <h4 className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                    <Activity size={10} /> 分工况排放强度 (NOx Intensity)
                                </h4>
                                <div className="grid grid-cols-3 gap-2">
                                    <IntensityCard label="市区 (Urban)" value={data?.rdeEmission?.urban} />
                                    <IntensityCard label="郊区 (Rural)" value={data?.rdeEmission?.rural} />
                                    <IntensityCard label="高速 (Motorway)" value={data?.rdeEmission?.motorway} />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="shrink-0 bg-slate-900 border border-white/10 rounded-2xl p-5">
                        <h3 className="text-[10px] font-bold text-slate-400 mb-3 flex items-center gap-2 uppercase tracking-widest">
                            <Zap size={14} className="text-yellow-400" />
                            工程专家评定
                        </h3>
                        <div className="p-3 rounded-xl bg-slate-800/20 border border-white/5">
                            {data?.advice && data.advice.length > 0 ? (
                                <ul className="space-y-2">
                                    {data.advice.map((text, i) => (
                                        <li key={i} className="text-[11px] text-slate-300 leading-relaxed flex gap-2">
                                            <span className="text-yellow-500/50">•</span>
                                            {text}
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-[11px] text-slate-500 italic">暂无评定建议</p>
                            )}
                            <div className="mt-3 flex items-center gap-2">
                                <div className="h-px bg-white/10 flex-1" />
                                <span className="text-[8px] text-slate-600 font-mono">SYSTEM ADVISOR V4.0</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Fullscreen Modal */}
            <FullscreenChartModal
                isOpen={maximized}
                onClose={() => setMaximized(false)}
                title="发动机万有特性图"
                icon={<Zap className="text-blue-400" size={20} />}
                chartInstance={chartInstance.current}
            />
        </div>
    );
};

// Helper Component for RDE Progress
const RDEProgress = ({ label, percent, color }) => {
    const colors = {
        emerald: 'bg-emerald-500 text-emerald-400',
        blue: 'bg-blue-500 text-blue-400',
        purple: 'bg-purple-500 text-purple-400'
    };
    return (
        <div className="space-y-2">
            <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider">
                <span className="text-slate-500">{label}</span>
                <span className={colors[color].split(' ')[1]}>{percent}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-1000 ${colors[color].split(' ')[0]}`} style={{ width: `${percent}%` }} />
            </div>
        </div>
    );
};

const IntensityCard = ({ label, value }) => {
    const val = value || 0;
    let color = 'text-emerald-400';
    let bg = 'bg-emerald-500/10 border-emerald-500/20';

    // Thresholds: >400 bad, >250 waring
    if (val > 400) { color = 'text-rose-400'; bg = 'bg-rose-500/10 border-rose-500/20'; }
    else if (val > 250) { color = 'text-amber-400'; bg = 'bg-amber-500/10 border-amber-500/20'; }

    return (
        <div className={`p-2 rounded-lg border flex flex-col items-center justify-center ${bg} transition-all`}>
            <span className="text-[8px] text-slate-400 font-bold uppercase mb-1">{label}</span>
            <span className={`text-sm font-black font-mono leading-none ${color}`}>{val}</span>
            <span className="text-[7px] text-slate-600 mt-0.5">ppm</span>
        </div>
    );
};

export default EngineeringView;
