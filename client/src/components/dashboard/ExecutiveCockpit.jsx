
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { tasksAPI } from '../../services/api';
import { Briefcase, TrendingUp, AlertTriangle, Users, Clock, Target, RefreshCw, Trophy, CheckCircle } from 'lucide-react';

export default function ExecutiveCockpit({ hideTitle = false }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState({
        kpi: {},
        deptStats: [],
        trend: [],
        projectStats: [],
        recentCompleted: [],
        financeStats: {},
        workflowStats: {},
        talentStats: []
    });
    const [risks, setRisks] = useState({ criticalOverdue: [], stalledTasks: [] });
    const [timePeriod, setTimePeriod] = useState('week');
    const [lastUpdate, setLastUpdate] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        loadData();
        const interval = setInterval(loadData, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, [timePeriod]);

    const loadData = async () => {
        try {
            setRefreshing(true);
            const [overviewRes, riskRes] = await Promise.all([
                tasksAPI.getExecutiveOverview({ period: timePeriod }),
                tasksAPI.getRiskRadar('company')
            ]);
            setData({
                kpi: overviewRes.data?.kpi || {},
                deptStats: overviewRes.data?.deptStats || [],
                trend: overviewRes.data?.trend || [],
                projectStats: overviewRes.data?.projectStats || [],
                recentCompleted: overviewRes.data?.recentCompleted || [],
                financeStats: overviewRes.data?.financeStats || {},
                workflowStats: overviewRes.data?.workflowStats || {},
                talentStats: overviewRes.data?.talentStats || []
            });
            setRisks({
                criticalOverdue: riskRes.data?.criticalOverdue || [],
                stalledTasks: riskRes.data?.stalledTasks || []
            });
            setLastUpdate(new Date());
        } catch (error) {
            console.error('Load executive data failed:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const timePeriodOptions = [
        { value: 'week', label: '本周' },
        { value: 'month', label: '本月' },
        { value: 'quarter', label: '本季' }
    ];

    const StatCard = ({ label, value, subValue, icon: Icon, color, onClick }) => (
        <div
            className={`bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start justify-between group ${onClick ? 'cursor-pointer hover:shadow-md transition-shadow' : ''}`}
            onClick={onClick}
        >
            <div>
                <p className="text-gray-500 text-xs font-medium mb-1">{label}</p>
                <div className="flex items-baseline gap-1.5">
                    <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
                    {subValue && <span className="text-xs font-medium text-emerald-600">{subValue}</span>}
                </div>
            </div>
            <div className={`p-3 rounded-xl ${color} group-hover:scale-110 transition-transform shadow-inner`}>
                <Icon size={22} className="text-white" />
            </div>
        </div>
    );

    const getDeptChartOption = () => ({
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { data: ['完成任务', '进行中', '总工时'] },
        grid: { left: '0%', right: '12%', bottom: '3%', containLabel: true },
        xAxis: [
            { type: 'value', name: '任务数', boundaryGap: [0, 0.01], splitLine: { show: false } },
            { type: 'value', name: '工时', boundaryGap: [0, 0.01], splitLine: { lineStyle: { type: 'dashed' } } }
        ],
        yAxis: { type: 'category', inverse: true, data: (data.deptStats || []).map(d => d.name) },
        series: [
            {
                name: '完成任务',
                type: 'bar',
                data: (data.deptStats || []).map(d => d.completed_count),
                itemStyle: { color: '#6366f1' }
            },
            {
                name: '进行中',
                type: 'bar',
                data: (data.deptStats || []).map(d => d.active_count),
                itemStyle: { color: '#3b82f6' }
            },
            {
                name: '总工时',
                type: 'bar',
                xAxisIndex: 1,
                data: (data.deptStats || []).map(d => d.work_hours),
                itemStyle: { color: '#ec4899', opacity: 0.5 }
            }
        ]
    });

    const getTrendChartOption = () => ({
        tooltip: { trigger: 'axis' },
        legend: { data: ['新增任务', '完成任务'] },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', boundaryGap: false, data: (data.trend || []).map(d => d.date) },
        yAxis: { type: 'value' },
        series: [
            {
                name: '新增任务',
                type: 'line',
                smooth: true,
                areaStyle: { opacity: 0.1 },
                data: (data.trend || []).map(d => d.created),
                itemStyle: { color: '#8b5cf6' }
            },
            {
                name: '完成任务',
                type: 'line',
                smooth: true,
                data: (data.trend || []).map(d => d.completed),
                itemStyle: { color: '#10b981' }
            }
        ]
    });

    // Budget Execution (Gauge Chart)
    const getFinanceChartOption = () => {
        const total = parseFloat(data.financeStats?.total_budget || 0) || 1;
        const used = parseFloat(data.financeStats?.used_budget || 0);
        const rate = Math.round((used / total) * 100);

        return {
            series: [{
                type: 'gauge',
                startAngle: 180,
                endAngle: 0,
                min: 0,
                max: 100,
                splitNumber: 5,
                radius: '100%',
                center: ['50%', '70%'],
                itemStyle: { color: '#10b981' },
                progress: { show: true, width: 12 },
                pointer: { show: false },
                axisLine: { lineStyle: { width: 12 } },
                axisTick: { show: false },
                splitLine: { show: false },
                axisLabel: { show: false },
                title: { show: false },
                detail: {
                    valueAnimation: true,
                    offsetCenter: [0, '-20%'],
                    fontSize: 20,
                    fontWeight: 'bold',
                    formatter: '{value}%',
                    color: '#374151'
                },
                data: [{ value: rate }]
            }]
        };
    };

    // Workflow Efficiency (Donut Chart)
    const getWorkflowChartOption = () => {
        const approved = parseInt(data.workflowStats?.approved_count || 0);
        const total = parseInt(data.workflowStats?.total_requests || 0);
        const pending = total - approved;

        return {
            tooltip: { trigger: 'item' },
            legend: { show: false },
            series: [{
                name: '审批状态',
                type: 'pie',
                radius: ['60%', '80%'],
                avoidLabelOverlap: false,
                itemStyle: { borderRadius: 5, borderColor: '#fff', borderWidth: 2 },
                label: { show: false },
                data: [
                    { value: approved, name: '已通过', itemStyle: { color: '#6366f1' } },
                    { value: pending > 0 ? pending : 0, name: '待处理', itemStyle: { color: '#e2e8f0' } }
                ]
            }]
        };
    };

    // Talent Saturation (Horizontal Bar)
    const getTalentChartOption = () => {
        const stats = (data.talentStats || []).slice(0, 5).reverse(); // specific to e-charts vertical category
        return {
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
            grid: { top: 0, bottom: 0, left: '2%', right: '10%', containLabel: true },
            xAxis: { show: false },
            yAxis: {
                type: 'category',
                data: stats.map(s => s.real_name),
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: { color: '#64748b' }
            },
            series: [{
                name: '活跃任务',
                type: 'bar',
                barWidth: 10,
                showBackground: true,
                backgroundStyle: { color: '#f1f5f9', borderRadius: 5 },
                itemStyle: { color: '#f43f5e', borderRadius: 5 },
                label: { show: true, position: 'right', formatter: '{c}', color: '#94a3b8' },
                data: stats.map(s => s.active_tasks)
            }]
        };
    };

    if (loading) return <div className="p-4 text-center text-gray-500">正在加载驾驶舱数据...</div>;

    return (
        <div className="flex flex-col min-h-screen gap-4 pb-4">
            {!hideTitle && (
                <div className="flex items-center justify-between flex-none">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">战略驾驶舱</h1>
                        <p className="text-gray-500 mt-1">全局监控 · 风险预警</p>
                    </div>
                    <div className="flex gap-2">
                        <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-semibold">全局监控</span>
                        <span className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-semibold">风险预警</span>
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
                                ? 'bg-indigo-600 text-white shadow-sm'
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
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 flex-none">
                <StatCard
                    label="任务总数"
                    value={data.kpi?.total_tasks || 0}
                    icon={Briefcase}
                    color="bg-gradient-to-br from-blue-500 to-blue-600"
                    onClick={() => navigate('/tasks')}
                />
                <StatCard
                    label="任务完成率"
                    value={`${data.kpi?.completion_rate || 0}%`}
                    subValue={(data.kpi?.completion_rate || 0) > 80 ? '↑ 高效' : ''}
                    icon={Target}
                    color="bg-gradient-to-br from-emerald-500 to-emerald-600"
                />
                <StatCard
                    label="严重逾期风险"
                    value={data.kpi?.overdue_tasks || 0}
                    icon={AlertTriangle}
                    color="bg-gradient-to-br from-red-500 to-rose-600"
                />
                <StatCard
                    label="累计投入工时"
                    value={Number(data.kpi?.total_hours || 0).toFixed(0)}
                    subValue="小时"
                    icon={Clock}
                    color="bg-gradient-to-br from-purple-500 to-indigo-600"
                />
            </div>
            {/* 中间主要图表区 - Dept Stats + Trend */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[400px]">
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <Users size={18} className="text-indigo-600" />
                        部门效能对比 (v1.7)
                    </h3>
                    <div className="flex-1 min-h-0 w-full relative">
                        {(data.deptStats || []).length === 0 ? (
                            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                                <span className="text-sm">暂无数据</span>
                            </div>
                        ) : (
                            <ReactECharts option={getDeptChartOption()} style={{ height: '100%', width: '100%' }} />
                        )}
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <TrendingUp size={18} className="text-purple-600" />
                        公司任务吞吐趋势
                    </h3>
                    <div className="flex-1 min-h-0 w-full relative">
                        {(data.trend || []).length === 0 ? (
                            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                                <span className="text-sm">暂无趋势数据</span>
                            </div>
                        ) : (
                            <ReactECharts option={getTrendChartOption()} style={{ height: '100%', width: '100%' }} />
                        )}
                    </div>
                </div>
            </div>

            {/* 3. 风险预警 + 全司动态 (Cols-2) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[350px]">
                {/* 风险雷达 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full overflow-hidden">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        {(risks.criticalOverdue.length > 0 || risks.stalledTasks.length > 0) ? (
                            <><AlertTriangle size={18} className="text-red-500" /> 风险扫描</>
                        ) : (
                            <><Trophy size={18} className="text-green-500" /> 运转良好</>
                        )}
                    </h3>
                    <div className="flex-1 overflow-y-auto min-h-0 space-y-2 pr-1">
                        {risks.criticalOverdue.length === 0 && risks.stalledTasks.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center">
                                <div className="w-10 h-10 bg-green-50 rounded-full flex items-center justify-center mb-2">
                                    <Trophy size={18} className="text-green-500" />
                                </div>
                                <div className="text-sm text-gray-500 italic">暂无重大风险</div>
                            </div>
                        ) : (
                            <>
                                {risks.criticalOverdue.map(task => (
                                    <div key={task.id} className="p-2.5 bg-gray-50 rounded-lg flex items-center justify-between group hover:bg-white hover:shadow-sm border border-transparent hover:border-gray-100 transition-all">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded flex-none">严重逾期</span>
                                                <span className="text-xs font-medium text-gray-800 truncate">{task.title}</span>
                                            </div>
                                            <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-400">
                                                <span>{task.assignee}</span>
                                                <span>·</span>
                                                <span className="text-red-500 font-medium">截止 {new Date(task.due_date).toLocaleDateString()}</span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => navigate(`/tasks/${task.id}`)}
                                            className="text-[10px] text-blue-600 font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 ml-2"
                                        >
                                            详情
                                        </button>
                                    </div>
                                ))}
                                {risks.stalledTasks.map(task => (
                                    <div key={task.id} className="p-2.5 bg-gray-50 rounded-lg flex items-center justify-between group hover:bg-white hover:shadow-sm border border-transparent hover:border-gray-100 transition-all">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded flex-none">长期停滞</span>
                                                <span className="text-xs font-medium text-gray-800 truncate">{task.title}</span>
                                            </div>
                                            <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-400">
                                                <span>{task.assignee}</span>
                                                <span>·</span>
                                                <span className="text-orange-500 font-medium">更新 {new Date(task.updated_at).toLocaleDateString()}</span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => navigate(`/tasks/${task.id}`)}
                                            className="text-[10px] text-blue-600 font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 ml-2"
                                        >
                                            详情
                                        </button>
                                    </div>
                                ))}
                            </>
                        )}
                    </div>
                </div>

                {/* 全司产出动态 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full overflow-hidden">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <TrendingUp size={18} className="text-green-600" />
                        全司动态
                    </h3>
                    <div className="flex-1 overflow-y-auto min-h-0 pr-1 space-y-2">
                        {!data.recentCompleted?.length ? (
                            <div className="h-full flex flex-col items-center justify-center text-center">
                                <div className="w-10 h-10 bg-green-50 rounded-full flex items-center justify-center mb-2">
                                    <CheckCircle size={18} className="text-green-300" />
                                </div>
                                <p className="text-gray-500 font-medium text-xs">暂无动态</p>
                            </div>
                        ) : (
                            <>
                                {data.recentCompleted.map(task => (
                                    <div key={task.id} className="p-2.5 bg-gray-50 rounded-lg flex items-center justify-between group hover:bg-white hover:shadow-sm border border-transparent hover:border-gray-100 transition-all">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">{task.dept_name}</span>
                                                <p className="text-xs font-medium text-gray-800 truncate">{task.title}</p>
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${task.status === 'completed' ? 'bg-green-50 text-green-600' :
                                                    task.status === 'in_progress' ? 'bg-blue-50 text-blue-600' :
                                                        'bg-gray-100 text-gray-500'
                                                    }`}>
                                                    {task.status === 'completed' ? '已完成' :
                                                        task.status === 'in_progress' ? '进行中' : '待处理'}
                                                </span>
                                            </div>
                                            <p className="text-[10px] text-gray-400 mt-0.5">{task.assignee_name} · {new Date(task.completed_at).toLocaleDateString()}</p>
                                        </div>
                                        <button
                                            onClick={() => navigate(`/tasks/${task.id}`)}
                                            className="text-[10px] text-blue-600 font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 ml-2"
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

            {/* 4. 底部综合指标 (Cols-4)：Project + Finance + Workflow + Talent */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 h-[350px]">
                {/* 项目活跃度 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <Briefcase size={18} className="text-blue-600" />
                        项目活跃度
                    </h3>
                    <div className="flex-1 min-h-0 w-full relative">
                        {!data.projectStats?.length ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center mb-2">
                                    <Briefcase size={18} className="text-blue-300" />
                                </div>
                                <p className="text-gray-500 font-medium text-xs">暂无数据</p>
                            </div>
                        ) : (
                            <ReactECharts
                                style={{ height: '100%', width: '100%' }}
                                option={{
                                    tooltip: { trigger: 'item' },
                                    legend: { bottom: '0', icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { fontSize: 10 } },
                                    grid: { top: 0, bottom: 20 },
                                    series: [{
                                        type: 'pie',
                                        radius: ['45%', '70%'],
                                        avoidLabelOverlap: true,
                                        itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 },
                                        label: { show: false },
                                        data: data.projectStats.map(p => ({ value: p.count, name: p.name }))
                                    }]
                                }}
                            />
                        )}
                    </div>
                </div>

                {/* 预算执行 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <Target size={18} className="text-emerald-600" />
                        预算执行
                    </h3>
                    <div className="flex-1 relative">
                        <ReactECharts option={getFinanceChartOption()} style={{ height: '100%', width: '100%' }} />
                        <div className="absolute bottom-2 left-0 right-0 text-center">
                            <p className="text-xs text-gray-500">总预算: ¥{(parseFloat(data.financeStats?.total_budget || 0) / 10000).toFixed(1)}万</p>
                        </div>
                    </div>
                </div>

                {/* 审批效能 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <RefreshCw size={18} className="text-indigo-600" />
                        审批效能
                    </h3>
                    <div className="flex flex-1 items-center gap-4">
                        <div className="flex-1 h-full relative">
                            <ReactECharts option={getWorkflowChartOption()} style={{ height: '100%', width: '100%' }} />
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <span className="text-xl font-bold text-gray-800">
                                    {data.workflowStats?.total_requests > 0
                                        ? Math.round((data.workflowStats.approved_count / data.workflowStats.total_requests) * 100)
                                        : 0}%
                                </span>
                            </div>
                        </div>
                        <div className="flex-1 space-y-3">
                            <div>
                                <p className="text-xs text-gray-500">平均审批耗时</p>
                                <p className="text-xl font-bold text-gray-800">
                                    {parseFloat(data.workflowStats?.avg_approval_hours || 0).toFixed(1)} <span className="text-xs font-normal">小时</span>
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500">本月处理</p>
                                <p className="text-xl font-bold text-gray-800">{data.workflowStats?.total_requests || 0} <span className="text-xs font-normal">单</span></p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 人才饱和度 */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
                    <h3 className="text-base font-bold text-gray-800 mb-2 flex-none flex items-center gap-2">
                        <Users size={18} className="text-rose-600" />
                        人才饱和度 (Top 5)
                    </h3>
                    <div className="flex-1 min-h-0 w-full relative">
                        {!data.talentStats?.length ? (
                            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                                <span className="text-sm">暂无数据</span>
                            </div>
                        ) : (
                            <ReactECharts option={getTalentChartOption()} style={{ height: '100%', width: '100%' }} />
                        )}
                    </div>
                </div>
            </div>
        </div >
    );
}
