import { useState, useEffect } from 'react';
import { Search, Loader2, FileText, User, Clock, Filter, RefreshCcw, Eye, Edit2, Trash2, Plus, Download } from 'lucide-react';
import { websiteAPI } from '../../../services/api';
import toast from 'react-hot-toast';
import Pagination from '../../../components/common/Pagination';

/**
 * 网站操作日志
 * 记录和查询网站内容的修改历史
 */
export default function WebsiteLogs() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    // 筛选条件
    const [filterType, setFilterType] = useState('');
    const [filterAction, setFilterAction] = useState('');

    const contentTypes = [
        { id: '', label: '全部类型' },
        { id: 'banner', label: '轮播图' },
        { id: 'news', label: '新闻资讯' },
        { id: 'disclosure', label: '信息公示' },
        { id: 'page', label: '页面内容' },
    ];

    const actions = [
        { id: '', label: '全部操作' },
        { id: 'create', label: '创建', color: 'bg-green-100 text-green-700' },
        { id: 'update', label: '更新', color: 'bg-blue-100 text-blue-700' },
        { id: 'delete', label: '删除', color: 'bg-red-100 text-red-700' },
    ];

    useEffect(() => {
        fetchLogs();
    }, [page, filterType, filterAction]);

    const fetchLogs = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getLogs({
                module: filterType || undefined,
                action: filterAction || undefined,
                page,
                limit: 50
            });
            if (res.data && res.data.data) {
                setLogs(res.data.data);
                setTotal(res.data.total || 0);
                setTotalPages(res.data.totalPages || 1);
            } else {
                setLogs([]);
                setTotal(0);
                setTotalPages(1);
            }
        } catch (err) {
            console.error('获取日志失败:', err);
            // 如果API不可用，显示空状态
            setLogs([]);
            setTotal(0);
            toast.error('获取日志失败');
        } finally {
            setLoading(false);
        }
    };

    const getActionBadge = (action) => {
        const actionItem = actions.find(a => a.id === action);
        return actionItem?.color || 'bg-slate-100 text-slate-600';
    };

    const getActionLabel = (action) => {
        const actionItem = actions.find(a => a.id === action);
        return actionItem?.label || action;
    };

    const getTypeLabel = (module) => {
        const typeItem = contentTypes.find(t => t.id === module);
        return typeItem?.label || module || '-';
    };

    // 格式化时间
    const formatTime = (dateStr) => {
        if (!dateStr) return '-';
        try {
            return new Date(dateStr).toLocaleString('zh-CN');
        } catch {
            return dateStr;
        }
    };

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <FileText className="text-purple-600" />
                        操作日志
                    </h1>
                    <p className="text-slate-500">查看网站内容的修改历史记录</p>
                </div>
                <button
                    onClick={fetchLogs}
                    className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                    <RefreshCcw size={18} />
                    刷新
                </button>
            </div>

            {/* 筛选栏 */}
            <div className="flex items-center gap-4 mb-4">
                <select
                    value={filterType}
                    onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
                    className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none bg-white"
                >
                    {contentTypes.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
                <select
                    value={filterAction}
                    onChange={(e) => { setFilterAction(e.target.value); setPage(1); }}
                    className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none bg-white"
                >
                    {actions.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                </select>
            </div>

            {/* 日志列表 */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                {loading ? (
                    <div className="flex justify-center py-12">
                        <Loader2 className="animate-spin text-purple-600" size={32} />
                    </div>
                ) : logs.length === 0 ? (
                    <div className="text-center py-12 text-slate-400">暂无日志记录</div>
                ) : (
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-600 text-sm border-b">
                            <tr>
                                <th className="p-4 font-semibold w-24">操作</th>
                                <th className="p-4 font-semibold w-28">类型</th>
                                <th className="p-4 font-semibold">内容</th>
                                <th className="p-4 font-semibold w-28">操作人</th>
                                <th className="p-4 font-semibold w-40">时间</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {logs.map(log => (
                                <tr key={log.id} className="hover:bg-slate-50">
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${getActionBadge(log.action)}`}>
                                            {getActionLabel(log.action)}
                                        </span>
                                    </td>
                                    <td className="p-4 text-sm text-slate-600">{getTypeLabel(log.module)}</td>
                                    <td className="p-4">
                                        <div className="font-medium text-slate-800">{log.target_title || '-'}</div>
                                        <div className="text-xs text-slate-400">{log.changes || ''}</div>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2 text-sm text-slate-600">
                                            <User size={14} />
                                            {log.user_name || '-'}
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2 text-sm text-slate-500">
                                            <Clock size={14} />
                                            {formatTime(log.created_at)}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}

                {!loading && totalPages > 0 && (
                    <Pagination
                        page={page}
                        totalPages={totalPages}
                        total={total}
                        onPageChange={setPage}
                        showTotal
                    />
                )}
            </div>

            <div className="mt-6 p-4 bg-purple-50 rounded-xl border border-purple-100">
                <p className="text-sm text-purple-700">
                    <strong>说明：</strong>请先执行 <code className="bg-purple-100 px-1 rounded">migrate_website_enterprise.sql</code> 创建日志表后方可查看日志记录。
                </p>
            </div>
        </div>
    );
}
