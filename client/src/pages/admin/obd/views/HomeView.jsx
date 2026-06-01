import React, { useState, useEffect } from 'react';
import {
    Activity, AlertTriangle, Truck, Shield, MapPin, BarChart3,
    Cpu, Radio, Wind, Droplets, RefreshCw, Gauge, Zap, Clock, TrendingUp, Users, Fuel
} from 'lucide-react';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';
import TrajectoryView from './TrajectoryView';

/**
 * AI-OBD 2.0 HomeView - Full Coverage Layout
 */
const HomeView = ({ onVehicleClick, onNavigate }) => {
    const { config } = useOBD();
    const [data, setData] = useState({
        summary: { total_vins: 0, active_24h: 0, total_mileage: 0, avg_efficiency: 0, alert_count: 0 },
        alerts: []
    });
    const [loading, setLoading] = useState(true);
    const [currentTime, setCurrentTime] = useState(new Date());

    // Update clock
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                // Use centralized API to handle 401 interceptors automatically
                const params = new URLSearchParams();
                if (config?.analysisYear) params.append('year', config.analysisYear);

                const res = await api.get(`/obd/monitoring/dashboard?${params.toString()}`);
                const result = res.data;

                const mockAlerts = [
                    { id: 1, type: 'NOx', vid: 'LFN98***', msg: 'NOx排放超标 (1200ppm)', time: '10:42' },
                    { id: 2, type: 'SCR', vid: 'LFN33***', msg: 'SCR系统效率过低', time: '10:41' },
                    { id: 3, type: 'OBD', vid: 'LFN12***', msg: 'OBD通信中断', time: '10:40' },
                    { id: 4, type: 'DPF', vid: 'LFN45***', msg: 'DPF压差异常', time: '10:38' },
                ];

                setData({
                    summary: { ...result.summary, alert_count: result.maintenance?.length || 4 },
                    alerts: mockAlerts
                });
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [config.analysisYear]);

    return (
        <div className="relative w-full h-full bg-slate-950 overflow-hidden">
            {/* 1. LAYER: BMAP GL BACKGROUND */}
            <div className="absolute inset-0 z-0">
                <TrajectoryView
                    isGlobalMode={true}
                    globalModeType="region"
                    isHomeBackground={true}
                />
            </div>

            {/* Vignette Overlays - Stronger for better card visibility */}
            <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_30%,rgba(2,6,23,0.5)_100%)] z-10" />

            {/* === MAIN CONTENT LAYER === */}
            <div className="absolute inset-0 z-20 p-4 pointer-events-none flex justify-between pb-16">

                {/* === LEFT COLUMN === */}
                <div className="w-80 flex flex-col gap-3 pointer-events-auto h-full">
                    {/* 1. System Status */}
                    {loading ? <SkeletonCard height="h-10" /> : (
                        <SolidCard className="flex items-center justify-between px-4 py-3">
                            <div className="flex items-center gap-2">
                                <Clock size={14} className="text-cyan-400" />
                                <span className="text-sm font-mono text-white tracking-widest">{currentTime.toLocaleTimeString('zh-CN', { hour12: false })}</span>
                            </div>
                            <div className="h-4 w-px bg-slate-700" />
                            <div className="flex items-center gap-2 text-emerald-400">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                <span className="text-xs font-bold">系统在线</span>
                            </div>
                            <div className="h-4 w-px bg-slate-700" />
                            <div className="flex items-center gap-1.5 text-slate-400 text-xs">
                                <Shield size={12} />
                                <span>安全</span>
                            </div>
                        </SolidCard>
                    )}

                    {/* 2. Health Score */}
                    {loading ? <SkeletonCard height="h-28" /> : (
                        <SolidCard className="p-4">
                            <div className="flex items-center gap-4">
                                <div className="relative w-20 h-20 flex-shrink-0">
                                    <svg className="w-full h-full transform -rotate-90">
                                        <circle cx="40" cy="40" r="34" stroke="#1e293b" strokeWidth="6" fill="none" />
                                        <circle
                                            cx="40" cy="40" r="34"
                                            stroke="url(#healthGrad)"
                                            strokeWidth="6"
                                            fill="none"
                                            strokeDasharray={`${(data.summary.avg_efficiency || 85) * 2.14} 214`}
                                            strokeLinecap="round"
                                        />
                                        <defs>
                                            <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                                <stop offset="0%" stopColor="#06b6d4" />
                                                <stop offset="100%" stopColor="#22d3ee" />
                                            </linearGradient>
                                        </defs>
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <span className="text-2xl font-black text-white">{Math.round(data.summary.avg_efficiency || 85)}</span>
                                    </div>
                                </div>
                                <div>
                                    <div className="text-sm text-cyan-400 font-bold">健康指数</div>
                                    <div className="text-[10px] text-slate-500 mb-2">Health Score</div>
                                    <div className="flex items-center gap-1 text-emerald-400 text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                        <TrendingUp size={10} /> 较昨日 +2.3%
                                    </div>
                                </div>
                            </div>
                        </SolidCard>
                    )}

                    {/* 3. Metrics Grid */}
                    {loading ? (
                        <div className="grid grid-cols-2 gap-2">
                            <SkeletonCard height="h-12" />
                            <SkeletonCard height="h-12" />
                            <SkeletonCard height="h-12" />
                            <SkeletonCard height="h-12" />
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-2">
                            <MetricCard label="累计里程" value={Math.round(data.summary.total_mileage / 10000) || 640} unit="万km" icon={MapPin} color="blue" />
                            <MetricCard label="平均NOx" value="420" unit="ppm" icon={Wind} color="amber" />
                            <MetricCard label="SCR效率" value="92" unit="%" icon={Gauge} color="emerald" />
                            <MetricCard label="尿素液位" value="78" unit="%" icon={Droplets} color="purple" />
                        </div>
                    )}

                    {/* 4. Fleet Distribution */}
                    {loading ? <SkeletonCard className="flex-1" /> : (
                        <SolidCard className="p-3 flex-1 flex flex-col min-h-0">
                            <div className="text-[10px] text-cyan-400 font-bold uppercase mb-2 flex items-center gap-2 flex-shrink-0">
                                <Users size={12} /> 区县分布 TOP 5
                            </div>
                            <div className="space-y-3 overflow-y-auto custom-scrollbar pr-1">
                                {[
                                    { name: '锦江区', count: 892, pct: 100 },
                                    { name: '武侯区', count: 756, pct: 85 },
                                    { name: '成华区', count: 623, pct: 70 },
                                    { name: '金牛区', count: 541, pct: 60 },
                                    { name: '青羊区', count: 478, pct: 53 },
                                    { name: '龙泉驿', count: 412, pct: 45 },
                                    { name: '双流区', count: 389, pct: 40 },
                                ].map((d, i) => (
                                    <div key={i} className="flex items-center gap-2">
                                        <span className="text-[10px] text-slate-400 w-14 truncate">{d.name}</span>
                                        <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                            <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full" style={{ width: `${d.pct}%` }} />
                                        </div>
                                        <span className="text-[10px] text-white font-mono w-8 text-right">{d.count}</span>
                                    </div>
                                ))}
                            </div>
                        </SolidCard>
                    )}

                    {/* 5. Quick Nav */}
                    <div className="grid grid-cols-4 gap-2 flex-shrink-0">
                        <QuickBtn label="地图" icon={MapPin} onClick={() => onNavigate?.('map')} />
                        <QuickBtn label="预警" icon={AlertTriangle} onClick={() => onNavigate?.('compliance')} />
                        <QuickBtn label="车辆" icon={Truck} onClick={() => onNavigate?.('vehicle')} />
                        <QuickBtn label="刷新" icon={RefreshCw} onClick={() => window.dispatchEvent(new CustomEvent('obd_refresh_map'))} />
                    </div>
                </div>


                {/* === RIGHT COLUMN === */}
                <div className="w-80 flex flex-col gap-3 pointer-events-auto h-full">
                    {/* 1. Quick Stats */}
                    {loading ? <SkeletonCard height="h-16" /> : (
                        <SolidCard className="flex items-center justify-between px-2 py-3">
                            <div className="text-center flex-1">
                                <div className="text-xl font-bold text-cyan-400 font-mono leading-none">{data.summary.total_vins || 4418}</div>
                                <div className="text-[9px] text-slate-500 mt-1">监控车辆</div>
                            </div>
                            <div className="w-px h-8 bg-slate-700" />
                            <div className="text-center flex-1">
                                <div className="text-xl font-bold text-emerald-400 font-mono leading-none">{data.summary.active_24h || 3892}</div>
                                <div className="text-[9px] text-slate-500 mt-1">今日在线</div>
                            </div>
                            <div className="w-px h-8 bg-slate-700" />
                            <div className="text-center flex-1">
                                <div className="text-xl font-bold text-rose-400 font-mono leading-none">{data.summary.alert_count}</div>
                                <div className="text-[9px] text-slate-500 mt-1">待处理</div>
                            </div>
                        </SolidCard>
                    )}

                    {/* 2. AI Insight */}
                    {loading ? <SkeletonCard height="h-28" /> : (
                        <SolidCard className="p-3" highlight>
                            <div className="text-[10px] text-cyan-400 font-bold uppercase mb-2 flex items-center gap-2">
                                <Cpu size={12} /> AI 智能简报
                            </div>
                            <AIWriter text="系统自检完成。今日车队整体运行平稳，在线率 92%。锦江区 NOx 环比上升 8.5%，建议加强执法。发现 3 辆疑似 DPF 移除车辆。" />
                            <div className="flex justify-end mt-2">
                                <span className="text-[9px] text-cyan-500/60 flex items-center gap-1 animate-pulse">
                                    <Radio size={8} /> AI ACTIVE
                                </span>
                            </div>
                        </SolidCard>
                    )}

                    {/* 3. Anomaly Stream (Flex-1) */}
                    {loading ? <SkeletonCard className="flex-1" /> : (
                        <SolidCard className="p-3 flex-1 flex flex-col min-h-0">
                            <div className="text-[10px] text-rose-400 font-bold uppercase mb-2 flex items-center gap-2 flex-shrink-0">
                                <AlertTriangle size={12} /> 实时预警流
                            </div>
                            <div className="flex flex-col gap-2 overflow-y-auto custom-scrollbar pr-1 flex-1">
                                {data.alerts.map(alert => (
                                    <div key={alert.id} className="p-2.5 bg-rose-950/30 border border-rose-500/20 rounded hover:bg-rose-900/40 transition-colors cursor-pointer group">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-[10px] font-bold text-rose-400 group-hover:text-rose-300">[{alert.type}] {maskVIN(alert.vid)}</span>
                                            <span className="text-[9px] text-slate-600 group-hover:text-slate-500 font-mono">{alert.time}</span>
                                        </div>
                                        <p className="text-[10px] text-slate-400 group-hover:text-slate-300 truncate">{alert.msg}</p>
                                    </div>
                                ))}
                                {/* Mock more data to show scroll */}
                                <div className="p-2.5 bg-slate-800/20 border border-dashed border-slate-700 rounded text-[9px] text-center text-slate-600">
                                    历史记录...
                                </div>
                            </div>
                        </SolidCard>
                    )}

                    {/* 4. Fuel Station Alert */}
                    {loading ? <SkeletonCard height="h-16" /> : (
                        <SolidCard className="p-3">
                            <div className="text-[10px] text-amber-400 font-bold uppercase mb-2 flex items-center gap-2">
                                <Fuel size={12} /> 疑似黑加油站
                            </div>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-xl font-bold text-amber-400 font-mono">7</div>
                                    <div className="text-[9px] text-slate-400">本月新增</div>
                                </div>
                                <div className="w-px h-8 bg-slate-700" />
                                <div>
                                    <div className="text-xl font-bold text-white font-mono">23</div>
                                    <div className="text-[9px] text-slate-400">累计监测</div>
                                </div>
                                <button
                                    onClick={() => onNavigate?.('map')}
                                    className="px-3 py-1.5 bg-amber-500/10 border border-amber-500/30 rounded text-amber-400 text-[10px] hover:bg-amber-500/20 transition-colors"
                                >
                                    查看
                                </button>
                            </div>
                        </SolidCard>
                    )}

                    {/* 5. Daily Stats */}
                    {loading ? <SkeletonCard height="h-12" /> : (
                        <SolidCard className="p-3">
                            <div className="text-[10px] text-slate-400 font-bold uppercase mb-2 flex items-center gap-2">
                                <Activity size={12} /> 今日运营概览
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center">
                                <div>
                                    <div className="text-sm font-bold text-white font-mono">12.4</div>
                                    <div className="text-[9px] text-slate-500">万km行驶</div>
                                </div>
                                <div>
                                    <div className="text-sm font-bold text-white font-mono">8,432</div>
                                    <div className="text-[9px] text-slate-500">趟次完成</div>
                                </div>
                                <div>
                                    <div className="text-sm font-bold text-white font-mono">99.1%</div>
                                    <div className="text-[9px] text-slate-500">在线率</div>
                                </div>
                            </div>
                        </SolidCard>
                    )}
                </div>

            </div>

            {/* === BOTTOM BAR (Fixed Layout) === */}
            <div className="absolute bottom-3 left-0 right-0 px-4 flex justify-between items-end pointer-events-none">
                {/* Bottom Left - Legend (Pointer Auto) */}
                <SolidCard className="w-80 px-4 py-2 flex items-center justify-between pointer-events-auto shadow-lg bg-slate-900/90">
                    <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">图例</span>
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                        <span className="text-[9px] text-slate-300">正常</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                        <span className="text-[9px] text-slate-300">预警</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                        <span className="text-[9px] text-slate-300">超标</span>
                    </div>
                </SolidCard>

                {/* Bottom Center - Status */}
                <div className="flex items-center gap-2 pointer-events-auto">
                    <SolidCard className="px-4 py-1.5 flex items-center gap-6 text-[9px] shadow-lg bg-slate-900/80 border-slate-800">
                        <span className="text-slate-400">数据更新: {currentTime.toLocaleTimeString('zh-CN')}</span>
                        <span className="text-emerald-400 flex items-center gap-1"><Zap size={10} /> 延迟 24ms</span>
                    </SolidCard>
                </div>

                {/* Bottom Right - Copyright (Aligned with Right Column) */}
                <SolidCard className="w-80 px-3 py-2 text-center pointer-events-auto shadow-lg bg-slate-900/90">
                    <span className="text-[9px] text-slate-500 font-mono">© 2024 成都市生态环境局 AI-OBD v2.0</span>
                </SolidCard>
            </div>
        </div>

    );
};

// === SUB COMPONENTS ===

const SolidCard = ({ children, className = '', highlight }) => (
    <div className={`bg-slate-900/95 backdrop-blur-sm border ${highlight ? 'border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.15)]' : 'border-slate-700/70'} rounded-lg ${className}`}>
        {children}
    </div>
);

const MetricCard = ({ label, value, unit, icon: Icon, color }) => {
    const colorMap = {
        blue: 'text-blue-400 border-blue-500/40',
        amber: 'text-amber-400 border-amber-500/40',
        emerald: 'text-emerald-400 border-emerald-500/40',
        purple: 'text-purple-400 border-purple-500/40',
    };
    return (
        <SolidCard className={`p-2.5 ${colorMap[color]}`}>
            <div className="flex justify-between items-center mb-1">
                <span className="text-[9px] text-slate-400 uppercase">{label}</span>
                <Icon size={10} className="opacity-50" />
            </div>
            <div className="flex items-baseline gap-1">
                <span className="text-lg font-bold font-mono text-white">{value}</span>
                <span className="text-[9px] text-slate-500">{unit}</span>
            </div>
        </SolidCard>
    );
};

const QuickBtn = ({ label, icon: Icon, onClick }) => (
    <button
        onClick={onClick}
        className="flex flex-col items-center justify-center gap-0.5 p-2 bg-slate-900/95 border border-slate-700/70 rounded-lg hover:bg-cyan-500/20 hover:border-cyan-500/50 hover:text-cyan-400 text-slate-400 transition-all"
    >
        <Icon size={14} />
        <span className="text-[9px]">{label}</span>
    </button>
);

// Helper: Mask VIN (e.g. LFN123...456 -> LFN123***456)
const maskVIN = (vin) => {
    if (!vin || vin.length < 8) return vin;
    return `${vin.substring(0, 3)}***${vin.substring(vin.length - 3)}`;
};

const SkeletonCard = ({ className = '', height = 'h-24' }) => (
    <div className={`bg-slate-900/80 border border-slate-700/50 rounded-lg animate-pulse overflow-hidden relative ${className}`}>
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-800/20 to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]" />
        <div className={`w-full ${height}`} />
    </div>
);

const AIWriter = ({ text }) => {
    const [displayed, setDisplayed] = useState('');

    useEffect(() => {
        let i = 0;
        setDisplayed('');
        const timer = setInterval(() => {
            if (i < text.length) {
                setDisplayed(prev => prev + text.charAt(i));
                i++;
            } else {
                clearInterval(timer);
            }
        }, 25);
        return () => clearInterval(timer);
    }, [text]);

    return (
        <p className="text-[11px] text-cyan-100 font-mono leading-relaxed h-16 overflow-hidden border-l-2 border-cyan-500/50 pl-2">
            {displayed}<span className="animate-pulse text-cyan-400">_</span>
        </p>
    );
};

export default HomeView;
