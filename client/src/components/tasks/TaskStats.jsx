/**
 * TaskStats.jsx - 任务工时统计报表
 * 展示用户工时统计、状态分布和趋势图表
 */

import { useState, useEffect } from 'react';
import { tasksAPI } from '../../services/api';
import { Clock, Users, TrendingUp, CheckCircle, BarChart2, Download, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS = {
    pending: { bg: 'bg-gray-100', text: 'text-gray-600', label: '待处理' },
    in_progress: { bg: 'bg-blue-100', text: 'text-blue-600', label: '进行中' },
    submitted: { bg: 'bg-orange-100', text: 'text-orange-600', label: '待验收' },
    completed: { bg: 'bg-green-100', text: 'text-green-600', label: '已完成' },
    cancelled: { bg: 'bg-red-100', text: 'text-red-600', label: '已取消' }
};

export default function TaskStats() {
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState(null);
    const [dateRange, setDateRange] = useState({
        start: new Date(new Date().setDate(1)).toISOString().split('T')[0], // Month start
        end: new Date().toISOString().split('T')[0] // Today
    });

    useEffect(() => {
        loadStats();
    }, [dateRange]);

    const loadStats = async () => {
        try {
            setLoading(true);
            const res = await tasksAPI.getWorkHoursStats(dateRange);
            setStats(res.data?.data || null);
        } catch (error) {
            console.error('Load stats error:', error);
            toast.error('加载统计数据失败');
        } finally {
            setLoading(false);
        }
    };

    const exportCSV = () => {
        if (!stats?.byUser?.length) return;

        const headers = ['成员', '任务数', '完成数', '总工时(小时)', '平均进度'];
        const rows = stats.byUser.map(u => [
            u.user_name || '未知',
            u.task_count,
            u.completed_count,
            parseFloat(u.total_hours || 0).toFixed(1),
            `${parseFloat(u.avg_progress || 0).toFixed(1)}%`
        ]);

        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `工时统计_${dateRange.start}_${dateRange.end}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('已导出CSV');
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-500 border-t-transparent"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <BarChart2 size={20} className="text-purple-500" />
                    工时统计报表
                </h3>
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 text-sm">
                        <Calendar size={14} className="text-gray-400" />
                        <input
                            type="date"
                            value={dateRange.start}
                            onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                            className="px-2 py-1 border rounded-lg text-sm"
                        />
                        <span className="text-gray-400">至</span>
                        <input
                            type="date"
                            value={dateRange.end}
                            onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                            className="px-2 py-1 border rounded-lg text-sm"
                        />
                    </div>
                    <button
                        onClick={exportCSV}
                        className="px-3 py-1.5 bg-green-500 text-white rounded-lg hover:bg-green-600 flex items-center gap-1.5 text-sm"
                    >
                        <Download size={14} />
                        导出
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-gradient-to-br from-blue-500 to-cyan-500 rounded-2xl p-5 text-white">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-white/20 rounded-xl">
                            <CheckCircle size={24} />
                        </div>
                        <div>
                            <p className="text-white/80 text-sm">总任务数</p>
                            <p className="text-2xl font-bold">{stats?.summary?.totalTasks || 0}</p>
                        </div>
                    </div>
                </div>
                <div className="bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl p-5 text-white">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-white/20 rounded-xl">
                            <Clock size={24} />
                        </div>
                        <div>
                            <p className="text-white/80 text-sm">总工时</p>
                            <p className="text-2xl font-bold">{(stats?.summary?.totalHours || 0).toFixed(1)}h</p>
                        </div>
                    </div>
                </div>
                <div className="bg-gradient-to-br from-green-500 to-emerald-500 rounded-2xl p-5 text-white">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-white/20 rounded-xl">
                            <TrendingUp size={24} />
                        </div>
                        <div>
                            <p className="text-white/80 text-sm">平均进度</p>
                            <p className="text-2xl font-bold">{(stats?.summary?.avgProgress || 0).toFixed(1)}%</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* User Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-4 border-b bg-gray-50">
                    <h4 className="font-medium text-gray-900 flex items-center gap-2">
                        <Users size={16} />
                        成员工时明细
                    </h4>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">成员</th>
                                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500">任务数</th>
                                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500">已完成</th>
                                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500">总工时</th>
                                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500">平均进度</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">进度条</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {stats?.byUser?.length > 0 ? stats.byUser.map((user, idx) => (
                                <tr key={user.user_id || idx} className="hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center text-purple-600 font-medium text-sm">
                                                {user.user_name?.[0] || '?'}
                                            </div>
                                            <span className="font-medium text-gray-900">{user.user_name || '未知'}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-center text-sm text-gray-700">{user.task_count}</td>
                                    <td className="px-4 py-3 text-center">
                                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                                            {user.completed_count}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-center text-sm font-medium text-gray-900">
                                        {parseFloat(user.total_hours || 0).toFixed(1)}h
                                    </td>
                                    <td className="px-4 py-3 text-center text-sm text-gray-700">
                                        {parseFloat(user.avg_progress || 0).toFixed(1)}%
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full"
                                                style={{ width: `${Math.min(100, parseFloat(user.avg_progress || 0))}%` }}
                                            />
                                        </div>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="px-4 py-8 text-center text-gray-400">暂无数据</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Status Distribution */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h4 className="font-medium text-gray-900 mb-4">任务状态分布</h4>
                <div className="flex gap-4">
                    {stats?.byStatus?.map(s => (
                        <div key={s.status} className={`flex-1 p-4 rounded-xl ${STATUS_COLORS[s.status]?.bg}`}>
                            <p className={`text-sm ${STATUS_COLORS[s.status]?.text}`}>{STATUS_COLORS[s.status]?.label || s.status}</p>
                            <p className="text-2xl font-bold text-gray-900">{s.count}</p>
                            <p className="text-xs text-gray-500">{parseFloat(s.hours || 0).toFixed(1)}h</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
