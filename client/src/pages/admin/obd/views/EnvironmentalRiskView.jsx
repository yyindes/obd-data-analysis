import React, { useState, useEffect } from 'react';
import { AlertTriangle, RefreshCw, Zap, Thermometer, Calendar, ChevronLeft, ChevronRight, Droplets, Settings2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';

const EnvironmentalRiskView = ({ vehicles, viewMode, setViewMode, onVehicleClick, activeTabOverride }) => {
    const { config } = useOBD();
    const [activeTab, setActiveTab] = useState(activeTabOverride || 'compliance'); // compliance, anomalies, dpf, urea, engine
    const [dateRange, setDateRange] = useState({
        start: `${config.analysisYear}-01-01`,
        end: `${config.analysisYear}-12-31`
    });
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const pageSize = 15;

    // Sync with prop
    useEffect(() => {
        if (activeTabOverride) setActiveTab(activeTabOverride);
    }, [activeTabOverride]);

    // Global refresh listener
    useEffect(() => {
        const handleRefresh = () => fetchList();
        window.addEventListener('obd_refresh_compliance', handleRefresh);
        return () => window.removeEventListener('obd_refresh_compliance', handleRefresh);
    }, [activeTab, dateRange]);

    useEffect(() => {
        setPage(1); // Reset page on tab or date change
        fetchList(1);
    }, [dateRange, activeTab]);

    // Sync with global config year
    useEffect(() => {
        setDateRange({
            start: `${config.analysisYear}-01-01`,
            end: `${config.analysisYear}-12-31`
        });
    }, [config.analysisYear]);

    const fetchList = async (targetPage = page) => {
        setLoading(true);
        try {
            const token = localStorage.getItem('obd_token');
            let endpoint = '/obd/compliance';
            if (activeTab === 'anomalies') endpoint = '/obd/environmental/anomalies';
            if (activeTab === 'dpf') endpoint = '/obd/environmental/dpf';
            if (activeTab === 'urea') endpoint = '/obd/environmental/urea';
            if (activeTab === 'engine') endpoint = '/obd/environmental/engine';

            const params = new URLSearchParams({
                startDate: dateRange.start,
                endDate: dateRange.end,
                page: targetPage,
                pageSize: pageSize
            });
            if (config?.analysisYear) {
                params.append('year', config.analysisYear);
            }

            const res = await api.get(`${endpoint}?${params.toString()}`);
            const result = res.data;

            // Handle both legacy and paginated response
            if (result.data && result.total !== undefined) {
                setList(result.data);
                setTotal(result.total);
            } else {
                setList(Array.isArray(result) ? result : []);
                setTotal(Array.isArray(result) ? result.length : 0);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const totalPages = Math.ceil(total / pageSize);

    // GB17691-2018 风险等级评估
    const getRiskLevel = (item) => {
        // 使用后端返回的风险等级（基于国六标准算法）
        if (item.riskLevel) {
            const riskMap = {
                CRITICAL: { label: '严重超标 (CRITICAL)', color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' },
                HIGH: { label: '高风险 (High Risk)', color: 'text-red-500 bg-red-500/10 border-red-500/20' },
                MEDIUM: { label: '中风险 (Medium)', color: 'text-orange-500 bg-orange-500/10 border-orange-500/20' },
                WARNING: { label: '预警 (Warning)', color: 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20' },
                NORMAL: { label: '正常 (Normal)', color: 'text-green-500 bg-green-500/10 border-green-500/20' }
            };
            return riskMap[item.riskLevel.code] || riskMap.NORMAL;
        }

        // 前端备用评估（基于 GB17691-2018 500ppm 标准）
        if (activeTab === 'compliance') {
            if (item.avg_nox > 700 || (item.exceed_count / item.total_points) > 0.3)
                return { label: '严重超标 (CRITICAL)', color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' };
            if (item.avg_nox > 500 || (item.exceed_count / item.total_points) > 0.15)
                return { label: '高风险 (High Risk)', color: 'text-red-500 bg-red-500/10 border-red-500/20' };
            return { label: '中风险 (Medium)', color: 'text-orange-500 bg-orange-500/10 border-orange-500/20' };
        }
        if (activeTab === 'anomalies') {
            if (item.efficiency < 10) return { label: '严重故障 (CRITICAL)', color: 'text-red-500 bg-red-500/10 border-red-500/20' };
            return { label: '疑似异常 (Suspicious)', color: 'text-amber-500 bg-amber-500/10 border-amber-500/20' };
        }
        if (activeTab === 'dpf') {
            if (item.max_pressure > 45) return { label: '堵塞风险 (CRITICAL)', color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' };
            if (item.max_pressure > 30) return { label: '需再生 (Needs Regen)', color: 'text-orange-500 bg-orange-500/10 border-orange-500/20' };
            return { label: '警告 (Warning)', color: 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20' };
        }
        if (activeTab === 'urea') {
            return { label: '尿素异常', color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' };
        }
        if (activeTab === 'engine') {
            return { label: '疑似篡改', color: 'text-amber-600 bg-amber-600/10 border-amber-600/20' };
        }
        return { label: '正常', color: 'text-slate-500' };
    };

    return (
        <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-4 duration-500 px-1">
            {/* Removed internal title/controls - navigation handled by parent dashboard */}

            {/* Main Table Container - Flex layout for fixed footer */}
            <div className="flex-1 flex flex-col bg-slate-900 border border-white/10 rounded-2xl overflow-hidden min-h-0">
                {/* Scrollable Table Area */}
                <div className="flex-1 overflow-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-800/50 text-slate-400 font-mono text-xs uppercase">
                            <tr>
                                <th className="p-4">车架号 (VIN)</th>
                                <th className="p-4">当前状态</th>
                                {activeTab === 'compliance' && (
                                    <>
                                        <th className="p-4">平均 NOx (ppm)</th>
                                        <th className="p-4">最大 NOx (ppm)</th>
                                        <th className="p-4">超标次数</th>
                                    </>
                                )}
                                {activeTab === 'anomalies' && (
                                    <>
                                        <th className="p-4">SCR 转化效率</th>
                                        <th className="p-4">平均 NOx (入口 &rarr; 出口)</th>
                                        <th className="p-4">低效事件数</th>
                                    </>
                                )}
                                {activeTab === 'dpf' && (
                                    <>
                                        <th className="p-4">最大压差 (kPa)</th>
                                        <th className="p-4">平均压差</th>
                                        <th className="p-4">告警个数</th>
                                    </>
                                )}
                                {activeTab === 'urea' && (
                                    <>
                                        <th className="p-4">平均液位 (%)</th>
                                        <th className="p-4">最低液位</th>
                                        <th className="p-4">液位跨度</th>
                                    </>
                                )}
                                {activeTab === 'engine' && (
                                    <>
                                        <th className="p-4">速度/转速不匹配点数</th>
                                        <th className="p-4">数据总量</th>
                                        <th className="p-4">疑似篡改概率</th>
                                    </>
                                )}
                                <th className="p-4">最近活跃时间</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800 text-slate-300">
                            {loading ? (
                                <tr><td colSpan="8" className="p-8 text-center text-slate-500">数据加载中...</td></tr>
                            ) : list.length === 0 ? (
                                <tr><td colSpan="8" className="p-8 text-center text-slate-500">该时间段内无风险记录。</td></tr>
                            ) : list.map((item, idx) => {
                                const risk = getRiskLevel(item);
                                return (
                                    <tr
                                        key={idx}
                                        className="hover:bg-cyan-500/5 transition-colors cursor-pointer"
                                        onClick={() => onVehicleClick?.(item.vin)}
                                    >
                                        <td className="p-4 font-mono text-cyan-400">{item.vin}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded text-xs font-bold border ${risk.color}`}>
                                                {risk.label}
                                            </span>
                                        </td>

                                        {/* Compliance Columns */}
                                        {activeTab === 'compliance' && (
                                            <>
                                                <td className="p-4 font-mono">{parseFloat(item.avg_nox || 0).toFixed(2)}</td>
                                                <td className="p-4 font-mono text-slate-400">{parseFloat(item.max_nox || 0).toFixed(2)}</td>
                                                <td className="p-4 font-mono text-rose-400 font-bold">{item.exceed_count}</td>
                                            </>
                                        )}

                                        {/* Anomalies Columns */}
                                        {activeTab === 'anomalies' && (
                                            <>
                                                <td className="p-4 font-mono text-rose-400 font-bold">{parseFloat(item.efficiency || 0).toFixed(2)}%</td>
                                                <td className="p-4 font-mono text-slate-400">{parseFloat(item.avg_nox_in || 0).toFixed(2)} → {parseFloat(item.avg_nox_out || 0).toFixed(2)}</td>
                                                <td className="p-4 font-mono">{item.events}</td>
                                            </>
                                        )}

                                        {/* DPF Columns */}
                                        {activeTab === 'dpf' && (
                                            <>
                                                <td className="p-4 font-mono text-purple-400 font-bold">{parseFloat(item.max_pressure || 0).toFixed(2)}</td>
                                                <td className="p-4 font-mono text-slate-400">{parseFloat(item.avg_pressure || 0).toFixed(2)}</td>
                                                <td className="p-4 font-mono">{item.high_pressure_events}</td>
                                            </>
                                        )}

                                        {/* Urea Columns */}
                                        {activeTab === 'urea' && (
                                            <>
                                                <td className="p-4 font-mono text-indigo-400">{parseFloat(item.avg_level || 0).toFixed(1)}%</td>
                                                <td className="p-4 font-mono text-rose-400">{parseFloat(item.min_level || 0).toFixed(1)}%</td>
                                                <td className="p-4 font-mono text-slate-400">{parseFloat(item.samples || 0)}</td>
                                            </>
                                        )}

                                        {/* Engine Columns */}
                                        {activeTab === 'engine' && (
                                            <>
                                                <td className="p-4 font-mono text-rose-500 font-bold">{item.speed_mismatch}</td>
                                                <td className="p-4 font-mono text-slate-500">{item.total_points}</td>
                                                <td className="p-4 font-mono text-amber-500">{(item.speed_mismatch / item.total_points * 100).toFixed(2)}%</td>
                                            </>
                                        )}

                                        <td className="p-4 font-mono text-xs text-slate-500">{item.last_seen ? item.last_seen.replace('T', ' ').substring(0, 19) : '-'}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                {!loading && total > 0 && (
                    <div className="shrink-0 p-4 bg-slate-800/30 border-t border-white/5 flex flex-col items-center gap-2">
                        <div className="text-xs text-slate-500">
                            显示第 <span className="text-slate-300">{(page - 1) * pageSize + 1}</span> 至 <span className="text-slate-300">{Math.min(page * pageSize, total)}</span> 条记录，共 <span className="text-cyan-400 font-bold">{total}</span> 条
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => {
                                    if (page > 1) {
                                        setPage(page - 1);
                                        fetchList(page - 1);
                                    }
                                }}
                                disabled={page === 1}
                                className="p-2 rounded-lg border border-white/10 text-slate-400 hover:bg-white/5 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                            >
                                <ChevronLeft size={16} />
                            </button>

                            <div className="flex items-center gap-1">
                                {[...Array(Math.min(5, totalPages))].map((_, i) => {
                                    // Simple pagination logic: show first 5 pages or current around
                                    let pageNum = i + 1;
                                    if (totalPages > 5 && page > 3) {
                                        pageNum = page - 3 + i;
                                        if (pageNum + (5 - i) > totalPages) pageNum = totalPages - 4 + i;
                                    }
                                    if (pageNum <= 0 || pageNum > totalPages) return null;

                                    return (
                                        <button
                                            key={pageNum}
                                            onClick={() => {
                                                setPage(pageNum);
                                                fetchList(pageNum);
                                            }}
                                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono transition-all ${page === pageNum
                                                ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/20'
                                                : 'text-slate-500 hover:bg-white/5'
                                                }`}
                                        >
                                            {pageNum}
                                        </button>
                                    );
                                })}
                                {totalPages > 5 && page < totalPages - 2 && (
                                    <>
                                        <span className="text-slate-600 px-1">...</span>
                                        <button
                                            onClick={() => {
                                                setPage(totalPages);
                                                fetchList(totalPages);
                                            }}
                                            className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono text-slate-500 hover:bg-white/5"
                                        >
                                            {totalPages}
                                        </button>
                                    </>
                                )}
                            </div>

                            <button
                                onClick={() => {
                                    if (page < totalPages) {
                                        setPage(page + 1);
                                        fetchList(page + 1);
                                    }
                                }}
                                disabled={page === totalPages}
                                className="p-2 rounded-lg border border-white/10 text-slate-400 hover:bg-white/5 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EnvironmentalRiskView;
