import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as echarts from 'echarts';
import { Truck, RefreshCw, AlertTriangle, ShieldCheck, User, Gauge, Zap, TrendingDown, Users, Activity, MapPin, Maximize2, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api'; // Import centralized API
import { ExportButton } from '../components';
import FullscreenChartModal from '../components/FullscreenChartModal';
import OBDAnalysisView from './OBDAnalysisView';

const MonitoringView = ({ onVehicleClick }) => {
    const { config } = useOBD();
    const [data, setData] = useState({
        summary: { total_vins: 0, active_24h: 0, total_mileage: 0, avg_efficiency: 0 },
        distribution: [],
        profiles: [],
        maintenance: []
    });
    const [loading, setLoading] = useState(false);
    const [maximized, setMaximized] = useState(false);

    // Profiles pagination
    const [profilesData, setProfilesData] = useState({ list: [], total: 0, page: 1 });
    const [profilesLoading, setProfilesLoading] = useState(false);
    const profilesPageSize = 10;

    // Chart Ref
    const distChartRef = useRef(null);
    const distChartInstance = useRef(null);

    useEffect(() => {
        fetchDashboardData();
        fetchProfiles(1);
    }, [config.analysisYear]);

    // 1. Memoized Chart Options
    const chartOption = useMemo(() => {
        if (!data.distribution.length) return null;
        return {
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                backgroundColor: 'rgba(30, 41, 59, 0.95)',
                borderColor: '#10b981',
                borderWidth: 1,
                textStyle: { color: '#f8fafc' }
            },
            grid: { top: 20, right: 10, bottom: 40, left: 40, containLabel: true },
            xAxis: {
                type: 'category',
                data: data.distribution.map(d => `${d.bucket}-${d.bucket + 5}`),
                axisLabel: { color: '#94a3b8', fontSize: 10 },
                axisLine: { lineStyle: { color: '#334155' } }
            },
            yAxis: {
                type: 'value',
                splitLine: { lineStyle: { color: '#1e293b' } },
                axisLabel: { color: '#94a3b8' }
            },
            series: [{
                name: '车辆数',
                type: 'bar',
                data: data.distribution.map(d => d.count),
                itemStyle: {
                    color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                        { offset: 0, color: '#10b981' },
                        { offset: 1, color: '#059669' }
                    ]),
                    borderRadius: [4, 4, 0, 0]
                }
            }]
        };
    }, [data.distribution]);

    useEffect(() => {
        if (chartOption && distChartRef.current) {
            if (!distChartInstance.current) {
                if (distChartRef.current.clientWidth > 0) {
                    distChartInstance.current = echarts.init(distChartRef.current);
                }
            }
            distChartInstance.current?.setOption(chartOption);
        }
    }, [chartOption]);

    useEffect(() => {
        const handleResize = () => distChartInstance.current?.resize();
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
            distChartInstance.current?.dispose();
        };
    }, []);

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (config?.analysisYear) {
                params.append('year', config.analysisYear);
            }
            const res = await api.get(`/obd/monitoring/dashboard?${params.toString()}`);
            const result = res.data;
            setData(result);
            // Profiles will be handled separately for pagination
        } catch (error) {
            console.error(error);
            toast.error('获取监控看板数据失败');
        } finally {
            setLoading(false);
        }
    };

    const fetchProfiles = async (page = 1) => {
        setProfilesLoading(true);
        try {
            const params = new URLSearchParams({ page, pageSize: profilesPageSize });
            if (config?.analysisYear) params.append('year', config.analysisYear);

            const res = await api.get(`/obd/monitoring/profiles?${params.toString()}`);
            const result = res.data;
            setProfilesData({
                list: result.data || [],
                total: result.total || 0,
                page: result.page || page
            });
        } catch (error) {
            console.error('Failed to fetch profiles:', error);
        } finally {
            setProfilesLoading(false);
        }
    };

    // 2. Memoized Stats
    const summaryStats = useMemo(() => ([
        { icon: Users, label: "全量监控车辆", value: data.summary.total_vins, unit: "台", sub: `${data.summary.active_24h} 台 24h活跃`, color: "cyan" },
        { icon: MapPin, label: "累计监控里程", value: Math.round(data.summary.total_mileage / 10000), unit: "万km", sub: "跨区域运输总量", color: "indigo" },
        { icon: Activity, label: "行业平均效率", value: Number(data.summary.avg_efficiency).toFixed(1), unit: "%", sub: "SCR 催化转化水平", color: "emerald" },
        { icon: AlertTriangle, label: "监管待处理预警", value: data.maintenance.filter(m => m.priority === 'High').length, unit: "项", sub: "高风险待干预车辆", color: "rose" }
    ]), [data.summary, data.maintenance]);

    return (
        <>
            <div className="h-full flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-hidden">
                {/* 1. Page Header */}
                <div className="shrink-0 flex justify-between items-center bg-slate-900/50 p-4 rounded-xl border border-white/5 backdrop-blur-sm shadow-lg">
                    <h2 className="text-lg font-bold text-slate-100 flex items-center gap-3">
                        <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                            <Truck size={20} className="text-emerald-400" />
                        </div>
                        <div>
                            <span>车辆运营监控与画像中心</span>
                            <div className="text-[10px] text-slate-500 font-mono font-normal tracking-wider uppercase">Nationwide Operation Monitoring</div>
                        </div>
                    </h2>
                    <div className="flex gap-4 items-center">
                        <div className="h-4 w-px bg-white/10 hidden md:block" />
                        <button onClick={fetchDashboardData} disabled={loading} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] flex items-center gap-2">
                            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                            {loading ? "更新中..." : "同步监管数据"}
                        </button>
                    </div>
                </div>

                {/* 2. Macro Stats Row */}
                <div className="shrink-0 grid grid-cols-2 md:grid-cols-4 gap-4">
                    {loading ? (
                        Array(4).fill(0).map((_, i) => <StatSkeleton key={i} />)
                    ) : (
                        summaryStats.map((stat, idx) => <StatCard key={idx} {...stat} />)
                    )}
                </div>

                {/* 3. Main Analytics Grid */}
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">

                    {/* Industry Health Distribution */}
                    <div className="lg:col-span-1 flex flex-col bg-slate-900 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
                        <div className="shrink-0 p-3 bg-slate-800/30 border-b border-white/5 flex items-center justify-between group">
                            <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                                <TrendingDown size={14} className="text-emerald-400 rotate-180" />
                                车辆健康分分布 (System Health)
                            </span>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <ExportButton
                                    data={data.distribution}
                                    filename="车辆健康分布"
                                    columns={[{ key: 'bucket', label: '分数段' }, { key: 'count', label: '车辆数' }]}
                                />
                                <button onClick={() => setMaximized(true)} className="p-1.5 rounded-lg border border-transparent text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all" title="最大化">
                                    <Maximize2 size={14} />
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 relative p-4 bg-slate-900/50">
                            {loading ? (
                                <div className="w-full h-full flex flex-col gap-4">
                                    <div className="flex-1 bg-slate-800/20 rounded-lg animate-pulse" />
                                    <div className="h-4 bg-slate-800/20 rounded-full animate-pulse w-3/4 mx-auto" />
                                </div>
                            ) : (
                                <>
                                    <div ref={distChartRef} className="w-full h-full" />
                                    {data.distribution.length === 0 && (
                                        <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-[10px] italic">暂无分布数据</div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>

                    {/* Safety Leaderboard */}
                    <div className="lg:col-span-2 flex flex-col bg-slate-900 border border-white/10 rounded-2xl overflow-hidden shadow-2xl min-h-0">
                        <div className="shrink-0 p-3 bg-slate-800/30 border-b border-white/5 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                                <ShieldCheck size={14} className="text-cyan-400" />
                                全量车辆安全画像与排名 (Safety Rankings)
                            </span>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar">
                            <table className="w-full text-left text-[11px]">
                                <thead className="text-slate-500 uppercase font-mono sticky top-0 bg-slate-900 z-10 border-b border-white/5">
                                    <tr>
                                        <th className="p-4">车架号 (VIN)</th>
                                        <th className="p-4 text-center">超速违规</th>
                                        <th className="p-4 text-center">剧烈驾驶</th>
                                        <th className="p-4 text-center">怠速冗余</th>
                                        <th className="p-4 text-right">综合安全分</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50 text-slate-400">
                                    {(profilesLoading || loading) ? (
                                        Array(7).fill(0).map((_, i) => <RowSkeleton key={i} />)
                                    ) : profilesData.list.length === 0 ? (
                                        <tr><td colSpan="5" className="p-10 text-center text-slate-600 text-[10px]">暂无画像数据</td></tr>
                                    ) : profilesData.list.map((p, idx) => (
                                        <tr
                                            key={idx}
                                            className="hover:bg-cyan-500/5 transition-colors group cursor-pointer"
                                            onClick={() => onVehicleClick?.(p.vin)}
                                        >
                                            <td className="p-4 font-mono text-slate-200 group-hover:text-cyan-400 transition-colors">
                                                {p.vin}
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={`px-1.5 py-0.5 rounded ${p.overspeed > 10 ? 'bg-rose-500/10 text-rose-400' : 'bg-slate-800 text-slate-600'}`}>
                                                    {p.overspeed}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={`px-1.5 py-0.5 rounded ${p.harsh_accel > 10 ? 'bg-amber-500/10 text-amber-400' : 'bg-slate-800 text-slate-600'}`}>
                                                    {p.harsh_accel}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center font-mono">
                                                {Math.floor(p.idle_time / 60)}<span className="text-[9px] ml-0.5">m</span>
                                            </td>
                                            <td className="p-4 text-right">
                                                <div className="flex items-center justify-end gap-3">
                                                    <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                                        <div className={`h-full transition-all duration-1000 ${p.score > 90 ? 'bg-emerald-500' : p.score > 80 ? 'bg-cyan-500' : 'bg-amber-500'}`} style={{ width: `${p.score}%` }} />
                                                    </div>
                                                    <span className={`text-xs font-black font-mono ${p.score > 90 ? 'text-emerald-500' : p.score > 80 ? 'text-cyan-500' : 'text-amber-500'}`}>{p.score}</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination Footer */}
                        {!loading && profilesData.total > 0 && (
                            <div className="shrink-0 p-2 bg-slate-800/30 border-t border-white/5 flex items-center justify-between">
                                <div className="text-[10px] text-slate-500">
                                    共 <span className="text-cyan-400 font-bold">{profilesData.total}</span> 条画像
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => fetchProfiles(profilesData.page - 1)}
                                        disabled={profilesData.page === 1 || profilesLoading}
                                        className="p-1.5 rounded bg-slate-800 border border-white/5 text-slate-400 disabled:opacity-30"
                                    >
                                        <ChevronLeft size={12} />
                                    </button>
                                    <span className="text-[10px] font-mono text-slate-400">
                                        {profilesData.page} / {Math.ceil(profilesData.total / profilesPageSize)}
                                    </span>
                                    <button
                                        onClick={() => fetchProfiles(profilesData.page + 1)}
                                        disabled={profilesData.page >= Math.ceil(profilesData.total / profilesPageSize) || profilesLoading}
                                        className="p-1.5 rounded bg-slate-800 border border-white/5 text-slate-400 disabled:opacity-30"
                                    >
                                        <ChevronRight size={12} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* 4. Bottom Detail: Maintenance & Alerts */}
                <div className="shrink-0 flex flex-col bg-slate-900 border border-white/10 rounded-xl overflow-hidden shadow-2xl h-32 mb-1">
                    <div className="shrink-0 p-3 bg-slate-800/50 border-b border-white/5 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
                            <Gauge size={14} className="text-amber-400" />
                            距离下次里程维护预警 (Maintenance Forecast)
                        </span>
                        <span className="text-[9px] text-slate-500 font-mono">GB17691 Standard Consistency</span>
                    </div>
                    <div className="flex-1 overflow-x-auto p-4 flex gap-4 custom-scrollbar">
                        {loading ? (
                            Array(3).fill(0).map((_, i) => <MaintenanceSkeleton key={i} />)
                        ) : data.maintenance.length === 0 ? (
                            <div className="w-full flex items-center justify-center text-slate-600 text-[10px]">暂无维护报警</div>
                        ) : data.maintenance.map((m, idx) => (
                            <div key={idx} className="min-w-[260px] bg-slate-800/20 border border-white/5 p-3 rounded-xl flex flex-col gap-2 hover:border-amber-500/30 transition-all cursor-default">
                                <div className="flex justify-between items-start">
                                    <div className="font-mono text-[11px] text-amber-500 font-bold">{m.vin.substring(0, 12)}...</div>
                                    <div className={`text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm ${m.priority === 'High' ? 'bg-rose-500/20 text-rose-400 animate-pulse' : 'bg-amber-500/20 text-amber-400'}`}>
                                        {m.priority === 'High' ? 'CRITICAL' : 'ROUTINE'}
                                    </div>
                                </div>
                                <div className="flex items-end justify-between mt-1">
                                    <div className="space-y-1">
                                        <div className="text-[10px] text-slate-500">距离下次保养</div>
                                        <div className="text-lg font-black text-slate-200 font-mono leading-none">{parseFloat(m.remaining_km || 0).toFixed(2)}<span className="text-[10px] ml-1 font-normal text-slate-500">km</span></div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[9px] text-slate-600 mb-1 italic">里程计: {m.current_mileage.toLocaleString()}km</div>
                                        <div className="w-24 h-1 bg-slate-900 rounded-full overflow-hidden">
                                            <div className="h-full bg-amber-500" style={{ width: `${Math.max(0, 100 - (m.remaining_km / 50))}%` }} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="pt-4 border-t border-white/5">
                <OBDAnalysisView />
            </div>

            <FullscreenChartModal
                isOpen={maximized}
                onClose={() => setMaximized(false)}
                title="里程分布热议图"
                icon={<TrendingDown className="text-emerald-400 rotate-180" size={20} />}
                chartInstance={distChartInstance.current}
            />
        </>
    );
};

// --- SKELETON SUB-COMPONENTS ---
const StatSkeleton = () => (
    <div className="bg-slate-900 border border-white/10 p-5 rounded-2xl flex items-center gap-4 animate-pulse">
        <div className="w-12 h-12 bg-slate-800 rounded-2xl" />
        <div className="space-y-2">
            <div className="h-3 bg-slate-800 rounded w-16" />
            <div className="h-6 bg-slate-800 rounded w-24" />
        </div>
    </div>
);

const RowSkeleton = () => (
    <tr className="border-b border-white/5">
        <td colSpan="5" className="p-4">
            <div className="h-4 bg-slate-800/50 rounded animate-pulse w-full" />
        </td>
    </tr>
);

const MaintenanceSkeleton = () => (
    <div className="min-w-[260px] bg-slate-800/10 border border-white/5 p-3 rounded-xl flex flex-col gap-3 animate-pulse">
        <div className="flex justify-between items-center">
            <div className="h-4 bg-slate-800 rounded w-2/3" />
            <div className="h-3 bg-slate-800 rounded w-1/4" />
        </div>
        <div className="flex justify-between items-end">
            <div className="h-8 bg-slate-800 rounded w-1/2" />
            <div className="h-3 bg-slate-800 rounded w-1/4" />
        </div>
    </div>
);

// --- ATOMIC UI COMPONENTS ---
const StatCard = ({ icon: Icon, label, value, unit, sub, color }) => {
    const colors = {
        cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
        indigo: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
        emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20'
    };

    return (
        <div className="bg-slate-900 border border-white/10 p-5 rounded-2xl flex items-center gap-4 hover:border-white/20 transition-all shadow-xl relative overflow-hidden group">
            <div className={`shrink-0 p-3 rounded-2xl border ${colors[color]}`}>
                <Icon size={24} />
            </div>
            <div>
                <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">{label}</div>
                <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-white font-mono leading-none">{value}</span>
                    <span className="text-[10px] text-slate-400">{unit}</span>
                </div>
                {sub && <div className="text-[10px] text-slate-600 mt-1 font-medium">{sub}</div>}
            </div>
            <div className="absolute top-0 -left-[100%] w-full h-full bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-[-20deg] group-hover:left-[100%] transition-all duration-1000 ease-in-out pointer-events-none" />
        </div>
    );
};

export default MonitoringView;
