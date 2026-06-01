import React, { useState, useEffect } from 'react';
import { Bot, Brain, Sparkles, Activity, AlertCircle, CheckCircle, Truck, Search, ChevronRight, FileText, Download, Share2, History } from 'lucide-react';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';

const AIDashboardView = () => {
    const { vehicles, selectedVin, setSelectedVin } = useOBD();
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(false);
    const [report, setReport] = useState(null);
    const [diagnosisHistory, setDiagnosisHistory] = useState([]); // Mock history for now

    // Filter vehicles
    const filteredVehicles = vehicles.filter(v =>
        (v.vin || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.plate || '').includes(searchTerm)
    );

    const handleDiagnose = async () => {
        if (!selectedVin) return;
        setLoading(true);
        setReport(null);
        try {
            const res = await api.post('/obd/diagnose', { vin: selectedVin });
            if (res.data.success) {
                setReport(res.data.report);
                // Add to transient history
                setDiagnosisHistory(prev => [{
                    time: new Date(),
                    vin: selectedVin,
                    score: res.data.report.score,
                    status: res.data.report.status
                }, ...prev]);
            } else {
                setReport({ error: 'Diagnosis failed' });
            }
        } catch (e) {
            console.error(e);
            setReport({ error: '无法连接智能诊断服务' });
        } finally {
            setLoading(false);
        }
    };

    // Effect: clear report when changing VIN
    useEffect(() => {
        setReport(null);
    }, [selectedVin]);

    return (
        <div className="flex h-full gap-4">
            {/* Left Sidebar: Vehicle Selection */}
            <div className="w-80 bg-slate-900/50 rounded-xl border border-white/10 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-white/10 bg-gradient-to-r from-indigo-900/20 to-transparent">
                    <h3 className="text-indigo-300 font-bold flex items-center gap-2 mb-3">
                        <Truck size={18} />
                        车辆列表
                    </h3>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
                        <input
                            type="text"
                            placeholder="搜索车牌或VIN..."
                            className="w-full bg-slate-800 border-none rounded-lg py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-600 focus:ring-1 focus:ring-indigo-500"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                    {filteredVehicles.slice(0, 50).map(vehicle => (
                        <button
                            key={vehicle.vin}
                            onClick={() => setSelectedVin(vehicle.vin)}
                            className={`w-full flex items-center justify-between p-3 rounded-lg text-left transition-all ${selectedVin === vehicle.vin
                                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50'
                                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                                }`}
                        >
                            <div>
                                <div className="font-mono font-bold text-xs">{vehicle.plate || '未上牌'}</div>
                                <div className="text-[10px] opacity-60 truncate max-w-[120px]">{vehicle.vin}</div>
                            </div>
                            {selectedVin === vehicle.vin && <ChevronRight size={14} />}
                        </button>
                    ))}
                </div>
            </div>

            {/* Main Content: Diagnosis Panel */}
            <div className="flex-1 bg-slate-900/50 rounded-xl border border-white/10 flex flex-col relative overflow-hidden">
                {/* Background Decor */}
                <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 blur-[100px] rounded-full pointer-events-none -mr-20 -mt-20"></div>

                {!selectedVin ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                        <Truck size={64} className="mb-4 opacity-20" />
                        <p>请从左侧选择一辆车进行智能诊断</p>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col h-full">
                        {/* Header Area */}
                        <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5 backdrop-blur-sm z-10">
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-indigo-500/20 rounded-xl border border-indigo-500/30">
                                    <Bot size={24} className="text-indigo-400" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                        AI 体检报告
                                        <span className="px-2 py-0.5 rounded text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/20">AGENT ACTIVE</span>
                                    </h2>
                                    <p className="text-slate-400 text-xs mt-1 font-mono">Target: {selectedVin}</p>
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <button className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 disabled:opacity-50" disabled>
                                    <History size={14} /> 历史记录
                                </button>
                                <button
                                    onClick={handleDiagnose}
                                    disabled={loading}
                                    className="px-6 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-lg text-xs font-bold transition-all shadow-lg hover:shadow-indigo-500/25 flex items-center gap-2 disabled:opacity-70 disabled:cursor-wait"
                                >
                                    {loading ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                                    {loading ? '正在分析数据...' : '开始深度诊断'}
                                </button>
                            </div>
                        </div>

                        {/* Content Area */}
                        <div className="flex-1 overflow-y-auto p-8 relative z-0">
                            {loading ? (
                                <div className="flex flex-col items-center justify-center h-full space-y-8 animate-in fade-in duration-500">
                                    <div className="relative w-32 h-32">
                                        <div className="absolute inset-0 border-4 border-indigo-500/30 rounded-full"></div>
                                        <div className="absolute inset-0 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <Brain className="text-indigo-400 animate-pulse" size={48} />
                                        </div>
                                    </div>
                                    <div className="space-y-2 text-center">
                                        <h3 className="text-lg font-bold text-white">AI 正在思考...</h3>
                                        <div className="flex flex-col gap-1 text-slate-400 text-sm">
                                            <span className="animate-pulse delay-75">• 聚合最近7天行车数据</span>
                                            <span className="animate-pulse delay-150">• 比对国六排放法规库</span>
                                            <span className="animate-pulse delay-300">• 模拟故障推演</span>
                                            <span className="animate-pulse delay-500">• 生成维修建议方案</span>
                                        </div>
                                    </div>
                                </div>
                            ) : report ? (
                                <div className="max-w-5xl mx-auto space-y-6 animate-in slide-in-from-bottom-8 duration-500">
                                    {/* 1. Score Card */}
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                        <div className="md:col-span-1 bg-gradient-to-br from-indigo-900/80 to-slate-900 p-6 rounded-2xl border border-indigo-500/30 flex flex-col items-center justify-center text-center shadow-2xl">
                                            <div className="text-indigo-200 text-sm font-bold uppercase tracking-widest mb-2">健康评分</div>
                                            <div className="relative">
                                                <span className="text-6xl font-black text-white">{report.score || 0}</span>
                                                <span className="absolute -top-2 -right-6 text-xl text-indigo-400 font-bold">{report.score >= 80 ? 'A' : report.score >= 60 ? 'B' : 'C'}</span>
                                            </div>
                                            <div className={`mt-4 px-3 py-1 rounded-full text-xs font-bold ${report.score >= 80 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                                                report.score >= 60 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                                                    'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                                }`}>
                                                {report.status}
                                            </div>
                                        </div>

                                        <div className="md:col-span-3 bg-white/5 p-6 rounded-2xl border border-white/10 flex flex-col justify-center">
                                            <h3 className="text-indigo-300 font-bold mb-2 flex items-center gap-2">
                                                <FileText size={18} /> 诊断摘要
                                            </h3>
                                            <p className="text-lg text-slate-200 leading-relaxed font-light">
                                                {report.summary}
                                            </p>
                                        </div>
                                    </div>

                                    {/* 2. Detailed Analysis */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="bg-slate-800/50 p-6 rounded-2xl border border-white/5 hover:border-indigo-500/30 transition-colors">
                                            <h3 className="text-indigo-300 font-bold mb-6 flex items-center gap-2 border-b border-white/5 pb-4">
                                                <Activity size={18} /> 深度分析详情
                                            </h3>
                                            <ul className="space-y-4">
                                                {report.analysis?.map((item, idx) => (
                                                    <li key={idx} className="flex gap-4">
                                                        <div className="shrink-0 mt-1 w-6 h-6 rounded-full bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30 text-indigo-400 text-xs font-bold">
                                                            {idx + 1}
                                                        </div>
                                                        <p className="text-slate-300 text-sm leading-relaxed">{item}</p>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        <div className="bg-slate-800/50 p-6 rounded-2xl border border-white/5 hover:border-emerald-500/30 transition-colors">
                                            <h3 className="text-emerald-300 font-bold mb-6 flex items-center gap-2 border-b border-white/5 pb-4">
                                                <CheckCircle size={18} /> 专家维修建议
                                            </h3>
                                            <ul className="space-y-4">
                                                {report.suggestions?.map((item, idx) => (
                                                    <li key={idx} className="flex gap-4 group">
                                                        <div className="shrink-0 mt-1 w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                                                            <CheckCircle size={12} />
                                                        </div>
                                                        <p className="text-slate-300 text-sm leading-relaxed group-hover:text-white transition-colors">{item}</p>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>

                                    {/* Footer Actions */}
                                    <div className="flex justify-end gap-4 pt-6 mt-6 border-t border-white/10">
                                        <button className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors text-sm">
                                            <Share2 size={16} /> 分享报告
                                        </button>
                                        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors text-sm font-bold shadow-lg shadow-indigo-900/50">
                                            <Download size={16} /> 导出 PDF 报告
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center h-full text-slate-600 space-y-4">
                                    <Bot size={48} className="opacity-20" />
                                    <p>点击上方“开始深度诊断”启动 AI 分析引擎</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AIDashboardView;
