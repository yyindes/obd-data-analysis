import { useState, useEffect } from 'react';
import { workflowAPI } from '../../services/api';
import {
    BarChart3, Activity, Users, Clock, Timer,
    TrendingUp, AlertTriangle, ArrowUpRight, ArrowDownRight,
    TrendingDown, CheckCircle, Search, Zap
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function WorkflowStats() {
    const [performance, setPerformance] = useState([]);
    const [userLoad, setUserLoad] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('performance');

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            setLoading(true);
            const [perfRes, loadRes] = await Promise.all([
                workflowAPI.getPerformanceStats(),
                workflowAPI.getUserLoadStats()
            ]);
            setPerformance(perfRes.data || []);
            setUserLoad(loadRes.data || []);
        } catch (error) {
            console.error('Fetch stats error:', error);
            toast.error('获取统计数据失败');
        } finally {
            setLoading(false);
        }
    };

    if (loading) return (
        <div className="flex items-center justify-center min-h-[400px]">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
        </div>
    );

    const totalCompleted = performance.reduce((acc, curr) => acc + parseInt(curr.completed_count), 0);
    const avgDurationOverall = performance.length > 0
        ? (performance.reduce((acc, curr) => acc + parseFloat(curr.avg_duration_hours), 0) / performance.length).toFixed(1)
        : 0;

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Top Stat Overview */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                        <div className="p-2 bg-blue-50 rounded-lg">
                            <CheckCircle className="w-5 h-5 text-blue-600" />
                        </div>
                        <span className="flex items-center text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded-full">
                            <TrendingUp className="w-3 h-3 mr-1" />
                            12%
                        </span>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">{totalCompleted}</div>
                    <div className="text-sm text-gray-500">累计完成流程</div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                        <div className="p-2 bg-orange-50 rounded-lg">
                            <Timer className="w-5 h-5 text-orange-600" />
                        </div>
                        <span className="flex items-center text-xs font-medium text-red-600 bg-red-50 px-2 py-1 rounded-full">
                            <TrendingUp className="w-3 h-3 mr-1" />
                            0.8h
                        </span>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">{avgDurationOverall}h</div>
                    <div className="text-sm text-gray-500">平均审批周期</div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                        <div className="p-2 bg-purple-50 rounded-lg">
                            <Users className="w-5 h-5 text-purple-600" />
                        </div>
                        <span className="flex items-center text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-full">
                            <Activity className="w-3 h-3 mr-1" />
                            High
                        </span>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">{userLoad.length}</div>
                    <div className="text-sm text-gray-500">活跃审批人</div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                        <div className="p-2 bg-rose-50 rounded-lg">
                            <AlertTriangle className="w-5 h-5 text-rose-600" />
                        </div>
                        <span className="flex items-center text-xs font-medium text-orange-600 bg-orange-50 px-2 py-1 rounded-full">
                            <Clock className="w-3 h-3 mr-1" />
                            Wait
                        </span>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">
                        {userLoad.reduce((acc, curr) => acc + parseInt(curr.pending_count), 0)}
                    </div>
                    <div className="text-sm text-gray-500">当前待办总量</div>
                </div>
            </div>

            {/* Main Content Areas */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left: Template Performance */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                        <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
                            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                                <BarChart3 className="w-5 h-5 text-orange-500" />
                                流程效能分析
                            </h3>
                            <div className="flex bg-gray-100 p-1 rounded-lg text-xs font-medium">
                                <button
                                    onClick={() => setActiveTab('performance')}
                                    className={`px-3 py-1 rounded-md transition-all ${activeTab === 'performance' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500'}`}
                                >
                                    效能排序
                                </button>
                                <button
                                    onClick={() => setActiveTab('volume')}
                                    className={`px-3 py-1 rounded-md transition-all ${activeTab === 'volume' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500'}`}
                                >
                                    完成量
                                </button>
                            </div>
                        </div>

                        <div className="p-6">
                            <div className="space-y-6">
                                {performance.map((item, idx) => {
                                    const maxDuration = Math.max(...performance.map(p => parseFloat(p.avg_duration_hours)));
                                    const maxCount = Math.max(...performance.map(p => parseInt(p.completed_count)));
                                    const percentage = activeTab === 'performance'
                                        ? (parseFloat(item.avg_duration_hours) / maxDuration) * 100
                                        : (parseInt(item.completed_count) / maxCount) * 100;

                                    return (
                                        <div key={idx} className="group">
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-xs font-bold text-gray-400 group-hover:bg-orange-50 group-hover:text-orange-500 transition-colors">
                                                        {idx + 1}
                                                    </div>
                                                    <span className="font-medium text-gray-700">{item.template_name}</span>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-sm font-bold text-gray-900">
                                                        {activeTab === 'performance' ? `${parseFloat(item.avg_duration_hours).toFixed(1)}h` : `${item.completed_count} 笔`}
                                                    </div>
                                                    <div className="text-[10px] text-gray-400 uppercase tracking-wider">
                                                        {activeTab === 'performance' ? '平均耗时' : '累计完成'}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="h-2 bg-gray-50 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-1000 ${activeTab === 'performance'
                                                        ? (parseFloat(item.avg_duration_hours) > 24 ? 'bg-rose-400' : 'bg-orange-400')
                                                        : 'bg-blue-400'
                                                        }`}
                                                    style={{ width: `${percentage}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {performance.length === 0 && (
                                    <div className="py-12 text-center text-gray-400 text-sm">暂无数据</div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right: User Load */}
                <div className="space-y-6">
                    <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                        <div className="px-6 py-4 border-b border-gray-50">
                            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                                <Users className="w-5 h-5 text-orange-500" />
                                审批人负载排行
                            </h3>
                        </div>
                        <div className="p-0">
                            <div className="divide-y divide-gray-50">
                                {userLoad.map((user, idx) => (
                                    <div key={idx} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-full bg-orange-100 flex items-center justify-center text-orange-700 font-bold text-sm">
                                                {user.real_name?.[0]}
                                            </div>
                                            <div>
                                                <div className="text-sm font-medium text-gray-900">{user.real_name}</div>
                                                <div className="text-[10px] text-gray-400">{user.department_name || '全公司'}</div>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-sm font-bold text-gray-900">{user.pending_count}</div>
                                            <div className="text-[10px] text-gray-400">待处理</div>
                                        </div>
                                    </div>
                                ))}

                                {userLoad.length === 0 && (
                                    <div className="py-12 text-center text-gray-400 text-sm">暂无数据</div>
                                )}
                            </div>
                        </div>
                        <div className="px-6 py-3 bg-gray-50 border-t border-gray-100">
                            <button className="text-xs text-orange-600 font-medium hover:underline flex items-center gap-1">
                                查看全员负载报告 <ArrowUpRight className="w-3 h-3" />
                            </button>
                        </div>
                    </div>

                    <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 text-white overflow-hidden relative shadow-lg">
                        <div className="relative z-10">
                            <div className="flex items-center gap-2 text-orange-400 mb-2">
                                <Zap className="w-4 h-4" />
                                <span className="text-xs font-bold uppercase tracking-widest">AI Insights</span>
                            </div>
                            <h4 className="text-sm font-medium leading-relaxed">
                                当前 <span className="text-orange-400 font-bold">付印审批</span> 流程耗时最高，建议检查节点设置是否存在阻塞或人力不足。
                            </h4>
                        </div>
                        {/* Decoration */}
                        <div className="absolute -right-4 -bottom-4 opacity-10">
                            <TrendingUp className="w-32 h-32" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
