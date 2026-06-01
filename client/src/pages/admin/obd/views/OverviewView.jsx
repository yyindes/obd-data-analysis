import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { RefreshCw, Gauge, Wind, Zap, Activity, AlertCircle, Settings, Droplets, MapPin, Maximize2, X, Download } from 'lucide-react';
import api from '../../../../services/api';
import { useOBD } from '../context/OBDContext';
import { useOBDData } from '../hooks/useOBDData';
import { ExportButton } from '../components';

const OverviewView = () => {
    const { vehicles, selectedVin, setSelectedVin, dateRange, setDateRange, customDateRange, showBenchmark } = useOBD();
    const { data, loading, stats, refresh } = useOBDData(selectedVin, dateRange, customDateRange);
    const [card4Mode, setCard4Mode] = React.useState('urea'); // 'urea' | 'thermal' | 'summary'
    const [maximizedChart, setMaximizedChart] = React.useState(null); // 'speed' | 'nox' | 'torque' | 'card4' | null

    // AI Diagnosis State
    const [showDiagnosis, setShowDiagnosis] = React.useState(false);
    const [aiLoading, setAiLoading] = React.useState(false);
    const [aiReport, setAiReport] = React.useState(null);

    const speedChartRef = useRef(null);
    const noxChartRef = useRef(null);
    const torqueChartRef = useRef(null);
    const thermalChartRef = useRef(null);
    const ureaChartRef = useRef(null);

    const speedChartInstance = useRef(null);
    const noxChartInstance = useRef(null);
    const torqueChartInstance = useRef(null);
    const thermalChartInstance = useRef(null);
    const ureaChartInstance = useRef(null);



    // Cleanup
    useEffect(() => {
        return () => {
            speedChartInstance.current?.dispose();
            noxChartInstance.current?.dispose();
            torqueChartInstance.current?.dispose();
            thermalChartInstance.current?.dispose();
        };
    }, []);

    // ESC key to close fullscreen modal
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && maximizedChart) {
                setMaximizedChart(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [maximizedChart]);

    // Resize Handler
    useEffect(() => {
        const handleResize = () => {
            speedChartInstance.current?.resize();
            noxChartInstance.current?.resize();
            torqueChartInstance.current?.resize();
            thermalChartInstance.current?.resize();
            ureaChartInstance.current?.resize();
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
        // Dedicated Effect for Charts 1-3 (Speed, NOx, Torque)
    }, []); // Empty dependency array for resize handler

    // AI Diagnosis Handler
    const handleDiagnose = async () => {
        if (!selectedVin) return;
        setShowDiagnosis(true);
        if (aiReport && !aiLoading) return; // Use cached report if available? No, refresh it.

        setAiLoading(true);
        setAiReport(null);
        try {
            const res = await api.post('/obd/diagnose', { vin: selectedVin });
            if (res.data.success) {
                setAiReport(res.data.report);
            } else {
                setAiReport({ error: 'Diagnosis failed' });
            }
        } catch (e) {
            console.error(e);
            setAiReport({ error: '无法连接智能诊断服务' });
        } finally {
            setAiLoading(false);
        }
    };

    // Unified Chart Update Logic
    useEffect(() => {
        if (!data || data.length === 0 || loading) return;

        // Common configurations
        const commonTooltip = {
            trigger: 'axis', backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#22d3ee', borderWidth: 1, textStyle: { color: '#f8fafc', fontWeight: 'bold' },
            axisPointer: { lineStyle: { color: '#22d3ee', type: 'dashed' } }, shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.5)', valueFormatter: (value) => value !== undefined ? Number(value).toFixed(2) : '-'
        };
        const commonGrid = { left: '3%', right: '8%', bottom: '3%', top: '25%', containLabel: true, borderColor: '#334155' };
        const commonAnimation = { animationDuration: 1500, animationEasing: 'cubicOut' };

        const isLongTerm = ['7d', '30d', 'all'].includes(dateRange);
        const times = data.map(item => {
            const date = new Date(item.time);
            return isLongTerm ? `${(date.getMonth() + 0.1).toString().split('.')[0].padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}` : `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
        });
        // Fixing month formatting (getMonth is 0-indexed)
        const formattedTimes = data.map(item => {
            const date = new Date(item.time);
            const m = (date.getMonth() + 1).toString().padStart(2, '0');
            const d = date.getDate().toString().padStart(2, '0');
            const h = date.getHours().toString().padStart(2, '0');
            const min = date.getMinutes().toString().padStart(2, '0');
            return isLongTerm ? `${m}-${d}` : `${h}:${min}`;
        });

        const commonXAxis = { type: 'category', data: formattedTimes, axisLine: { lineStyle: { color: '#475569' } }, axisLabel: { color: '#cbd5e1', fontSize: 10 }, name: '时间' };
        const commonYAxis = (name) => ({ type: 'value', name: name, nameTextStyle: { color: '#cbd5e1', padding: [0, 0, 0, 10] }, splitLine: { lineStyle: { color: 'rgba(51, 65, 85, 0.5)' } }, axisLabel: { color: '#cbd5e1', fontSize: 10 } });

        // Helper to init and set option with a small delay for DOM stability
        const updateChart = (ref, instanceRef, option) => {
            if (!ref.current) return;
            if (!instanceRef.current || instanceRef.current.isDisposed()) {
                instanceRef.current = echarts.init(ref.current);
            }
            // Use setTimeout to ensure container width is calculated and animation starts from scratch
            setTimeout(() => {
                if (instanceRef.current && !instanceRef.current.isDisposed()) {
                    instanceRef.current.setOption({ ...option, ...commonAnimation }, { notMerge: true });
                }
            }, 50);
        };

        // 1. Speed Chart
        updateChart(speedChartRef, speedChartInstance, {
            backgroundColor: 'transparent', tooltip: commonTooltip, legend: { data: ['车速(km/h)', '转速(rpm)'], top: 0, right: 10, textStyle: { color: '#cbd5e1' } }, grid: commonGrid, xAxis: commonXAxis, yAxis: [commonYAxis('车速 (km/h)'), commonYAxis('转速 (rpm)')],
            series: [
                { name: '车速(km/h)', type: 'line', data: data.map(i => i.avg_speed), smooth: true, itemStyle: { color: '#22d3ee' }, lineStyle: { width: 3, shadowColor: 'rgba(34,211,238,0.5)', shadowBlur: 15 }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(34,211,238,0.2)' }, { offset: 1, color: 'transparent' }]) } },
                { name: '转速(rpm)', type: 'line', yAxisIndex: 1, data: data.map(i => i.avg_rpm), smooth: true, itemStyle: { color: '#a78bfa' }, lineStyle: { width: 2 } }
            ]
        });

        // 2. NOx Chart
        updateChart(noxChartRef, noxChartInstance, {
            backgroundColor: 'transparent', tooltip: commonTooltip, legend: { data: ['NOX排放', '行业均值(Benchmark)'], top: 0, right: 10, textStyle: { color: '#cbd5e1' } }, grid: commonGrid, xAxis: commonXAxis, yAxis: commonYAxis('排放浓度 (ppm)'),
            series: [
                { name: 'NOX排放', type: 'line', data: data.map(i => i.avg_nox_out), smooth: true, itemStyle: { color: '#fb7185' }, lineStyle: { width: 3, shadowColor: 'rgba(251,113,133,0.5)', shadowBlur: 15 }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(251,113,133,0.2)' }, { offset: 1, color: 'transparent' }]) }, markLine: showBenchmark ? { silent: true, lineStyle: { color: 'rgba(255,255,255,0.4)', type: 'dashed' }, data: [{ yAxis: 900, label: { formatter: '限值 (900ppm)', position: 'end', color: '#94a3b8' } }] } : null },
                { name: '行业均值(Benchmark)', type: 'line', data: [], itemStyle: { color: 'rgba(255,255,255,0.4)' }, lineStyle: { type: 'dashed' } }
            ]
        });

        // 3. Torque Chart
        updateChart(torqueChartRef, torqueChartInstance, {
            backgroundColor: 'transparent', tooltip: commonTooltip, legend: { data: ['扭矩(%)', '转化效率(%)', '行业标准'], top: 0, right: 10, textStyle: { color: '#cbd5e1' } }, grid: commonGrid, xAxis: commonXAxis, yAxis: commonYAxis('百分比 (%)'),
            series: [
                { name: '扭矩(%)', type: 'line', data: data.map(i => i.avg_torque), smooth: true, itemStyle: { color: '#fb923c' }, lineStyle: { width: 2 } },
                { name: '转化效率(%)', type: 'line', data: data.map(i => i.scr_efficiency), smooth: true, itemStyle: { color: '#4ade80' }, lineStyle: { width: 3 }, markLine: showBenchmark ? { silent: true, lineStyle: { color: '#22d3ee', type: 'dotted' }, data: [{ yAxis: stats.fleetEfficiency || 90, label: { formatter: '行业标准', position: 'end', color: '#22d3ee' } }] } : null },
                { name: '行业标准', type: 'line', data: [], itemStyle: { color: '#22d3ee' }, lineStyle: { type: 'dotted' } }
            ]
        });

        // 4. Combined Chart (Urea / Thermal)
        if (card4Mode === 'urea') {
            updateChart(ureaChartRef, ureaChartInstance, {
                backgroundColor: 'transparent', tooltip: { ...commonTooltip, trigger: 'axis' }, legend: { data: ['尿素液位(%)', '区间里程(km)'], top: 0, right: 10, textStyle: { color: '#cbd5e1' } }, grid: { ...commonGrid, left: '6%' },
                xAxis: { type: 'category', name: '里程', data: data.map(i => i.current_mileage), axisLine: { lineStyle: { color: '#475569' } }, axisLabel: { color: '#cbd5e1', fontSize: 10 } },
                yAxis: [{ ...commonYAxis('%'), name: '尿素液位 (%)', scale: true, minInterval: 0.1 }, { ...commonYAxis('km'), name: '区间里程 (km)', splitLine: { show: false } }],
                series: [
                    { name: '尿素液位(%)', type: 'line', data: data.map(i => i.avg_urea_level), smooth: true, showSymbol: false, itemStyle: { color: '#38bdf8' }, lineStyle: { width: 3 }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(56, 189, 248, 0.3)' }, { offset: 1, color: 'rgba(56, 189, 248, 0)' }]) } },
                    { name: '区间里程(km)', type: 'bar', yAxisIndex: 1, data: data.map(i => i.total_distance), itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(148, 163, 184, 0.8)' }, { offset: 1, color: 'rgba(148, 163, 184, 0.1)' }]), borderRadius: [4, 4, 0, 0] }, barMaxWidth: 20 }
                ]
            });
        } else if (card4Mode === 'thermal') {
            updateChart(thermalChartRef, thermalChartInstance, {
                backgroundColor: 'transparent', tooltip: { ...commonTooltip, trigger: 'axis' }, legend: { data: ['发动机水温', 'SCR入口温'], top: 0, right: 10, textStyle: { color: '#cbd5e1' } }, grid: commonGrid,
                xAxis: { type: 'category', name: '时间', data: formattedTimes, axisLine: { lineStyle: { color: '#475569' } }, axisLabel: { color: '#cbd5e1', fontSize: 10 } },
                yAxis: commonYAxis('温度 (°C)'),
                series: [
                    { name: '发动机水温', type: 'line', data: data.map(i => i.avg_coolant), smooth: true, itemStyle: { color: '#f97316' }, lineStyle: { width: 3 }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(249, 115, 22, 0.3)' }, { offset: 1, color: 'rgba(249, 115, 22, 0)' }]) } },
                    { name: 'SCR入口温', type: 'line', data: data.map(i => i.avg_scr_in), smooth: true, itemStyle: { color: '#ef4444' }, lineStyle: { width: 3, type: 'dashed' } }
                ]
            });
        }

        // Cleanup and switching logic (dispose unused charts to free memory and avoid duplicate refs)
        if (card4Mode !== 'urea') { ureaChartInstance.current?.dispose(); ureaChartInstance.current = null; }
        if (card4Mode !== 'thermal') { thermalChartInstance.current?.dispose(); thermalChartInstance.current = null; }

    }, [data, stats, showBenchmark, dateRange, card4Mode, loading]);

    if (loading && !data?.length) {
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {[1, 2, 3, 4, 5].map(i => <StatSkeleton key={i} />)}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[1, 2, 3, 4].map(i => <ChartSkeleton key={i} />)}
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">


            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <StatCard icon={Gauge} label="平均车速" value={Number(stats.avgSpeed || 0).toFixed(2)} unit="km/h" color="cyan" />
                <StatCard icon={MapPin} label="行驶里程" value={Number(stats.totalDistance || 0).toFixed(1)} unit="km" color="indigo" />
                <StatCard icon={Wind} label="平均排放 (NOx)" value={Number(stats.avgNox || 0).toFixed(2)} unit="ppm" color="rose" />
                <StatCard icon={Zap} label="平均负荷" value={Number(stats.avgTorque || 0).toFixed(0)} unit="Nm" color="amber" />
                <StatCard icon={Activity} label="转化效率" value={Number(stats.avgEfficiency || 0).toFixed(2)} unit="%" color="emerald" trend={stats.avgEfficiency > stats.fleetEfficiency} />
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-white/10 bg-slate-900/50 backdrop-blur-sm p-5 rounded-xl relative overflow-hidden shadow-2xl group">
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="text-sm font-bold flex items-center gap-2 text-cyan-100 uppercase tracking-widest">
                            <Gauge className="text-cyan-400" size={16} /> 动力系统趋势
                        </h3>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <ExportButton
                                data={data}
                                filename="动力系统数据"
                                columns={[{ key: 'time', label: '时间' }, { key: 'avg_speed', label: '车速(km/h)' }, { key: 'avg_rpm', label: '转速(rpm)' }]}
                            />
                            <button onClick={() => setMaximizedChart('speed')} className="p-1.5 rounded-lg border border-transparent text-slate-500 hover:text-cyan-400 hover:bg-cyan-500/10 transition-all" title="最大化">
                                <Maximize2 size={14} />
                            </button>
                        </div>
                    </div>
                    <div ref={speedChartRef} style={{ height: '310px' }} />
                </div>
                <div className="border border-white/10 bg-slate-900/50 backdrop-blur-sm p-5 rounded-xl relative overflow-hidden shadow-2xl group">
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="text-sm font-bold flex items-center gap-2 text-rose-100 uppercase tracking-widest">
                            <Wind className="text-rose-400" size={16} /> 排放监测与对标
                        </h3>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <ExportButton
                                data={data}
                                filename="排放监测数据"
                                columns={[{ key: 'time', label: '时间' }, { key: 'avg_nox', label: 'NOx(ppm)' }, { key: 'avg_scr_efficiency', label: '转化效率(%)' }]}
                            />
                            <button onClick={() => setMaximizedChart('nox')} className="p-1.5 rounded-lg border border-transparent text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all" title="最大化">
                                <Maximize2 size={14} />
                            </button>
                        </div>
                    </div>
                    <div ref={noxChartRef} style={{ height: '310px' }} />
                </div>
                <div className="border border-white/10 bg-slate-900/50 backdrop-blur-sm p-5 rounded-xl relative overflow-hidden shadow-2xl group">
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="text-sm font-bold flex items-center gap-2 text-emerald-100 uppercase tracking-widest">
                            <Activity className="text-emerald-400" size={16} /> 后处理还原效率
                        </h3>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <ExportButton
                                data={data}
                                filename="后处理效率数据"
                                columns={[{ key: 'time', label: '时间' }, { key: 'avg_scr_efficiency', label: 'SCR效率(%)' }, { key: 'avg_load', label: '负荷(%)' }]}
                            />
                            <button onClick={() => setMaximizedChart('torque')} className="p-1.5 rounded-lg border border-transparent text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all" title="最大化">
                                <Maximize2 size={14} />
                            </button>
                        </div>
                    </div>
                    <div ref={torqueChartRef} style={{ height: '310px' }} />
                </div>


                {/* 4th Card: Configurable (Urea / Thermal / Summary) */}
                <div className="border border-white/10 bg-slate-900/50 backdrop-blur-sm p-5 rounded-xl relative overflow-hidden shadow-2xl flex flex-col group">
                    <div className="flex justify-between items-start mb-2 relative z-10">
                        <h3 className="text-sm font-bold flex items-center gap-2 text-slate-100 uppercase tracking-widest transition-all">
                            {card4Mode === 'urea' && <><Droplets className="text-sky-400" size={16} /> 尿素与里程分析</>}
                            {card4Mode === 'thermal' && <><AlertCircle className="text-orange-400" size={16} /> 热管理健康度</>}
                            {card4Mode === 'summary' && <><Activity className="text-blue-400" size={16} /> 热管理概况</>}
                        </h3>

                        {/* Configuration Menu */}
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <ExportButton
                                data={data}
                                filename={card4Mode === 'urea' ? '尿素液位数据' : '热管理数据'}
                                columns={card4Mode === 'urea'
                                    ? [{ key: 'current_mileage', label: '里程(km)' }, { key: 'avg_urea_level', label: '尿素液位(%)' }, { key: 'total_distance', label: '区间里程(km)' }]
                                    : [{ key: 'time', label: '时间' }, { key: 'avg_coolant', label: '水温(°C)' }, { key: 'avg_scr_in', label: 'SCR入口温(°C)' }]
                                }
                            />
                            <button onClick={() => setMaximizedChart('card4')} className="p-1.5 rounded-lg border border-transparent text-slate-500 hover:text-sky-400 hover:bg-sky-500/10 transition-all" title="最大化">
                                <Maximize2 size={14} />
                            </button>
                            <button
                                onClick={() => setCard4Mode('urea')}
                                className={`p-1.5 rounded-lg border transition-all ${card4Mode === 'urea' ? 'bg-sky-500/20 border-sky-500/50 text-sky-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
                                title="尿素与里程分析"
                            >
                                <Droplets size={14} />
                            </button>
                            <button
                                onClick={() => setCard4Mode('thermal')}
                                className={`p-1.5 rounded-lg border transition-all ${card4Mode === 'thermal' ? 'bg-orange-500/20 border-orange-500/50 text-orange-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
                                title="热管理健康度"
                            >
                                <AlertCircle size={14} />
                            </button>
                            <button
                                onClick={() => setCard4Mode('summary')}
                                className={`p-1.5 rounded-lg border transition-all ${card4Mode === 'summary' ? 'bg-blue-600 border-blue-500 text-white shadow-lg' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
                                title="热管理概况"
                            >
                                <div className="w-3 h-3 bg-current rounded-sm" />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 relative min-h-0">
                        {card4Mode === 'urea' && <div ref={ureaChartRef} className="w-full h-[310px]" />}
                        {card4Mode === 'thermal' && <div ref={thermalChartRef} className="w-full h-[310px]" />}

                        {card4Mode === 'summary' && (
                            <div className="w-full h-[310px] bg-gradient-to-br from-orange-600 via-amber-600 to-red-700 rounded-xl p-6 flex flex-col justify-between text-white shadow-inner relative overflow-hidden text-sm">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
                                <div className="absolute bottom-0 left-0 w-24 h-24 bg-yellow-400/20 rounded-full blur-2xl -ml-8 -mb-8 pointer-events-none" />

                                <div>
                                    <div className="text-orange-200 text-xs font-bold uppercase tracking-widest mb-1">平均发动机水温</div>
                                    <div className="text-4xl font-black font-mono">{Number(stats.avgCoolant || 0).toFixed(1)}<span className="text-lg opacity-60 ml-1">°C</span></div>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <div className="text-orange-200 text-xs font-bold uppercase tracking-widest mb-1">平均 SCR 入口温</div>
                                        <div className="text-2xl font-black font-mono opacity-90">{Number(stats.avgScrIn || 0).toFixed(1)}<span className="text-sm opacity-60 ml-1">°C</span></div>
                                    </div>
                                    <div className="pt-4 border-t border-white/20">
                                        <div className="flex justify-between items-center text-xs font-medium text-orange-100/80">
                                            <span>热管理状态</span>
                                            <span className="bg-white/20 px-2 py-0.5 rounded text-white font-bold">NORMAL</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>


            {/* Fullscreen Modal */}
            {maximizedChart && (
                <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={() => setMaximizedChart(null)}>
                    <div className="relative w-full h-full bg-slate-900 rounded-xl border border-white/10 p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setMaximizedChart(null)} className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all" title="关闭">
                            <X size={20} />
                        </button>
                        <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-3">
                            {maximizedChart === 'speed' && <><Gauge className="text-cyan-400" size={20} /> 动力系统趋势</>}
                            {maximizedChart === 'nox' && <><Wind className="text-rose-400" size={20} /> 排放监测与对标</>}
                            {maximizedChart === 'torque' && <><Activity className="text-emerald-400" size={20} /> 后处理还原效率</>}
                            {maximizedChart === 'card4' && (
                                card4Mode === 'urea' ? <><Droplets className="text-sky-400" size={20} /> 尿素与里程分析</> :
                                    card4Mode === 'thermal' ? <><AlertCircle className="text-orange-400" size={20} /> 热管理健康度</> :
                                        <><Activity className="text-blue-400" size={20} /> 热管理概况</>
                            )}
                        </h2>
                        <div className="h-[calc(100%-60px)]">
                            {maximizedChart === 'speed' && <FullscreenChart chartInstance={speedChartInstance.current} />}
                            {maximizedChart === 'nox' && <FullscreenChart chartInstance={noxChartInstance.current} />}
                            {maximizedChart === 'torque' && <FullscreenChart chartInstance={torqueChartInstance.current} />}
                            {maximizedChart === 'card4' && card4Mode === 'urea' && <FullscreenChart chartInstance={ureaChartInstance.current} />}
                            {maximizedChart === 'card4' && card4Mode === 'thermal' && <FullscreenChart chartInstance={thermalChartInstance.current} />}
                            {maximizedChart === 'card4' && card4Mode === 'summary' && (
                                <div className="w-full h-full bg-gradient-to-br from-orange-600 via-amber-600 to-red-700 rounded-xl p-12 flex flex-col justify-between text-white shadow-inner relative overflow-hidden">
                                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
                                    <div className="absolute bottom-0 left-0 w-48 h-48 bg-yellow-400/20 rounded-full blur-2xl -ml-16 -mb-16 pointer-events-none" />
                                    <div>
                                        <div className="text-orange-200 text-sm font-bold uppercase tracking-widest mb-2">平均发动机水温</div>
                                        <div className="text-7xl font-black font-mono">{Number(stats.avgCoolant || 0).toFixed(1)}<span className="text-2xl opacity-60 ml-2">°C</span></div>
                                    </div>
                                    <div className="space-y-6">
                                        <div>
                                            <div className="text-orange-200 text-sm font-bold uppercase tracking-widest mb-2">平均 SCR 入口温</div>
                                            <div className="text-5xl font-black font-mono opacity-90">{Number(stats.avgScrIn || 0).toFixed(1)}<span className="text-xl opacity-60 ml-2">°C</span></div>
                                        </div>
                                        <div className="pt-6 border-t border-white/20">
                                            <div className="flex justify-between items-center text-sm font-medium text-orange-100/80">
                                                <span>热管理状态</span>
                                                <span className="bg-white/20 px-4 py-1 rounded text-white font-bold text-lg">NORMAL</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {/* AI Diagnosis Modal */}
            {showDiagnosis && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-slate-900 border border-indigo-500/30 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl relative">
                        <button
                            onClick={() => setShowDiagnosis(false)}
                            className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors"
                        >
                            <X size={20} />
                        </button>

                        <div className="p-8">
                            <div className="flex items-center gap-4 mb-8">
                                <div className="p-3 bg-indigo-500/20 rounded-xl border border-indigo-500/30">
                                    <Bot size={32} className="text-indigo-400" />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold text-white">车辆健康诊断报告</h2>
                                    <p className="text-slate-400 font-mono text-sm mt-1">Diagnosis ID: {new Date().getTime().toString(36).toUpperCase()}</p>
                                </div>
                            </div>

                            {aiLoading ? (
                                <div className="flex flex-col items-center justify-center py-20 space-y-6">
                                    <div className="relative w-24 h-24">
                                        <div className="absolute inset-0 border-4 border-indigo-500/30 rounded-full"></div>
                                        <div className="absolute inset-0 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                                        <Brain className="absolute inset-0 m-auto text-indigo-400 animate-pulse" size={32} />
                                    </div>
                                    <div className="text-center">
                                        <h3 className="text-lg font-bold text-white mb-2">正在进行深度分析...</h3>
                                        <p className="text-slate-400">正在分析排放数据、驾驶行为与系统状态</p>
                                    </div>
                                </div>
                            ) : aiReport ? (
                                <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
                                    {/* Score Header */}
                                    <div className="flex items-center justify-between bg-white/5 p-6 rounded-2xl border border-white/10">
                                        <div>
                                            <div className="text-slate-400 text-sm mb-1">健康评分</div>
                                            <div className="text-5xl font-black text-white">{aiReport.score || 0}<span className="text-lg text-slate-500 font-normal ml-2">/ 100</span></div>
                                        </div>
                                        <div className="text-right">
                                            <div className={`text-2xl font-bold mb-1 ${aiReport.score >= 80 ? 'text-emerald-400' : aiReport.score >= 60 ? 'text-amber-400' : 'text-rose-400'}`}>
                                                {aiReport.status || '评估中'}
                                            </div>
                                            <div className="text-slate-400 text-sm max-w-md">{aiReport.summary}</div>
                                        </div>
                                    </div>

                                    {/* Analysis Grid */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="bg-slate-800/50 p-6 rounded-xl border border-white/5">
                                            <h3 className="text-indigo-300 font-bold mb-4 flex items-center gap-2">
                                                <Activity size={18} /> 深度分析诊断
                                            </h3>
                                            <ul className="space-y-3">
                                                {aiReport.analysis?.map((item, idx) => (
                                                    <li key={idx} className="flex gap-3 text-slate-300 text-sm leading-relaxed">
                                                        <span className="text-indigo-500 mt-1">•</span>
                                                        {item}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        <div className="bg-slate-800/50 p-6 rounded-xl border border-white/5">
                                            <h3 className="text-emerald-300 font-bold mb-4 flex items-center gap-2">
                                                <Settings size={18} /> 维修与驾驶建议
                                            </h3>
                                            <ul className="space-y-3">
                                                {aiReport.suggestions?.map((item, idx) => (
                                                    <li key={idx} className="flex gap-3 text-slate-300 text-sm leading-relaxed">
                                                        <span className="text-emerald-500 mt-1">✓</span>
                                                        {item}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>

                                    <div className="flex justify-end pt-4 border-t border-white/10">
                                        <button className="text-slate-400 hover:text-white text-sm flex items-center gap-2 transition-colors">
                                            <Download size={16} /> 导出完整报告 (PDF)
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center text-rose-400 py-10">
                                    <AlertCircle size={48} className="mx-auto mb-4" />
                                    <p>无法生成报告，请稍后重试</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};

// --- Sub-components ---



const StatSkeleton = () => (
    <div className="p-6 rounded-2xl border border-white/5 bg-slate-900/50 animate-pulse h-32">
        <div className="flex justify-between items-center mb-4">
            <div className="w-16 h-2 bg-slate-800 rounded" />
            <div className="w-8 h-8 bg-slate-800 rounded-lg" />
        </div>
        <div className="w-24 h-8 bg-slate-800 rounded mb-2" />
        <div className="w-8 h-2 bg-slate-800 rounded" />
    </div>
);

const ChartSkeleton = () => (
    <div className="p-6 rounded-2xl border border-white/5 bg-slate-900/50 animate-pulse h-[400px]">
        <div className="w-32 h-4 bg-slate-800 rounded mb-8" />
        <div className="flex items-end justify-between h-[250px] gap-2">
            {[...Array(12)].map((_, i) => (
                <div key={i} className="flex-1 bg-slate-800 rounded-t" style={{ height: `${Math.random() * 100}%` }} />
            ))}
        </div>
    </div>
);

export default OverviewView;

const StatCard = ({ icon: Icon, label, value, unit, color, trend }) => {
    const colors = {
        cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
        rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
        amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        indigo: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    };
    return (
        <div className={`p-6 rounded-2xl border ${colors[color]} backdrop-blur-sm transition-all hover:scale-[1.02] group relative overflow-hidden`}>
            <div className="flex items-center justify-between mb-3">
                <span className="text-slate-400 text-xs font-bold uppercase tracking-widest">{label}</span>
                <div className="p-2 bg-white/5 rounded-xl group-hover:bg-white/10 transition-colors">
                    <Icon size={20} className="opacity-80" />
                </div>
            </div>
            <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black font-mono">{value}</span>
                <span className="text-[10px] font-mono opacity-50 uppercase tracking-tighter">{unit}</span>
            </div>
            {trend !== undefined && (
                <div className={`absolute top-2 right-2 text-[8px] font-bold px-1.5 py-0.5 rounded ${trend ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {trend ? 'HIGH' : 'LOW'}
                </div>
            )}
        </div>
    );
};

// Fullscreen Chart Helper - clones chart option to a fullscreen container with zoom support
const FullscreenChart = ({ chartInstance }) => {
    const containerRef = React.useRef(null);
    const fullscreenChartRef = React.useRef(null);

    React.useEffect(() => {
        if (!chartInstance || !containerRef.current) return;

        // Get the option from the original chart
        const option = chartInstance.getOption();

        // Add dataZoom for mouse wheel zoom and slider
        option.dataZoom = [
            {
                type: 'inside',  // Mouse wheel zoom
                xAxisIndex: 0,
                filterMode: 'none',
                zoomOnMouseWheel: true,
                moveOnMouseMove: true,
                moveOnMouseWheel: false,
            },
            {
                type: 'slider',  // Bottom slider
                xAxisIndex: 0,
                height: 20,
                bottom: 10,
                borderColor: 'transparent',
                backgroundColor: 'rgba(71, 85, 105, 0.3)',
                fillerColor: 'rgba(56, 189, 248, 0.2)',
                handleStyle: { color: '#38bdf8', borderColor: '#38bdf8' },
                textStyle: { color: '#94a3b8', fontSize: 10 },
                dataBackground: {
                    lineStyle: { color: '#475569' },
                    areaStyle: { color: 'rgba(71, 85, 105, 0.3)' }
                },
                selectedDataBackground: {
                    lineStyle: { color: '#38bdf8' },
                    areaStyle: { color: 'rgba(56, 189, 248, 0.1)' }
                }
            }
        ];
        // Adjust grid to make room for slider
        if (option.grid && option.grid[0]) {
            option.grid[0].bottom = '15%';
        }
        // Make X-axis show all labels when zoomed (auto interval based on visible range)
        if (option.xAxis && option.xAxis[0]) {
            option.xAxis[0].axisLabel = {
                ...option.xAxis[0].axisLabel,
                interval: 0,          // Show all labels
                rotate: 30,           // Rotate to prevent overlap
                hideOverlap: true,    // Auto-hide overlapping labels
            };
        }

        // Initialize fullscreen chart
        fullscreenChartRef.current = echarts.init(containerRef.current);
        fullscreenChartRef.current.setOption(option);

        // Handle resize
        const handleResize = () => fullscreenChartRef.current?.resize();
        window.addEventListener('resize', handleResize);
        // Initial resize after a short delay to ensure container is sized
        setTimeout(handleResize, 100);

        return () => {
            window.removeEventListener('resize', handleResize);
            fullscreenChartRef.current?.dispose();
        };
    }, [chartInstance]);

    return <div ref={containerRef} className="w-full h-full" />;
};
