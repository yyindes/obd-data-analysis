import React, { useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    LayoutDashboard, Activity, Map, Flame, Search,
    AlertTriangle, Fuel, Cpu, Truck, Leaf, Brain, Settings, Zap, Thermometer,
    LogOut, X, Maximize2, Minimize2, ArrowLeftCircle, ChevronDown, Calendar, RefreshCw, GitCompareArrows, Bell, FileText, BarChart3,
    Play, Pause, Layers, Navigation, Bot
} from 'lucide-react';
import { OBDProvider, useOBD } from './context/OBDContext';

// Views
import OverviewView from './views/OverviewView';
import TrajectoryView from './views/TrajectoryView';
import EnvironmentalRiskView from './views/EnvironmentalRiskView';
import NoxEfficiencyView from './views/NoxEfficiencyView';
import EngineeringView from './views/EngineeringView';
import HomeView from './views/HomeView';
import AIDiagnosisView from './views/AIDiagnosisView'; // The 3D View
import AIDashboardView from './views/AIDashboardView'; // The new Dashboard
import CompareView from './views/CompareView';
import { AlertCenter, ReportGenerator } from './components';

/**
 * Main Layout & Content Switcher
 * 成都市重型车OBD监控系统 - 4 Tab Structure
 * Tab 1: 监控总览 (全量数据)
 * Tab 2: 地图分析 (热力分布 + 区县覆盖 + 加气站)
 * Tab 3: 环保合规 (合规分析)
 * Tab 4: 单车分析 (选车后深度分析)
 */
const DashboardContent = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    // Main Tab: 'overview' | 'map' | 'compliance' | 'vehicle'
    const mainTab = searchParams.get('tab') || 'overview';
    const setMainTab = (tab) => {
        setSearchParams(prev => {
            const newParams = new URLSearchParams(prev);
            newParams.set('tab', tab);
            return newParams;
        });
    };

    // Sub Tab for 单车分析: 'data' | 'ai' | 'trace' | 'engineering' | 'compare'
    const vehicleSubTab = searchParams.get('vehicle_tab') || 'data';
    const setVehicleSubTab = (tab) => {
        setSearchParams(prev => {
            const newParams = new URLSearchParams(prev);
            newParams.set('vehicle_tab', tab);
            return newParams;
        });
    };

    // Sub Tab for 地图分析: 'heatmap' | 'stations' | 'exceedance'
    const mapSubTab = searchParams.get('map_tab') || 'heatmap';
    const setMapSubTab = (tab) => {
        setSearchParams(prev => {
            const newParams = new URLSearchParams(prev);
            newParams.set('map_tab', tab);
            return newParams;
        });
    };

    // Sub Tab for 环保合规: 'compliance' | 'anomalies' | 'dpf' | 'urea' | 'engine'
    const complianceSubTab = searchParams.get('compliance_tab') || 'compliance';
    const setComplianceSubTab = (tab) => {
        setSearchParams(prev => {
            const newParams = new URLSearchParams(prev);
            newParams.set('compliance_tab', tab);
            return newParams;
        });
    };

    const {
        vehicles, selectedVin, setSelectedVin,
        dateRange, setDateRange,
        customDateRange, setCustomDateRange,
        config, updateConfig,
        triggerRefresh,
        showBenchmark, setShowBenchmark
    } = useOBD();
    const [showSettings, setShowSettings] = useState(false);
    const [showAlertCenter, setShowAlertCenter] = useState(false);
    const [showReportGenerator, setShowReportGenerator] = useState(false);

    const [engineeringRefreshTrigger, setEngineeringRefreshTrigger] = useState(0);
    const [isFullScreen, setIsFullScreen] = useState(false);

    // Full Screen Toggle
    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
            setIsFullScreen(true);
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
                setIsFullScreen(false);
            }
        }
    };

    // Listen for ESC key exit
    React.useEffect(() => {
        const handleFullScreenChange = () => {
            setIsFullScreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullScreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullScreenChange);
    }, []);

    // Refs for child view controls
    const trajectoryViewRef = useRef(null);

    // Trajectory controls state (updated from ref)
    const [trajectoryState, setTrajectoryState] = useState({
        isPlaying: false,
        showBoundaries: false,
        loading: false,
        mapReady: false,
        pathDataLength: 0
    });

    // 跳转到单车分析 (供其他视图的下钻调用)
    const navigateToVehicle = (vin) => {
        setSelectedVin(vin);
        setSearchParams(prev => {
            const newParams = new URLSearchParams(prev);
            newParams.set('tab', 'vehicle');
            newParams.set('vehicle_tab', 'data');
            return newParams;
        });
    };

    return (
        <div className="h-screen bg-slate-950 text-white p-6 relative flex flex-col overflow-hidden">
            {/* Background Effects */}
            <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-blue-900/20 to-transparent pointer-events-none" />
            <div className="absolute -top-[20%] -right-[10%] w-[50%] h-[50%] bg-cyan-500/10 blur-[120px] rounded-full pointer-events-none" />

            {/* Header - Fixed Height / Flex Item */}
            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between mb-4 pb-4 border-b border-white/10 shrink-0 gap-4">

                {/* LEFT: Title & Status - CLICK TO REFRESH */}
                <div
                    className="flex items-center gap-4 shrink-0 cursor-pointer group select-none"
                    onClick={triggerRefresh}
                    title="点击同步数据"
                >
                    <div className="p-3 bg-cyan-500/10 rounded-xl border border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.2)] group-hover:scale-105 transition-transform group-active:scale-95">
                        <LayoutDashboard className="w-8 h-8 text-cyan-400 group-hover:text-cyan-300 transition-colors" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-cyan-200 tracking-wide whitespace-nowrap group-hover:opacity-90 transition-opacity">
                            AI-OBD 智能监控中枢
                        </h1>
                        <div className="flex items-center gap-2 text-cyan-500/60 text-xs font-mono mt-1 whitespace-nowrap group-hover:text-cyan-400 transition-colors">
                            <Activity size={12} className="animate-pulse" />
                            <span>系统在线</span>
                            <span className="mx-2">|</span>
                            <span>数据链路: 安全</span>
                            <span className="ml-2 text-cyan-500/40 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                                <RefreshCw size={10} className="animate-spin-slow" /> 点击同步
                            </span>
                        </div>
                    </div>
                </div>

                {/* CENTER: Navigation - 4 Main Tabs */}
                <div className="flex-1 flex justify-center min-w-0 overflow-hidden">
                    <div className="flex gap-1 items-center">
                        <NavTab
                            active={mainTab === 'overview'}
                            onClick={() => setMainTab('overview')}
                            icon={LayoutDashboard}
                            label="首页"
                        />
                        <NavTab
                            active={mainTab === 'map'}
                            onClick={() => setMainTab('map')}
                            icon={Map}
                            label="地图分析"
                        />
                        <NavTab
                            active={mainTab === 'ai_diagnosis'}
                            onClick={() => setMainTab('ai_diagnosis')}
                            icon={Bot}
                            label="AI 体检报告"
                            highlightColor="indigo"
                        />
                        <NavTab
                            active={mainTab === 'compliance'}
                            onClick={() => setMainTab('compliance')}
                            icon={Leaf}
                            label="排放预警"
                            highlight
                        />
                        <NavTab
                            active={mainTab === 'vehicle'}
                            onClick={() => setMainTab('vehicle')}
                            icon={Search}
                            label="车辆分析"
                        />
                    </div>
                </div>

                {/* RIGHT: Global Controls & Exit */}
                <div className="flex items-center gap-4 shrink-0 justify-end md:ml-0 ml-auto">

                    {/* Date Range Selector */}
                    <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-lg border border-white/10 font-mono text-xs">
                        {[
                            { val: '24h', label: '24h' },
                            { val: '7d', label: '7d' },
                            { val: '30d', label: '30d' },
                            { val: 'all', label: 'All' },
                            { val: 'custom', label: 'Custom' }
                        ].map((item) => (
                            <button
                                key={item.val}
                                onClick={() => setDateRange(item.val)}
                                className={`px-2 py-1 rounded transition-all ${dateRange === item.val
                                    ? 'bg-cyan-500/20 text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.2)] font-bold'
                                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    {/* Custom Date Inputs (Absolute popup or inline? Inline is fine if enough space, or stacked) */}
                    {dateRange === 'custom' && (
                        <div className="flex flex-col gap-1 absolute top-full right-0 bg-slate-900 border border-white/10 p-2 rounded-lg shadow-xl z-50 animate-in fade-in zoom-in-95 origin-top-right mt-2">
                            <div className="text-xs text-slate-400 mb-1">选择起止日期:</div>
                            <div className="flex items-center gap-2">
                                <div className="relative">
                                    <input
                                        type="date"
                                        className="bg-slate-800 text-white pl-7 pr-2 py-1 rounded border border-white/10 text-xs focus:border-cyan-500 outline-none w-32"
                                        value={customDateRange.startDate || ''}
                                        onChange={(e) => setCustomDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                                    />
                                    <Calendar size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                                </div>
                                <span className="text-slate-500">-</span>
                                <div className="relative">
                                    <input
                                        type="date"
                                        className="bg-slate-800 text-white pl-7 pr-2 py-1 rounded border border-white/10 text-xs focus:border-cyan-500 outline-none w-32"
                                        value={customDateRange.endDate || ''}
                                        onChange={(e) => setCustomDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                                    />
                                    <Calendar size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Report Generator Button */}
                    <button
                        onClick={() => setShowReportGenerator(true)}
                        className="p-2 rounded-lg border bg-slate-900/80 border-white/10 text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 hover:border-cyan-500/30 transition-all"
                        title="生成报告"
                    >
                        <FileText size={20} />
                    </button>

                    {/* Alert Center Button */}
                    <button
                        onClick={() => setShowAlertCenter(true)}
                        className="relative p-2 rounded-lg border bg-slate-900/80 border-white/10 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/30 transition-all"
                        title="告警中心"
                    >
                        <Bell size={20} />
                        <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-[9px] font-bold text-white rounded-full flex items-center justify-center animate-pulse">3</span>
                    </button>

                    {/* Global Settings */}
                    <div className="relative">
                        <button
                            onClick={() => setShowSettings(!showSettings)}
                            className={`p-2 rounded-lg border transition-all ${showSettings
                                ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400'
                                : 'bg-slate-900/80 border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
                                }`}
                            title="全局配置"
                        >
                            <Settings size={20} className={showSettings ? 'animate-spin-slow' : ''} />
                        </button>

                        {showSettings && (
                            <div className="absolute top-full right-0 mt-2 w-64 bg-slate-900 border border-white/10 p-4 rounded-xl shadow-2xl z-[60] animate-in fade-in zoom-in-95 origin-top-right">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-sm font-bold text-cyan-100 flex items-center gap-2">
                                        <Settings size={14} className="text-cyan-500" />
                                        系统配置
                                    </h3>
                                    <button onClick={() => setShowSettings(false)} className="text-slate-500 hover:text-white">
                                        <X size={14} />
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <label className="text-[10px] text-slate-500 uppercase tracking-wider block mb-1.5">默认分析年份</label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {['2024', '2025'].map(year => (
                                                <button
                                                    key={year}
                                                    onClick={() => {
                                                        updateConfig({ analysisYear: year });
                                                        toast.success(`分析年份已切换至 ${year}`);
                                                    }}
                                                    className={`py-1.5 rounded border text-xs font-mono transition-all ${config.analysisYear === year
                                                        ? 'bg-cyan-600 border-cyan-400 text-white shadow-[0_0_10px_rgba(6,182,212,0.3)]'
                                                        : 'bg-slate-800 border-white/5 text-slate-400 hover:bg-slate-700'
                                                        }`}
                                                >
                                                    {year}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-[10px] text-slate-500 uppercase tracking-wider block mb-1.5">数据展示选线</label>
                                        <div
                                            className="flex items-center justify-between p-2 rounded bg-slate-800 border border-white/5 cursor-pointer hover:bg-slate-700 transition-colors"
                                            onClick={() => setShowBenchmark(!showBenchmark)}
                                        >
                                            <span className="text-xs text-cyan-100 flex items-center gap-2">
                                                <Activity size={14} className="text-cyan-500" />
                                                行业对标均值 (Benchmark)
                                            </span>
                                            <div className={`w-8 h-4 rounded-full relative transition-colors ${showBenchmark ? 'bg-cyan-600' : 'bg-slate-600'}`}>
                                                <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${showBenchmark ? 'left-4.5' : 'left-0.5'}`} />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-2 border-t border-white/5">
                                        <p className="text-[10px] text-slate-500 leading-relaxed italic">
                                            提示: 行业对标基于全量脱敏车队宏观均值计算，用于评估单车排放与能耗水平。
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                    </div>

                    {/* Full Screen Button */}
                    <button
                        onClick={toggleFullScreen}
                        className="p-2 rounded-lg border bg-slate-900/80 border-white/10 text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 hover:border-cyan-500/30 transition-all"
                        title={isFullScreen ? "退出全屏" : "全屏模式"}
                    >
                        {isFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
                    </button>

                    <div className="h-8 w-px bg-white/10 mx-1" />

                    {/* Exit Button */}
                    <button
                        onClick={() => {
                            if (document.fullscreenElement) {
                                document.exitFullscreen().catch(err => console.log(err));
                            }
                            localStorage.setItem('forceExpandMenu', 'business');
                            navigate('/');
                        }}
                        className="p-2 text-slate-400 hover:text-white hover:bg-red-500/20 hover:border-red-500/50 rounded-lg transition-colors border border-transparent/10"
                        title="返回工作台"
                    >
                        <LogOut size={20} className="transform rotate-180" />
                    </button>
                </div>
            </div>

            {/* Main Content Area - Fills remaining space with Scrollbar */}
            <div className="flex-1 min-h-0 relative overflow-y-auto pr-2 pb-4 custom-scrollbar">

                {/* TAB 1: 首页 - 炫酷仪表盘 */}
                {mainTab === 'overview' && (
                    <HomeView
                        onVehicleClick={navigateToVehicle}
                        onNavigate={(tab) => setMainTab(tab)}
                    />
                )}

                {/* TAB 2: 地图分析 - 全局分析 */}
                {mainTab === 'map' && (
                    <div className="h-full flex flex-col">
                        {/* Sub Navigation for 地图分析 */}
                        <div className="shrink-0 flex items-center justify-between mb-4">
                            <div className="flex gap-2">
                                <SubNavBtn active={mapSubTab === 'heatmap'} onClick={() => setMapSubTab('heatmap')} icon={Flame} label="NOX排放热力图" />
                                <SubNavBtn active={mapSubTab === 'stations'} onClick={() => setMapSubTab('stations')} icon={Fuel} label="黑加油站点" />
                                <SubNavBtn active={mapSubTab === 'exceedance'} onClick={() => setMapSubTab('exceedance')} icon={AlertTriangle} label="超标车分布" />
                            </div>
                            <button
                                onClick={() => { window.dispatchEvent(new CustomEvent('obd_refresh_map')); }}
                                className="h-8 px-4 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-400 rounded-lg text-xs font-bold transition-all flex items-center gap-2 border border-cyan-500/30"
                            >
                                <RefreshCw size={14} />
                                刷新
                            </button>
                        </div>
                        <div className="flex-1 min-h-0">
                            <TrajectoryView
                                vehicles={vehicles}
                                isGlobalMode={true}
                                globalModeType={mapSubTab}
                            />
                        </div>
                    </div>
                )}

                {/* TAB 3: 环保合规 */}
                {mainTab === 'compliance' && (
                    <div className="h-full flex flex-col">
                        {/* Sub Navigation for 环保合规 */}
                        <div className="shrink-0 flex items-center justify-between mb-4">
                            <div className="flex gap-2">
                                <SubNavBtn active={complianceSubTab === 'compliance'} onClick={() => setComplianceSubTab('compliance')} icon={AlertTriangle} label="NOX排放超标" />
                                <SubNavBtn active={complianceSubTab === 'anomalies'} onClick={() => setComplianceSubTab('anomalies')} icon={Zap} label="系统异常" />
                                <SubNavBtn active={complianceSubTab === 'dpf'} onClick={() => setComplianceSubTab('dpf')} icon={Thermometer} label="DPF预警" />
                                <SubNavBtn active={complianceSubTab === 'urea'} onClick={() => setComplianceSubTab('urea')} icon={Fuel} label="尿素异常行为" />
                                <SubNavBtn active={complianceSubTab === 'engine'} onClick={() => setComplianceSubTab('engine')} icon={Cpu} label="发动机疑似篡改" />
                            </div>
                            <button
                                onClick={() => {
                                    // We need to trigger fetchList/fetchData in child
                                    // For now, use a hacky way or just let the child handle internal refresh if we haven't exposed it yet
                                    window.dispatchEvent(new CustomEvent('obd_refresh_compliance'));
                                }}
                                className="h-8 px-4 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-400 rounded-lg text-xs font-bold transition-all flex items-center gap-2 border border-cyan-500/30 font-mono"
                            >
                                <RefreshCw size={14} />
                                刷新
                            </button>
                        </div>
                        <div className="flex-1 min-h-0">
                            <EnvironmentalRiskView
                                vehicles={vehicles}
                                onVehicleClick={navigateToVehicle}
                                activeTabOverride={complianceSubTab}
                            />
                        </div>
                    </div>
                )}

                {/* TAB 5: AI 智能诊断 - 独立视图 */}
                {mainTab === 'ai_diagnosis' && (
                    <div className="h-full flex flex-col animate-in fade-in zoom-in-95 duration-300">
                        <AIDashboardView />
                    </div>
                )}

                {/* TAB 4: 单车分析 - 需要选择车辆 */}
                {mainTab === 'vehicle' && (
                    <div className="h-full flex flex-col">
                        {/* Sub Navigation for 车辆分析 - with controls on right */}
                        <div className="shrink-0 flex items-center justify-between mb-4">
                            <div className="flex gap-2">
                                <SubNavBtn active={vehicleSubTab === 'data'} onClick={() => setVehicleSubTab('data')} icon={LayoutDashboard} label="数据概览" />
                                <SubNavBtn active={vehicleSubTab === 'ai'} onClick={() => setVehicleSubTab('ai')} icon={Brain} label="3D工况模型" />
                                <SubNavBtn active={vehicleSubTab === 'trace'} onClick={() => setVehicleSubTab('trace')} icon={Map} label="轨迹回放" />
                                <SubNavBtn active={vehicleSubTab === 'engineering'} onClick={() => setVehicleSubTab('engineering')} icon={Cpu} label="工况分析" />
                                <SubNavBtn active={vehicleSubTab === 'compare'} onClick={() => setVehicleSubTab('compare')} icon={GitCompareArrows} label="对比分析" />
                            </div>
                            {/* Right side controls */}
                            <div className="flex items-center gap-2">
                                {/* Trajectory View Controls */}
                                {vehicleSubTab === 'trace' && (
                                    <>
                                        {/* Animation Controls */}
                                        <div className="flex items-center gap-1 bg-slate-800 px-1.5 h-8 rounded-lg border border-white/10">
                                            <button
                                                onClick={() => trajectoryViewRef.current?.play()}
                                                className="p-1.5 hover:bg-slate-700 rounded text-cyan-400 transition-colors"
                                            >
                                                {trajectoryViewRef.current?.isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                                            </button>
                                            <button
                                                onClick={() => trajectoryViewRef.current?.reset()}
                                                className="p-1.5 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition-colors"
                                            >
                                                <RefreshCw size={12} />
                                            </button>
                                        </div>
                                        {/* Boundary Toggle */}
                                        <button
                                            onClick={() => trajectoryViewRef.current?.toggleBoundaries()}
                                            className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-bold transition-all border ${trajectoryViewRef.current?.showBoundaries
                                                ? 'bg-purple-500/20 text-purple-400 border-purple-500/40'
                                                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white hover:bg-slate-700'
                                                }`}
                                        >
                                            <Layers size={12} />
                                            区县边界
                                        </button>
                                        {/* Query Button */}
                                        <button
                                            onClick={() => trajectoryViewRef.current?.fetchTrajectory()}
                                            className="flex items-center gap-1.5 px-4 h-8 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-bold transition-all shadow-lg shadow-cyan-900/40"
                                        >
                                            <Navigation size={12} />
                                            查询
                                        </button>
                                    </>
                                )}
                                {/* Engineering View Controls */}
                                {vehicleSubTab === 'engineering' && (
                                    <button
                                        onClick={() => setEngineeringRefreshTrigger(prev => prev + 1)}
                                        className="px-4 h-8 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all shadow-lg shadow-indigo-900/20 flex items-center gap-2"
                                    >
                                        <RefreshCw size={12} />
                                        同步特性图
                                    </button>
                                )}
                                {/* VIN Selector */}
                                <div className="relative h-8">
                                    <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                                        <Truck size={12} className="text-cyan-500" />
                                    </div>
                                    <select
                                        className="bg-slate-900/80 h-full text-white pl-7 pr-6 rounded-lg border border-white/10 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 appearance-none font-mono tracking-wider outline-none text-xs hover:bg-slate-800 transition-colors"
                                        value={selectedVin}
                                        onChange={(e) => setSelectedVin(e.target.value)}
                                    >
                                        <option value="">选择车辆</option>
                                        {vehicles.map(vin => <option key={vin} value={vin}>{vin}</option>)}
                                    </select>
                                    <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={12} />
                                </div>
                            </div>
                        </div>

                        {/* Check if vehicle is selected */}
                        {!selectedVin ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center">
                                <Search size={64} className="text-slate-600 mb-4" />
                                <h3 className="text-xl font-bold text-slate-400 mb-2">请选择车辆</h3>
                                <p className="text-slate-500 text-sm">使用右上角的下拉菜单选择要分析的车辆</p>
                            </div>
                        ) : (
                            <div className="flex-1 min-h-0">
                                {vehicleSubTab === 'data' && <OverviewView />}
                                {vehicleSubTab === 'ai' && <AIDiagnosisView />}
                                {vehicleSubTab === 'trace' && <TrajectoryView ref={trajectoryViewRef} vehicles={vehicles} isGlobalMode={false} />}
                                {vehicleSubTab === 'engineering' && <EngineeringView refreshTrigger={engineeringRefreshTrigger} />}
                                {vehicleSubTab === 'compare' && <CompareView />}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Alert Center Overlay */}
            <AlertCenter isOpen={showAlertCenter} onClose={() => setShowAlertCenter(false)} />

            {/* Report Generator Overlay */}
            <ReportGenerator isOpen={showReportGenerator} onClose={() => setShowReportGenerator(false)} />
        </div >
    );
};

const OBDDashboard = () => {
    return (
        <OBDProvider>
            <DashboardContent />
        </OBDProvider>
    );
};

// UI Components
const NavTab = ({ active, onClick, icon: Icon, label, highlight }) => (
    <button
        onClick={onClick}
        className={`
            relative px-4 py-2.5 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 whitespace-nowrap
            ${active
                ? 'bg-gradient-to-br from-slate-800 to-slate-900 text-white border border-cyan-500/30 shadow-lg shadow-cyan-500/10'
                : 'bg-slate-900/50 text-slate-400 hover:text-white hover:bg-slate-800/80 border border-transparent hover:border-white/10'
            }
            ${highlight && active ? 'from-cyan-900/30 to-slate-900 border-cyan-400/40 shadow-cyan-400/20' : ''}
        `}
    >
        {active && <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-cyan-500/5 via-transparent to-cyan-500/5" />}
        <Icon size={16} className={active ? (highlight ? 'text-cyan-400' : 'text-cyan-300') : 'text-slate-500'} />
        <span className="relative">{label}</span>
    </button>
);

const SubNavBtn = ({ active, onClick, icon: Icon, label }) => (
    <button
        onClick={onClick}
        className={`
            h-8 px-4 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap border
            ${active
                ? 'bg-cyan-600 text-white border-cyan-500 shadow-lg shadow-cyan-900/40'
                : 'text-slate-400 hover:text-white hover:bg-white/5 border-transparent'
            }
        `}
    >
        <Icon size={14} />
        {label}
    </button>
);

export default OBDDashboard;
