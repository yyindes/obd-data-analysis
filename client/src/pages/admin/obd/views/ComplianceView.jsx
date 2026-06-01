import React, { useState, useEffect } from 'react';
import { AlertTriangle, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';

const ComplianceView = () => {
    const { config } = useOBD();
    const [dateRange, setDateRange] = useState({
        start: `${config.analysisYear}-01-01`,
        end: `${config.analysisYear}-12-31`
    });
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const pageSize = 20;

    // Sync with global year config whenever it changes
    useEffect(() => {
        setDateRange({
            start: `${config.analysisYear}-01-01`,
            end: `${config.analysisYear}-12-31`
        });
    }, [config.analysisYear]);

    useEffect(() => {
        setPage(1);
        fetchList(1);
    }, [dateRange, config.analysisYear]);

    const fetchList = async (targetPage = page) => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                startDate: dateRange.start,
                endDate: dateRange.end,
                year: config.analysisYear,
                page: targetPage,
                pageSize: pageSize
            });
            const res = await api.get(`/obd/compliance?${params.toString()}`);
            const result = res.data;

            if (result.data && result.total !== undefined) {
                setList(result.data);
                setTotal(result.total);
            } else {
                setList(Array.isArray(result) ? result : []);
                setTotal(Array.isArray(result) ? result.length : 0);
            }
        } catch (error) {
            console.error(error);
            toast.error('预警名单获取失败');
        } finally {
            setLoading(false);
        }
    };

    const totalPages = Math.ceil(total / pageSize);

    const getRiskLevel = (item) => {
        if (item.avg_nox > 900 || item.exceed_count > 100) return { label: '高风险', color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' };
        return { label: '中风险', color: 'text-orange-500 bg-orange-500/10 border-orange-500/20' };
    };

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-slate-900/50 p-4 rounded-xl border border-white/10 flex flex-wrap gap-4 items-center justify-between">
                <div className="flex items-center gap-2">
                    <AlertTriangle size={18} className="text-rose-500" />
                    <span className="font-bold text-sm text-rose-100">超标排放预警名单</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">TOP 100</span>
                </div>

                <div className="flex items-center gap-2">
                    <input type="date" value={dateRange.start} onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))} className="bg-slate-800 text-white rounded-lg border border-slate-700 text-xs px-2 py-1.5 focus:border-cyan-500 focus:outline-none font-mono" />
                    <span className="text-slate-600">-</span>
                    <input type="date" value={dateRange.end} onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))} className="bg-slate-800 text-white rounded-lg border border-slate-700 text-xs px-2 py-1.5 focus:border-cyan-500 focus:outline-none font-mono" />
                    <button onClick={fetchList} className="ml-2 px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-2">
                        <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                        筛选
                    </button>
                </div>
            </div>

            <div className="bg-slate-900 border border-white/10 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-800/50 text-slate-400 font-mono text-xs uppercase">
                        <tr>
                            <th className="p-4">车架号 (VIN)</th>
                            <th className="p-4">风险等级</th>
                            <th className="p-4">平均 NOx (ppm)</th>
                            <th className="p-4">峰值 NOx (ppm)</th>
                            <th className="p-4">超标次数</th>
                            <th className="p-4">最后活跃</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                        {loading ? (
                            <tr><td colSpan="6" className="p-8 text-center text-slate-500">加载中...</td></tr>
                        ) : list.length === 0 ? (
                            <tr><td colSpan="6" className="p-8 text-center text-slate-500">无高风险车辆</td></tr>
                        ) : list.map((item, idx) => {
                            const risk = getRiskLevel(item);
                            return (
                                <tr key={idx} className="hover:bg-cyan-500/5 transition-colors">
                                    <td className="p-4 font-mono text-cyan-400">{item.vin}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-bold border ${risk.color}`}>
                                            {risk.label}
                                        </span>
                                    </td>
                                    <td className="p-4 font-mono">{parseFloat(item.avg_nox || 0).toFixed(2)}</td>
                                    <td className="p-4 font-mono text-slate-400">{parseFloat(item.max_nox || 0).toFixed(2)}</td>
                                    <td className="p-4 font-mono text-rose-400 font-bold">{item.exceed_count}</td>
                                    <td className="p-4 font-mono text-xs text-slate-500">{item.last_seen}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>

                {/* Pagination Footer */}
                {!loading && total > 0 && (
                    <div className="p-4 bg-slate-800/30 border-t border-white/5 flex items-center justify-between">
                        <div className="text-xs text-slate-500">
                            共 <span className="text-cyan-400 font-bold">{total}</span> 条记录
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
                                className="p-2 rounded bg-slate-800 border border-white/5 text-slate-400 disabled:opacity-30"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span className="text-xs font-mono text-slate-400 px-2">
                                {page} / {totalPages}
                            </span>
                            <button
                                onClick={() => {
                                    if (page < totalPages) {
                                        setPage(page + 1);
                                        fetchList(page + 1);
                                    }
                                }}
                                disabled={page === totalPages}
                                className="p-2 rounded bg-slate-800 border border-white/5 text-slate-400 disabled:opacity-30"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ComplianceView;
