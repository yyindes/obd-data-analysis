
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { tasksAPI } from '../../services/api';
import { Users, Clock, AlertCircle, CheckCircle, ArrowRight, RefreshCw, Calendar, Trophy, List } from 'lucide-react';
import DepartmentTaskModal from './DepartmentTaskModal';

export default function DepartmentCommand({ hideTitle = false }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState({
        stats: {},
        employeeLoad: [],
        recentCompleted: [],
        projectStats: [],
        priorityStats: []
    });
    const [risks, setRisks] = useState({ criticalOverdue: [], stalledTasks: [] });
    const [timePeriod, setTimePeriod] = useState('month'); // week, month, quarter
    const [lastUpdate, setLastUpdate] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    // Modal State
    const [modalOpen, setModalOpen] = useState(false);
    const [modalFilter, setModalFilter] = useState({ userId: null, userName: '', type: 'all' });

    useEffect(() => {
        loadData();
        // Auto refresh every 5 minutes
        const interval = setInterval(loadData, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, [timePeriod]);

    const loadData = async () => {
        try {
            setRefreshing(true);
            const [deptRes, riskRes] = await Promise.all([
                tasksAPI.getDepartmentOverview({ period: timePeriod }),
                tasksAPI.getRiskRadar('department')
            ]);
            setData({
                stats: deptRes.data?.stats || {},
                employeeLoad: deptRes.data?.employeeLoad || [],
                recentCompleted: deptRes.data?.recentCompleted || [],
                projectStats: deptRes.data?.projectStats || [],
                priorityStats: deptRes.data?.priorityStats || []
            });
            setRisks(riskRes.data || { criticalOverdue: [], stalledTasks: [] });
            setLastUpdate(new Date());
        } catch (error) {
            console.error('Load department data failed:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const getLoadChartOption = () => ({
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { data: ['进行中', '逾期'] },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: data.employeeLoad.map(u => u.real_name) },
        yAxis: { type: 'value' },
        series: [
            {
                name: '进行中',
                type: 'bar',
                stack: 'total',
                data: data.employeeLoad.map(u => u.active_count),
                itemStyle: { color: '#3b82f6' }
            },
            {
                name: '逾期',
                type: 'bar',
                stack: 'total',
                data: data.employeeLoad.map(u => u.overdue_count),
                itemStyle: { color: '#ef4444' }
            }
        ]
    });

    const onChartClick = (params) => {
        if (params.componentType === 'series') {
            const userName = params.name;
            const user = data.employeeLoad.find(u => u.real_name === userName);
            if (user) {
                setModalFilter({
                    userId: user.id,
                    userName: user.real_name,
                    type: params.seriesName === '逾期' ? 'overdue' : 'active'
                });
                setModalOpen(true);
            }
        }
    };

    const timePeriodOptions = [
        { value: 'week', label: '本周' },
        { value: 'month', label: '本月' },
        { value: 'quarter', label: '本季' }
    ];

    if (loading) return <div className="p-4 text-center text-gray-500">正在加载部门作战室...</div>;

    return (
        <div className="flex flex-col min-h-screen gap-4 pb-4">
            {!hideTitle && (
                <div className="flex items-center justify-between flex-none">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">部门作战室 (v1.4)</h1>
                        <p className="text-gray-500 mt-1">Department Command · 执行监控</p>
                    </div>
                </div>
            )}

            {/* 时间筛选 + 刷新控制 - flex-none */}
            <div className="flex items-center justify-between flex-none">
                <div className="flex items-center gap-2">
                    {timePeriodOptions.map(opt => (
                        <button
                            key={opt.value}
                            onClick={() => setTimePeriod(opt.value)}
                            className={`px-3 py-1 text-xs font-medium rounded-full transition-all ${timePeriod === opt.value
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-400">
                    {lastUpdate && (
                        <span>更新于 {lastUpdate.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>
                    )}
                    <button
                        onClick={loadData}
                        disabled={refreshing}
                        className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                        title="刷新数据"
                    >
                        <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* 核心指标 - flex-none */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-none">
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3 cursor-pointer hover:shadow-md transition-shadow group" onClick={() => navigate('/tasks?status=in_progress')}>
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-xl group-hover:scale-110 transition-transform">
                        <Clock size={24} />
                    </div>
                    <div>
                        <p className="text-gray-500 text-xs font-medium mb-1">进行中任务</p>
                        <h3 className="text-2xl font-bold text-gray-900">{data.stats.active_tasks ?? 0}</h3>
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3 cursor-pointer hover:shadow-md transition-shadow group" onClick={() => navigate('/tasks?status=in_progress')}>
                    <div className="p-3 bg-red-50 text-red-600 rounded-xl group-hover:scale-110 transition-transform">
                        <AlertCircle size={24} />
                    </div>
                    <div>
                        <p className="text-gray-500 text-xs font-medium mb-1">今日逾期</p>
                        <h3 className="text-2xl font-bold text-gray-900">{data.stats.overdue_tasks ?? 0}</h3>
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3 group">
                    <div className="p-3 bg-green-50 text-green-600 rounded-xl group-hover:scale-110 transition-transform">
                        <CheckCircle size={24} />
                    </div>
                    <div>
                        <p className="text-gray-500 text-xs font-medium mb-1">任务总数</p>
                        <h3 className="text-2xl font-bold text-gray-900">{data.stats.total_tasks ?? 0}</h3>
                    </div>
                </div>
            </div>

            {/* 当两个区域都无数据时，显示紧凑的综合状态 */}
            {data.employeeLoad.length === 0 && risks.criticalOverdue.length === 0 && risks.stalledTasks.length === 0 ? (
                <div className="flex-1 bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 p-6 rounded-2xl border border-emerald-100 shadow-sm relative overflow-hidden flex flex-col justify-center">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/40 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10 p-10">
                        <div className="flex items-center gap-6">
                            <div className="w-20 h-20 bg-white/80 backdrop-blur rounded-2xl shadow-sm flex items-center justify-center text-emerald-500">
                                <Trophy size={40} />
                            </div>
                            <div>
                                <h3 className="text-2xl font-bold text-gray-900 mb-2">部门当前运转良好</h3>
                                <p className="text-gray-600">暂无高风险任务或负载异常，团队状态健康。</p>
                            </div>
                        </div>
                        <div className="flex gap-4">
                            <button
                                onClick={() => navigate('/tasks/new')}
                                className="px-6 py-3 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 hover:shadow-lg transition-all active:scale-95"
                            >
                                + 发起新任务
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[400px]">
                    {/* 员工负载分布 */}
                    <div className="lg:col-span-2 bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                        <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                            <Users size={18} className="text-blue-600" />
                            员工负载分布 (Top 10)
                        </h3>
                        <div className="flex-1 min-h-0 w-full relative">
                            {data.employeeLoad.length === 0 ? (
                                <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                                    <span className="text-sm">暂无数据</span>
                                </div>
                            ) : (
                                <ReactECharts
                                    option={getLoadChartOption()}
                                    style={{ height: '100%', width: '100%' }}
                                    onEvents={{ 'click': onChartClick }}
                                />
                            )}
                        </div>
                        {/* Footer Action */}
                        <div className="mt-2 pt-2 border-t border-gray-50 flex justify-end">
                            <button
                                onClick={() => {
                                    setModalFilter({ userId: null, userName: '', type: 'all' });
                                    setModalOpen(true);
                                }}
                                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
                            >
                                <List size={14} /> 查看全部明细
                            </button>
                        </div>
                    </div>

                    {/* 重点关注/近期成就 */}
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full overflow-hidden">
                        <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                            {(risks.criticalOverdue.length > 0 || risks.stalledTasks.length > 0) ? (
                                <><AlertCircle size={18} className="text-orange-600" /> 需重点关注</>
                            ) : (
                                <><Trophy size={18} className="text-green-600" /> 近期成就</>
                            )}
                        </h3>

                        <div className="flex-1 overflow-y-auto min-h-0 space-y-2 pr-1">
                            {risks.criticalOverdue.length === 0 && risks.stalledTasks.length === 0 ? (
                                <div className="text-center py-6 h-full flex flex-col justify-center">
                                    <div className="w-12 h-12 bg-green-100 rounded-full mx-auto flex items-center justify-center mb-2">
                                        <CheckCircle size={24} className="text-green-500" />
                                    </div>
                                    <p className="text-sm text-green-600 font-medium">部门运转良好</p>
                                    <p className="text-xs text-gray-400 mt-1">暂无风险任务</p>
                                </div>
                            ) : (
                                <>
                                    {risks.criticalOverdue.map(task => (
                                        <div key={task.id} className="p-2.5 bg-red-50/50 rounded-xl border border-red-100 group hover:shadow-md transition-shadow">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-[10px] font-bold text-red-600 px-1.5 py-0.5 bg-red-100 rounded">严重逾期</span>
                                                <span className="text-[10px] text-red-500">{new Date(task.due_date).toLocaleDateString()} 截止</span>
                                            </div>
                                            <h4 className="text-xs font-medium text-gray-900 truncate mb-1">{task.title}</h4>
                                            <div className="flex items-center justify-between">
                                                <div className="text-[10px] text-gray-500 flex items-center gap-1">
                                                    负责人: <span className="font-medium text-gray-700">{task.assignee}</span>
                                                </div>
                                                <button
                                                    onClick={() => navigate(`/tasks/${task.id}`)}
                                                    className="px-2 py-0.5 text-[10px] bg-white text-blue-600 border border-blue-200 rounded hover:bg-blue-50 opacity-0 group-hover:opacity-100 transition-opacity"
                                                >
                                                    查看
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    {risks.stalledTasks.map(task => (
                                        <div key={task.id} className="p-2.5 bg-orange-50/50 rounded-xl border border-orange-100 group hover:shadow-md transition-shadow">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-[10px] font-bold text-orange-600 px-1.5 py-0.5 bg-orange-100 rounded">长期停滞</span>
                                                <span className="text-[10px] text-orange-500">{new Date(task.updated_at).toLocaleDateString()} 更新</span>
                                            </div>
                                            <h4 className="text-xs font-medium text-gray-900 truncate mb-1">{task.title}</h4>
                                            <div className="flex items-center justify-between">
                                                <div className="text-[10px] text-gray-500 flex items-center gap-1">
                                                    负责人: <span className="font-medium text-gray-700">{task.assignee}</span>
                                                </div>
                                                <button
                                                    onClick={() => navigate(`/tasks/${task.id}`)}
                                                    className="px-2 py-0.5 text-[10px] bg-white text-blue-600 border border-blue-200 rounded hover:bg-blue-50 opacity-0 group-hover:opacity-100 transition-opacity"
                                                >
                                                    查看
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* 底部补充区 - h-[350px] */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[350px]">
                {/* 项目任务分布 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <Calendar size={18} className="text-blue-600" />
                        项目分布
                    </h3>
                    <div className="flex-1 min-h-0 w-full relative">
                        {!data.projectStats?.length ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center mb-2">
                                    <Calendar size={18} className="text-blue-300" />
                                </div>
                                <p className="text-gray-500 font-medium text-xs">暂无数据</p>
                            </div>
                        ) : (
                            <ReactECharts
                                style={{ height: '100%', width: '100%' }}
                                option={{
                                    tooltip: { trigger: 'item' },
                                    legend: { bottom: '0', icon: 'circle', textStyle: { fontSize: 10 }, itemWidth: 8, itemHeight: 8 },
                                    grid: { top: 0, bottom: 20 },
                                    series: [{
                                        type: 'pie',
                                        radius: ['45%', '70%'],
                                        center: ['50%', '45%'],
                                        itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 },
                                        label: { show: false },
                                        data: data.projectStats?.map(p => ({ value: p.count, name: p.name }))
                                    }]
                                }}
                            />
                        )}
                    </div>
                </div>

                {/* 优先级占比 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <Trophy size={18} className="text-orange-600" />
                        忙碌度构成
                    </h3>
                    <div className="flex-1 min-h-0 w-full relative">
                        {!data.priorityStats?.length ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                <div className="w-10 h-10 bg-orange-50 rounded-full flex items-center justify-center mb-2">
                                    <Trophy size={18} className="text-orange-300" />
                                </div>
                                <p className="text-gray-500 font-medium text-xs">暂无数据</p>
                            </div>
                        ) : (
                            <ReactECharts
                                style={{ height: '100%', width: '100%' }}
                                option={{
                                    tooltip: { trigger: 'item' },
                                    legend: { bottom: '0', icon: 'circle', textStyle: { fontSize: 10 }, itemWidth: 8, itemHeight: 8 },
                                    series: [{
                                        type: 'pie',
                                        radius: '70%',
                                        center: ['50%', '45%'],
                                        label: { show: false },
                                        data: data.priorityStats?.map(p => ({
                                            value: parseInt(p.count),
                                            name: p.priority === 'urgent' ? '紧急' : p.priority === 'high' ? '高' : p.priority === 'medium' ? '中' : '低',
                                            itemStyle: { color: p.priority === 'urgent' ? '#EF4444' : p.priority === 'high' ? '#F59E0B' : p.priority === 'medium' ? '#3B82F6' : '#10B981' }
                                        }))
                                    }]
                                }}
                            />
                        )}
                    </div>
                </div>

                {/* 近期完成项 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full overflow-hidden">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <CheckCircle size={18} className="text-green-600" />
                        最近产出
                    </h3>
                    <div className="flex-1 overflow-y-auto min-h-0 pr-1 space-y-2">
                        {!data.recentCompleted?.length ? (
                            <div className="h-full flex flex-col items-center justify-center text-center">
                                <div className="w-10 h-10 bg-green-50 rounded-full flex items-center justify-center mb-2">
                                    <CheckCircle size={18} className="text-green-300" />
                                </div>
                                <p className="text-gray-500 font-medium text-xs">暂无产出</p>
                            </div>
                        ) : (
                            <>
                                {data.recentCompleted.map(task => (
                                    <div key={task.id} className="p-2.5 bg-gray-50 rounded-lg flex items-center justify-between group hover:bg-white hover:shadow-sm border border-transparent hover:border-gray-100 transition-all">
                                        <div className="min-w-0 pr-2">
                                            <p className="text-xs font-medium text-gray-800 truncate">{task.title}</p>
                                            <p className="text-[10px] text-gray-400 mt-0.5">{task.assignee_name} · {new Date(task.completed_at).toLocaleDateString()}</p>
                                        </div>
                                        <button
                                            onClick={() => navigate(`/tasks/${task.id}`)}
                                            className="text-[10px] text-blue-600 font-medium whitespace-nowrap opacity-0 group-hover:opacity-100"
                                        >
                                            详情
                                        </button>
                                    </div>
                                ))}
                            </>
                        )}
                    </div>
                </div>
            </div>
            {/* Drill Down Modal */}
            <DepartmentTaskModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                departmentId={data.department?.id}
                initialFilter={modalFilter}
            />
        </div>
    );
}
