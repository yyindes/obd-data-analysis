import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  FileText,
  CheckSquare,
  Calendar,
  Bell,
  GitBranch,
  Clock,
  TrendingUp,
  Users,
  ArrowRight,
  Plus,
  AlertCircle,
  CheckCircle,
  XCircle,
  Sparkles,
  Zap,
  Activity,
  Mail,
  Inbox,
  Bot,
  Video,
  RefreshCw,
  MessageSquare,
  Lightbulb,
  Target
} from 'lucide-react';
import api, { emailAPI } from '../services/api';
import toast from 'react-hot-toast';
import { PageLoader } from '../components/ui/PageLoader';
import TaskPulse from '../components/tasks/TaskPulse';
import ExecutiveCockpit from '../components/dashboard/ExecutiveCockpit';
import DepartmentCommand from '../components/dashboard/DepartmentCommand';
import ExecutiveWorkstation from '../components/dashboard/ExecutiveWorkstation';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [pendingTasks, setPendingTasks] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [todaySchedules, setTodaySchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [emailStats, setEmailStats] = useState({ hasAccount: false, unreadCount: 0 });

  // 工作台折叠状态 (默认逻辑: 领导层默认折叠, 员工默认展开)
  const isExecutive = user?.role === 'admin' || user?.role === 'superadmin' || ['总经理', '董事长', '副总经理', '部长'].some(p => user?.position?.includes(p));
  const [isWorkstationExpanded, setIsWorkstationExpanded] = useState(!isExecutive);

  // 如果状态依赖于 user 加载，使用 Effect 修正初始值
  useEffect(() => {
    if (user) {
      const _isExecutive = user.role === 'admin' || user.role === 'superadmin' || ['总经理', '董事长', '副总经理', '部长'].some(p => user?.position?.includes(p));
      // 仅当从未手动设置过时才应用默认值 (这里简化为每次加载重置，实际项目可用 localStorage 持久化)
      setIsWorkstationExpanded(!_isExecutive);
    }
  }, [user]);

  // AI智能摘要状态
  const [aiSummary, setAiSummary] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showAiChat, setShowAiChat] = useState(false);
  const [siteConfig, setSiteConfig] = useState({ system_name: '', system_logo: '' });

  useEffect(() => {
    loadDashboardData();
    loadAiSummary();
    // 加载系统配置
    api.get('/settings/public-config')
      .then(res => {
        if (res.data) {
          setSiteConfig({
            system_name: res.data.system_name || '',
            system_logo: res.data.system_logo || ''
          });
        }
      })
      .catch(() => { });
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      // 并行加载所有数据
      const [statsRes, tasksRes, approvalsRes, announcementsRes, schedulesRes, emailRes] = await Promise.all([
        api.get('/dashboard/stats').catch(() => ({ data: null })),
        api.get('/tasks?status=todo,pending,in_progress&limit=5').catch(() => ({ data: { data: [] } })),
        api.get('/workflow/pending?limit=5').catch(() => ({ data: { data: [] } })),
        api.get('/announcements?limit=5').catch(() => ({ data: { data: [] } })),
        api.get('/schedules/today').catch(() => ({ data: [] })),
        emailAPI.getAccount().catch(() => ({ data: null })),
      ]);

      if (statsRes.data) setStats(statsRes.data);
      if (tasksRes.data?.data) setPendingTasks(tasksRes.data.data);
      if (approvalsRes.data?.data) setPendingApprovals(approvalsRes.data.data);
      if (announcementsRes.data?.data) setAnnouncements(announcementsRes.data.data);
      if (schedulesRes.data) setTodaySchedules(Array.isArray(schedulesRes.data) ? schedulesRes.data : []);

      // 处理邮件数据
      if (emailRes.data) {
        setEmailStats({ hasAccount: true, unreadCount: emailRes.data.unread_count || 0 });
      }

    } catch (error) {
      console.error('Load dashboard error:', error);
    } finally {
      setLoading(false);
    }
  };

  // 加载AI智能摘要
  const loadAiSummary = async (forceRefresh = false) => {
    try {
      setAiLoading(true);
      const res = await api.get('/ai/daily-summary');
      if (res.data?.success) {
        setAiSummary(res.data.data);
      }
    } catch (error) {
      console.log('AI summary not available:', error.message);
    } finally {
      setAiLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  };

  const formatTime = (timeStr) => {
    return timeStr?.substring(0, 5) || '';
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return '早上好';
    if (hour < 18) return '下午好';
    return '晚上好';
  };

  const quickActions = [
    { icon: FileText, label: '新建文档', path: '/documents/new', gradient: 'from-blue-500 to-cyan-500', shadow: 'shadow-blue-200' },
    { icon: GitBranch, label: '发起审批', path: '/workflow/new', gradient: 'from-green-500 to-emerald-500', shadow: 'shadow-green-200' },
    { icon: CheckSquare, label: '创建任务', path: '/tasks', gradient: 'from-purple-500 to-pink-500', shadow: 'shadow-purple-200' },
    { icon: Video, label: '会议管理', path: '/admin/meetings', gradient: 'from-amber-500 to-orange-500', shadow: 'shadow-amber-200' },
  ];

  if (loading) {
    return <PageLoader loading={true} skeleton="dashboard" />;
  }

  // 渲染工作台内容 (包括快捷操作、统计卡片、AI摘要、任务列表等)
  const renderWorkstationContent = () => (
    <div className="space-y-6 animate-in fade-in slide-in-from-top-4 duration-300">
      {/* 快捷操作 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {quickActions.map((action) => (
          <Link
            key={action.path}
            to={action.path}
            className="group relative overflow-hidden bg-white rounded-2xl p-5 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100"
          >
            <div className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-5 transition-opacity" />
            <div className={`bg-gradient-to-br ${action.gradient} p-3 rounded-xl text-white mb-4 w-fit shadow-lg ${action.shadow} group-hover:scale-110 transition-transform`}>
              <action.icon size={24} />
            </div>
            <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
              {action.label}
            </h3>
            <ArrowRight size={16} className="absolute bottom-5 right-5 text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
          </Link>
        ))}
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl p-5 shadow-sm hover:shadow-lg transition-all border border-gray-100 group">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">知识文档</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats?.documents || 0}</p>
            </div>
            <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl shadow-lg shadow-blue-200 group-hover:scale-110 transition-transform">
              <FileText className="text-white" size={24} />
            </div>
          </div>
          <div className="mt-3 flex items-center text-xs text-green-600">
            <TrendingUp size={12} className="mr-1" />
            正在增长
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 shadow-sm hover:shadow-lg transition-all border border-gray-100 group cursor-pointer" onClick={() => navigate('/tasks?status=todo,pending,in_progress')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">待办任务</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats?.my_pending_tasks || 0}</p>
            </div>
            <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl shadow-lg shadow-purple-200 group-hover:scale-110 transition-transform">
              <CheckSquare className="text-white" size={24} />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center text-xs text-gray-500">
              <Clock size={12} className="mr-1" />
              需要处理
            </div>
            {stats?.overdue_tasks > 0 && (
              <span className="text-xs font-bold text-red-500 animate-pulse">
                {stats.overdue_tasks} 逾期
              </span>
            )}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 shadow-sm hover:shadow-lg transition-all border border-gray-100 group cursor-pointer" onClick={() => navigate('/workflow/pending')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">待审批</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats?.pending_approvals || 0}</p>
            </div>
            <div className="p-3 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl shadow-lg shadow-orange-200 group-hover:scale-110 transition-transform">
              <GitBranch className="text-white" size={24} />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center text-xs text-orange-600">
              <Zap size={12} className="mr-1" />
              等待处理
            </div>
            {stats?.urgent_tasks > 0 && (
              <span className="text-xs font-bold text-amber-600">
                {stats.urgent_tasks} 紧急
              </span>
            )}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 shadow-sm hover:shadow-lg transition-all border border-gray-100 group">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">今日日程</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{todaySchedules.length}</p>
            </div>
            <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl shadow-lg shadow-green-200 group-hover:scale-110 transition-transform">
              <Calendar className="text-white" size={24} />
            </div>
          </div>
          <div className="mt-3 flex items-center text-xs text-green-600">
            <Calendar size={12} className="mr-1" />
            今天安排
          </div>
        </div>
        <Link to="/email" className="bg-white rounded-2xl p-5 shadow-sm hover:shadow-lg transition-all border border-gray-100 group">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">企业邮箱</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">
                {emailStats.hasAccount ? (emailStats.unreadCount || 0) : '-'}
              </p>
            </div>
            <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl shadow-lg shadow-indigo-200 group-hover:scale-110 transition-transform">
              <Mail className="text-white" size={24} />
            </div>
          </div>
          <div className="mt-3 flex items-center text-xs text-indigo-600">
            <Inbox size={12} className="mr-1" />
            {emailStats.hasAccount ? '未读邮件' : '点击配置'}
          </div>
        </Link>
      </div>

      {/* 智能辅助与动态监控 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI智能摘要卡片 */}
        <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-2xl p-[2px] shadow-lg shadow-purple-200 h-full">
          <div className="bg-white rounded-2xl p-5 h-full">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg">
                  <Bot size={22} className="text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">AI 智能摘要</h3>
                  <p className="text-xs text-gray-500">基于您的工作数据智能生成</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => loadAiSummary(true)}
                  disabled={aiLoading}
                  className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors disabled:opacity-50"
                  title="刷新摘要"
                >
                  <RefreshCw size={18} className={aiLoading ? 'animate-spin' : ''} />
                </button>
                <button
                  onClick={() => navigate('/ai-assistant')}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-sm font-medium rounded-lg hover:shadow-lg transition-all"
                >
                  <MessageSquare size={16} />
                  询问AI
                </button>
              </div>
            </div>

            {aiLoading && !aiSummary ? (
              <div className="flex items-center justify-center py-8">
                <div className="flex items-center gap-3 text-purple-600">
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-purple-600 border-t-transparent"></div>
                  <span className="text-sm">AI正在分析您的工作数据...</span>
                </div>
              </div>
            ) : aiSummary ? (
              <div className="space-y-4">
                {/* AI摘要内容 */}
                <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-4 border border-indigo-100">
                  <div className="flex items-start gap-3">
                    <Lightbulb size={20} className="text-indigo-600 flex-shrink-0 mt-0.5" />
                    <p className="text-gray-700 leading-relaxed text-sm">
                      {aiSummary.summary}
                    </p>
                  </div>
                </div>

                {/* 统计标签 - 现在可点击直达 */}
                <div className="flex flex-wrap gap-2">
                  {aiSummary.stats?.overdueTasks > 0 && (
                    <button
                      onClick={() => navigate('/tasks?status=todo,pending,in_progress')}
                      className="inline-flex items-center px-3 py-1.5 bg-red-50 text-red-700 text-xs font-medium rounded-full border border-red-200 hover:bg-red-100 transition-colors"
                    >
                      <AlertCircle size={12} className="mr-1.5" />
                      {aiSummary.stats.overdueTasks} 逾期任务
                    </button>
                  )}
                  {aiSummary.stats?.pendingTasks > 0 && (
                    <button
                      onClick={() => navigate('/tasks?status=todo,pending,in_progress')}
                      className="inline-flex items-center px-3 py-1.5 bg-purple-50 text-purple-700 text-xs font-medium rounded-full border border-purple-200 hover:bg-purple-100 transition-colors"
                    >
                      <Target size={12} className="mr-1.5" />
                      {aiSummary.stats.pendingTasks} 待办
                    </button>
                  )}
                  {aiSummary.stats?.todaySchedules > 0 && (
                    <button
                      onClick={() => navigate('/schedules')}
                      className="inline-flex items-center px-3 py-1.5 bg-green-50 text-green-700 text-xs font-medium rounded-full border border-green-200 hover:bg-green-100 transition-colors"
                    >
                      <Calendar size={12} className="mr-1.5" />
                      {aiSummary.stats.todaySchedules} 日程
                    </button>
                  )}
                </div>

                {/* 重点关注 (在左右布局中简化显示) */}
                {(aiSummary.highlights?.urgentTasks?.length > 0 || aiSummary.highlights?.nextSchedule) && (
                  <div className="space-y-2">
                    {aiSummary.highlights?.urgentTasks?.length > 0 && (
                      <div className="bg-amber-50 rounded-lg p-2 border border-amber-200">
                        <p className="text-[10px] font-bold text-amber-800 uppercase tracking-wider mb-1">重点任务</p>
                        <p className="text-xs text-amber-700 truncate">• {aiSummary.highlights.urgentTasks[0].title}</p>
                      </div>
                    )}
                    {aiSummary.highlights?.nextSchedule && (
                      <div className="bg-emerald-50 rounded-lg p-2 border border-emerald-200">
                        <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider mb-1">最近日程</p>
                        <p className="text-xs text-emerald-700 truncate">
                          {aiSummary.highlights.nextSchedule.start_time?.substring(0, 5)} - {aiSummary.highlights.nextSchedule.title}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-gray-500">
                <Bot size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm">点击刷新获取AI智能摘要</p>
              </div>
            )}
          </div>
        </div>

        {/* 协作脉动 */}
        <div className="h-full">
          <TaskPulse />
        </div>
      </div>

      {/* 内容区域 */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* 待办任务 */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
            <h2 className="font-bold text-gray-900 flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg mr-3">
                <CheckSquare size={18} className="text-purple-600" />
              </div>
              我的任务
            </h2>
            <Link to="/tasks?status=todo,pending,in_progress" className="text-blue-600 text-sm hover:text-blue-700 flex items-center font-medium">
              查看全部 <ArrowRight size={14} className="ml-1" />
            </Link>
          </div>
          <div className="p-3">
            {pendingTasks.length > 0 ? (
              <div className="space-y-1">
                {pendingTasks.map((task) => (
                  <Link
                    key={task.id}
                    to={`/tasks/${task.id}`}
                    className="flex items-center p-2 rounded-lg hover:bg-gradient-to-r hover:from-gray-50 hover:to-purple-50 transition-all group"
                  >
                    <div className={`w-2 h-2 rounded-full mr-3 shadow-sm ${task.priority === 'high' ? 'bg-red-500 shadow-red-200' :
                      task.priority === 'medium' ? 'bg-yellow-500 shadow-yellow-200' : 'bg-gray-400'
                      }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-gray-900 text-sm font-medium truncate group-hover:text-purple-600 transition-colors">{task.title}</p>
                    </div>
                    <span className="text-[10px] text-gray-400 mr-2">
                      {task.due_date ? formatDate(task.due_date) : ''}
                    </span>
                    <ArrowRight size={14} className="text-gray-300 group-hover:text-purple-500 transition-all" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-green-100 rounded-full mx-auto flex items-center justify-center mb-3">
                  <CheckCircle size={32} className="text-green-500" />
                </div>
                <p className="text-gray-500">暂无待办或进行中的任务</p>
              </div>
            )}
          </div>
        </div>

        {/* 待审批 */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
            <h2 className="font-bold text-gray-900 flex items-center">
              <div className="p-2 bg-orange-100 rounded-lg mr-3">
                <GitBranch size={18} className="text-orange-600" />
              </div>
              待我审批
            </h2>
            <Link to="/workflow/pending" className="text-blue-600 text-sm hover:text-blue-700 flex items-center font-medium">
              查看全部 <ArrowRight size={14} className="ml-1" />
            </Link>
          </div>
          <div className="p-3">
            {pendingApprovals.length > 0 ? (
              <div className="space-y-1">
                {pendingApprovals.map((item) => (
                  <Link
                    key={item.id}
                    to={`/workflow/${item.id}`}
                    className="flex items-center p-2 rounded-lg hover:bg-gradient-to-r hover:from-gray-50 hover:to-orange-50 transition-all group"
                  >
                    <div className="p-1.5 bg-gradient-to-br from-orange-400 to-amber-400 rounded-md mr-3 shadow-sm">
                      <GitBranch size={12} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-gray-900 text-sm font-medium truncate group-hover:text-orange-600 transition-colors">{item.title}</p>
                    </div>
                    <span className="text-[10px] text-gray-400 mr-2">
                      {item.creator_name}
                    </span>
                    <ArrowRight size={14} className="text-gray-300 group-hover:text-orange-500 transition-all" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-green-100 rounded-full mx-auto flex items-center justify-center mb-3">
                  <CheckCircle size={32} className="text-green-500" />
                </div>
                <p className="text-gray-500">暂无待审批事项</p>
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
          <div className="p-5">
            {todaySchedules.length > 0 ? (
              <div className="space-y-3">
                {todaySchedules.map((schedule) => (
                  <div
                    key={schedule.id}
                    className="flex items-center p-3 rounded-xl bg-gradient-to-r from-green-50 to-emerald-50 border border-green-100"
                  >
                    <div className="text-center mr-4 min-w-[60px] py-2 bg-white rounded-lg shadow-sm">
                      <p className="text-lg font-bold text-green-600">
                        {formatTime(schedule.start_time)}
                      </p>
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
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-gray-100 rounded-full mx-auto flex items-center justify-center mb-3">
                  <Calendar size={32} className="text-gray-400" />
                </div>
                <p className="text-gray-500">今天没有日程安排</p>
              </div>
            )}
          </div>
        </div>

        {/* 最新公告 */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
            <h2 className="font-bold text-gray-900 flex items-center">
              <div className="p-2 bg-red-100 rounded-lg mr-3">
                <Bell size={18} className="text-red-600" />
              </div>
              最新公告
            </h2>
            <Link to="/announcements" className="text-blue-600 text-sm hover:text-blue-700 flex items-center font-medium">
              查看全部 <ArrowRight size={14} className="ml-1" />
            </Link>
          </div>
          <div className="p-5">
            {announcements.length > 0 ? (
              <div className="space-y-3">
                {announcements.map((item) => (
                  <Link
                    key={item.id}
                    to={`/announcements/${item.id}`}
                    className="block p-3 rounded-xl hover:bg-gradient-to-r hover:from-gray-50 hover:to-red-50 transition-all group"
                  >
                    <div className="flex items-start">
                      {item.is_important === 1 && (
                        <span className="px-2 py-1 bg-gradient-to-r from-red-500 to-pink-500 text-white text-xs rounded-lg mr-2 font-medium shadow-sm">
                          重要
                        </span>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-900 font-medium truncate group-hover:text-red-600 transition-colors">{item.title}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {item.author_name} · {formatDate(item.created_at)}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-gray-100 rounded-full mx-auto flex items-center justify-center mb-3">
                  <Bell size={32} className="text-gray-400" />
                </div>
                <p className="text-gray-500">暂无公告</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-6">
      {/* 顶部标题与欢迎区域 */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 rounded-2xl shadow-xl shadow-indigo-200/50 border border-white/10 text-white isolate transition-all duration-300 hover:shadow-indigo-200/70">
        {/* 背景装饰 */}
        <div className="absolute inset-0 bg-white/5 opacity-30 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '32px 32px' }}></div>
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl mix-blend-overlay pointer-events-none animate-pulse-slow" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-blue-500/30 rounded-full blur-3xl mix-blend-overlay pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 p-6">
          {/* 左侧: 核心标题区 + 关键指标 */}
          <div className="flex-1 flex flex-col md:flex-row md:items-center gap-6 md:gap-12">
            <div className="flex items-center gap-5">
              <div className="p-3 bg-white/15 backdrop-blur-md rounded-2xl shadow-inner border border-white/20">
                {isWorkstationExpanded ? <Users size={32} className="text-white drop-shadow-md" /> :
                  (user?.role === 'admin' || user?.role === 'superadmin' || ['总经理', '董事长', '副总经理'].includes(user?.position)) ? <Activity size={32} className="text-white drop-shadow-md" /> :
                    user?.position?.includes('部长') ? <Target size={32} className="text-white drop-shadow-md" /> :
                      <Zap size={32} className="text-white drop-shadow-md" />}
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white mb-1 drop-shadow-sm">
                  {isWorkstationExpanded ? '个人工作台' :
                    (user?.role === 'admin' || user?.role === 'superadmin' || ['总经理', '董事长', '副总经理'].includes(user?.position)) ? '战略驾驶舱' :
                      user?.position?.includes('部长') ? (user.department_name || user.position.replace('部长', '') || '部门作战室') :
                        siteConfig.system_name || '智能办公系统'}
                </h1>
                <p className="text-blue-100/90 text-sm font-medium flex items-center gap-2">
                  <span className="opacity-80">{getGreeting()}，{user?.real_name || user?.username || '用户'}</span>
                </p>
              </div>
            </div>

            {/* 中间: 状态概览 (填补空白) */}
            <div className="flex items-center gap-3">
              <div className={`flex items-center gap-3 px-5 py-2.5 rounded-xl border transition-all ${stats?.my_pending_tasks > 0 ? 'bg-white/15 border-white/20 shadow-lg' : 'bg-white/5 border-white/5 opacity-60'}`}>
                <div className="flex flex-col">
                  <span className="text-xs text-blue-100 uppercase tracking-wider font-semibold">进行中任务</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold font-mono text-white">{stats?.my_pending_tasks || 0}</span>
                    <span className="text-xs text-blue-200">项</span>
                  </div>
                </div>
              </div>

              <div className={`flex items-center gap-3 px-5 py-2.5 rounded-xl border transition-all ${stats?.pending_approvals > 0 ? 'bg-white/15 border-white/20 shadow-lg' : 'bg-white/5 border-white/5 opacity-60'}`}>
                <div className="flex flex-col">
                  <span className="text-xs text-orange-100 uppercase tracking-wider font-semibold">待审批</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold font-mono text-white">{stats?.pending_approvals || 0}</span>
                    <span className="text-xs text-orange-200">项</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 右侧: Logo 展示 (针对普通员工) 或 栏目标签按钮 (针对管理层) */}
          <div className="relative z-10 flex items-center gap-4">
            {/* 如果是非管理层，直接显示公司 Logo */}
            {!isExecutive ? (
              <div className="flex items-center opacity-90 hover:opacity-100 transition-opacity">
                <img
                  src={siteConfig.system_logo || '/logo.png'}
                  alt="Logo"
                  className="w-24 h-24 object-contain drop-shadow-lg"
                  onError={(e) => { e.target.src = '/logo.png'; }}
                />
              </div>
            ) : (
              <div className="flex items-center gap-3">
                {/* 数据看板按钮 (仅当有管理视图时显示) */}
                <button
                  onClick={() => setIsWorkstationExpanded(false)}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-medium text-sm transition-all border ${!isWorkstationExpanded
                    ? 'bg-white text-blue-600 border-white shadow-md'
                    : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                    }`}
                >
                  <Activity size={16} />
                  数据看板
                </button>
                {/* 个人工作台按钮 */}
                <button
                  onClick={() => setIsWorkstationExpanded(true)}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-medium text-sm transition-all border ${isWorkstationExpanded
                    ? 'bg-white text-blue-600 border-white shadow-md'
                    : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                    }`}
                >
                  <Users size={16} />
                  个人工作台
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 动态角色看板/个人工作台 - 互斥显示，带稳定高度防止抖动 */}
      <div className="min-h-[calc(100vh-280px)]">
        {!isWorkstationExpanded && (
          (user?.role === 'admin' || user?.role === 'superadmin' || ['总经理', '董事长', '副总经理'].includes(user?.position)) ? (
            <ExecutiveCockpit hideTitle />
          ) : user?.position?.includes('部长') ? (
            <DepartmentCommand hideTitle />
          ) : null
        )}

        {/* 个人工作区 - 根据角色显示不同内容 */}
        {isWorkstationExpanded && (
          (user?.role === 'admin' || user?.role === 'superadmin' || ['总经理', '董事长', '副总经理'].includes(user?.position)) ? (
            <ExecutiveWorkstation />
          ) : renderWorkstationContent()
        )}
      </div>

    </div>
  );
}
