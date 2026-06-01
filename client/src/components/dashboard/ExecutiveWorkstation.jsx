/**
 * Executive Workstation Component
 * 高管专属个人工作台 - 区别于普通员工的工作台
 * 重点功能: 待审批事项(突出), 督办中心(我下发的任务), AI助理
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    GitBranch, CheckCircle, AlertTriangle, Clock, ArrowRight,
    RefreshCw, Users, Target, TrendingUp, Bell, MessageSquare,
    Bot, Calendar, Briefcase, Send, Eye, Zap, BarChart3
} from 'lucide-react';
import { tasksAPI } from '../../services/api';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import ReactECharts from 'echarts-for-react';

export default function ExecutiveWorkstation() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [lastUpdate, setLastUpdate] = useState(null);

    // Data states
    const [pendingApprovals, setPendingApprovals] = useState([]);
    const [supervisionStats, setSupervisionStats] = useState(null);
    const [myAssignedTasks, setMyAssignedTasks] = useState([]);
    const [announcements, setAnnouncements] = useState([]);
    const [todaySchedules, setTodaySchedules] = useState([]);

    // Auto-refresh every 5 minutes
    useEffect(() => {
        loadData();
        const interval = setInterval(loadData, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    const loadData = async () => {
        try {
            setRefreshing(true);
            const [approvalsRes, supervisionRes, assignedRes, announcementsRes, schedulesRes] = await Promise.all([
                api.get('/workflow/pending?limit=10').catch(() => ({ data: { data: [] } })),
                tasksAPI.getSupervisionStats().catch(() => ({ data: null })),
                tasksAPI.getMyAssignedTasks({ status: 'todo,pending,in_progress', limit: 8 }).catch(() => ({ data: { data: [] } })),
                api.get('/announcements?limit=5&is_important=1').catch(() => ({ data: { data: [] } })),
                api.get('/schedules/today').catch(() => ({ data: [] }))
            ]);

            setPendingApprovals(approvalsRes.data?.data || []);
            setSupervisionStats(supervisionRes.data);
            setMyAssignedTasks(assignedRes.data?.data || []);
            setAnnouncements(announcementsRes.data?.data || []);
            setTodaySchedules(Array.isArray(schedulesRes.data) ? schedulesRes.data : []);
            setLastUpdate(new Date());
        } catch (error) {
            console.error('Load executive workstation data failed:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
    };

    const getUrgencyStyle = (urgency) => {
        switch (urgency) {
            case 'overdue': return 'bg-red-50 border-red-200 text-red-700';
            case 'due_today': return 'bg-amber-50 border-amber-200 text-amber-700';
            case 'stalled': return 'bg-orange-50 border-orange-200 text-orange-700';
            default: return 'bg-gray-50 border-gray-200 text-gray-700';
        }
    };

    // 一键催办
    const handleUrge = async (e, taskId) => {
        e.preventDefault();
        e.stopPropagation();
        try {
            await tasksAPI.urgeTask(taskId);
            toast.success('催办通知已发送');
        } catch (error) {
            toast.error(error.response?.data?.error || '催办失败');
        }
    };

    // 角色区分: 董事长显示战略侧重, 总经理显示运营侧重
    const isChairman = user?.position === '董事长';
    const supervisionTitle = isChairman ? '战略督办' : '任务督办';
    const supervisionSubtitle = isChairman ? '重大战略任务执行情况' : '您下发任务的执行情况';

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-top-4 duration-300">
            {/* 刷新按钮 + 最后更新时间 */}
            <div className="flex items-center justify-end gap-3">
                {lastUpdate && (
                    <span className="text-xs text-gray-400">
                        更新于 {lastUpdate.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                )}
                <button
                    onClick={loadData}
                    disabled={refreshing}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors disabled:opacity-50"
                >
                    <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                    刷新
                </button>
            </div>

            {/* ======== 待审批事项 - 全宽突出显示 ======== */}
            <div className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-2xl p-[2px] shadow-lg shadow-orange-200">
                <div className="bg-white rounded-2xl overflow-hidden">
                    <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-orange-50 to-amber-50 border-b border-orange-100">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl shadow-lg">
                                <GitBranch size={22} className="text-white" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-gray-900">待审批事项</h2>
                                <p className="text-xs text-gray-500">需要您决策的审批流程</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            {pendingApprovals.length > 0 && (
                                <span className="px-3 py-1 bg-orange-500 text-white text-sm font-bold rounded-full animate-pulse">
                                    {pendingApprovals.length} 待处理
                                </span>
                            )}
                            <Link
                                to="/workflow/pending"
                                className="flex items-center gap-1 text-orange-600 hover:text-orange-700 font-medium text-sm"
                            >
                                查看全部 <ArrowRight size={14} />
                            </Link>
                        </div>
                    </div>
                    <div className="p-4">
                        {pendingApprovals.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {pendingApprovals.slice(0, 6).map((item) => (
                                    <Link
                                        key={item.id}
                                        to={`/workflow/${item.id}`}
                                        className="flex items-center p-3 rounded-xl border border-gray-100 hover:border-orange-200 hover:bg-orange-50/50 transition-all group"
                                    >
                                        <div className="p-2 bg-orange-100 rounded-lg mr-3 group-hover:bg-orange-200 transition-colors">
                                            <GitBranch size={16} className="text-orange-600" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-gray-900 truncate group-hover:text-orange-600">
                                                {item.title}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                {item.creator_name} · {formatDate(item.created_at)}
                                            </p>
                                        </div>
                                        <ArrowRight size={14} className="text-gray-300 group-hover:text-orange-500 ml-2" />
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8">
                                <div className="w-14 h-14 bg-green-100 rounded-full mx-auto flex items-center justify-center mb-3">
                                    <CheckCircle size={28} className="text-green-500" />
                                </div>
                                <p className="text-gray-500 font-medium">暂无待审批事项</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ======== 督办中心 - 根据角色区分显示 ======== */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b bg-gradient-to-r from-gray-50 to-indigo-50">
                    <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl shadow-lg ${isChairman ? 'bg-gradient-to-br from-purple-600 to-pink-600' : 'bg-gradient-to-br from-indigo-500 to-purple-600'}`}>
                            <Target size={22} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-gray-900">{supervisionTitle}</h2>
                            <p className="text-xs text-gray-500">{supervisionSubtitle}</p>
                        </div>
                    </div>
                    <Link
                        to="/tasks?scope=created"
                        className="flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-medium text-sm"
                    >
                        查看全部 <ArrowRight size={14} />
                    </Link>
                </div>

                {/* 督办统计卡片 - 6列包含停滞 */}
                {supervisionStats && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 p-4 bg-gray-50/50 border-b">
                        <div className="bg-white rounded-xl p-3 border shadow-sm">
                            <p className="text-xs text-gray-500 mb-1">已下发</p>
                            <p className="text-xl font-bold text-gray-900">{supervisionStats.stats?.total_assigned || 0}</p>
                        </div>
                        <div className="bg-white rounded-xl p-3 border shadow-sm">
                            <p className="text-xs text-blue-600 mb-1">进行中</p>
                            <p className="text-xl font-bold text-blue-600">{supervisionStats.stats?.in_progress || 0}</p>
                        </div>
                        <div className="bg-white rounded-xl p-3 border shadow-sm">
                            <p className="text-xs text-green-600 mb-1">已完成</p>
                            <p className="text-xl font-bold text-green-600">{supervisionStats.stats?.completed || 0}</p>
                        </div>
                        <div className="bg-white rounded-xl p-3 border border-red-100 shadow-sm">
                            <p className="text-xs text-red-600 mb-1">逾期</p>
                            <p className="text-xl font-bold text-red-600">{supervisionStats.stats?.overdue || 0}</p>
                        </div>
                        <div className="bg-white rounded-xl p-3 border border-amber-100 shadow-sm">
                            <p className="text-xs text-amber-600 mb-1">停滞</p>
                            <p className="text-xl font-bold text-amber-600">{supervisionStats.stats?.stalled || 0}</p>
                        </div>
                        <div className="bg-white rounded-xl p-3 border shadow-sm">
                            <p className="text-xs text-indigo-600 mb-1">完成率</p>
                            <p className="text-xl font-bold text-indigo-600">{supervisionStats.stats?.completion_rate || 0}%</p>
                        </div>
                    </div>
                )}

                {/* 部门任务分布图表 */}
                {supervisionStats?.deptStats?.length > 0 && (
                    <div className="p-4 border-b bg-white">
                        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                            <BarChart3 size={14} className="text-indigo-500" />
                            各部门任务分布
                        </h3>
                        <ReactECharts
                            style={{ height: '180px' }}
                            option={{
                                tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
                                grid: { left: '5%', right: '5%', bottom: '8%', top: '8%', containLabel: true },
                                xAxis: {
                                    type: 'category',
                                    data: supervisionStats.deptStats.slice(0, 6).map(d => d.dept_name),
                                    axisLabel: { fontSize: 10, interval: 0, rotate: 15 }
                                },
                                yAxis: { type: 'value', axisLabel: { fontSize: 10 } },
                                series: [
                                    {
                                        name: '已完成',
                                        type: 'bar',
                                        stack: 'total',
                                        data: supervisionStats.deptStats.slice(0, 6).map(d => parseInt(d.completed) || 0),
                                        itemStyle: { color: '#10b981' }
                                    },
                                    {
                                        name: '进行中',
                                        type: 'bar',
                                        stack: 'total',
                                        data: supervisionStats.deptStats.slice(0, 6).map(d => (parseInt(d.total) || 0) - (parseInt(d.completed) || 0) - (parseInt(d.overdue) || 0)),
                                        itemStyle: { color: '#3b82f6' }
                                    },
                                    {
                                        name: '逾期',
                                        type: 'bar',
                                        stack: 'total',
                                        data: supervisionStats.deptStats.slice(0, 6).map(d => parseInt(d.overdue) || 0),
                                        itemStyle: { color: '#ef4444' }
                                    }
                                ]
                            }}
                        />
                    </div>
                )}

                {/* 需关注的任务 */}
                <div className="p-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                        <Eye size={14} className="text-indigo-500" />
                        需关注的任务
                    </h3>
                    {myAssignedTasks.length > 0 ? (
                        <div className="space-y-2">
                            {myAssignedTasks.map((task) => (
                                <Link
                                    key={task.id}
                                    to={`/tasks/${task.id}`}
                                    className={`flex items-center p-3 rounded-xl border transition-all group hover:shadow-md ${getUrgencyStyle(task.urgency)}`}
                                >
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            {task.urgency === 'overdue' && (
                                                <span className="px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded">逾期</span>
                                            )}
                                            {task.urgency === 'due_today' && (
                                                <span className="px-1.5 py-0.5 bg-amber-500 text-white text-[10px] font-bold rounded">今日截止</span>
                                            )}
                                            {task.urgency === 'stalled' && (
                                                <span className="px-1.5 py-0.5 bg-orange-500 text-white text-[10px] font-bold rounded">停滞</span>
                                            )}
                                            <p className="text-sm font-medium truncate">{task.title}</p>
                                        </div>
                                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                                            <span className="flex items-center gap-1">
                                                <Users size={12} />
                                                {task.assignee_name}
                                            </span>
                                            {task.assignee_dept_name && (
                                                <span>{task.assignee_dept_name}</span>
                                            )}
                                            {task.due_date && (
                                                <span className="flex items-center gap-1">
                                                    <Clock size={12} />
                                                    {formatDate(task.due_date)}
                                                </span>
                                            )}
                                        </div>
                                        {/* 进度条可视化 */}
                                        <div className="mt-2 flex items-center gap-2">
                                            <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all ${(task.progress || 0) >= 100 ? 'bg-green-500' :
                                                        (task.progress || 0) >= 50 ? 'bg-blue-500' : 'bg-amber-500'
                                                        }`}
                                                    style={{ width: `${Math.min(task.progress || 0, 100)}%` }}
                                                />
                                            </div>
                                            <span className="text-xs font-medium text-gray-600 min-w-[32px]">{task.progress || 0}%</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 ml-3">
                                        {/* 催办按钮 */}
                                        <button
                                            onClick={(e) => handleUrge(e, task.id)}
                                            className="p-2 rounded-lg bg-orange-100 text-orange-600 hover:bg-orange-200 transition-colors opacity-0 group-hover:opacity-100"
                                            title="一键催办"
                                        >
                                            <Zap size={14} />
                                        </button>
                                        <ArrowRight size={14} className="text-gray-300 group-hover:text-indigo-500" />
                                    </div>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-6 text-gray-500">
                            <Send size={24} className="mx-auto mb-2 opacity-40" />
                            <p className="text-sm">暂无下发的任务</p>
                        </div>
                    )}
                </div>
            </div>

            {/* ======== 底部两列: 重要公告 + 今日日程 ======== */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 重要公告 */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                        <h2 className="font-bold text-gray-900 flex items-center">
                            <div className="p-2 bg-red-100 rounded-lg mr-3">
                                <Bell size={18} className="text-red-600" />
                            </div>
                            重要公告
                        </h2>
                        <Link to="/announcements" className="text-blue-600 text-sm hover:text-blue-700 flex items-center font-medium">
                            查看全部 <ArrowRight size={14} className="ml-1" />
                        </Link>
                    </div>
                    <div className="p-4">
                        {announcements.length > 0 ? (
                            <div className="space-y-2">
                                {announcements.map((item) => (
                                    <Link
                                        key={item.id}
                                        to={`/announcements/${item.id}`}
                                        className="block p-3 rounded-xl hover:bg-red-50/50 transition-all group border border-transparent hover:border-red-100"
                                    >
                                        <div className="flex items-start">
                                            {item.is_important === 1 && (
                                                <span className="px-2 py-0.5 bg-red-500 text-white text-xs rounded mr-2 font-medium">重要</span>
                                            )}
                                            <div className="flex-1 min-w-0">
                                                <p className="text-gray-900 font-medium truncate group-hover:text-red-600">{item.title}</p>
                                                <p className="text-xs text-gray-500 mt-1">{item.author_name} · {formatDate(item.created_at)}</p>
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-gray-500">
                                <Bell size={24} className="mx-auto mb-2 opacity-40" />
                                <p className="text-sm">暂无重要公告</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* 今日日程 */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                        <h2 className="font-bold text-gray-900 flex items-center">
                            <div className="p-2 bg-green-100 rounded-lg mr-3">
                                <Calendar size={18} className="text-green-600" />
                            </div>
                            今日日程
                        </h2>
                        <Link to="/schedules" className="text-blue-600 text-sm hover:text-blue-700 flex items-center font-medium">
                            查看全部 <ArrowRight size={14} className="ml-1" />
                        </Link>
                    </div>
                    <div className="p-4">
                        {todaySchedules.length > 0 ? (
                            <div className="space-y-2">
                                {todaySchedules.map((schedule) => (
                                    <div
                                        key={schedule.id}
                                        className="flex items-center p-3 rounded-xl bg-gradient-to-r from-green-50 to-emerald-50 border border-green-100"
                                    >
                                        <div className="text-center mr-4 min-w-[50px] py-1.5 bg-white rounded-lg shadow-sm">
                                            <p className="text-sm font-bold text-green-600">{schedule.start_time?.substring(0, 5)}</p>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-gray-900 font-medium truncate">{schedule.title}</p>
                                            {schedule.location && (
                                                <p className="text-xs text-gray-500 mt-0.5">📍 {schedule.location}</p>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-gray-500">
                                <Calendar size={24} className="mx-auto mb-2 opacity-40" />
                                <p className="text-sm">今天没有日程安排</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ======== AI 助理入口 ======== */}
            <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-2xl p-[2px] shadow-lg shadow-purple-200">
                <div className="bg-white rounded-2xl p-5 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg">
                            <Bot size={28} className="text-white" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">AI 智能助理</h3>
                            <p className="text-sm text-gray-500">智能分析、决策建议、工作摘要</p>
                        </div>
                    </div>
                    <button
                        onClick={() => navigate('/ai-assistant')}
                        className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-medium rounded-xl hover:shadow-lg transition-all"
                    >
                        <MessageSquare size={18} />
                        开始对话
                    </button>
                </div>
            </div>
        </div>
    );
}
