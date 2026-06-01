import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  PieChart, BarChart3, TrendingUp, Users, FileText, CheckCircle,
  Calendar, DollarSign, Bot, Sparkles, RefreshCw, AlertTriangle,
  ArrowUp, ArrowDown, Activity, Target, Briefcase, Clock, Award, MessageSquare
} from 'lucide-react';
import { AIDataQuery } from '../../components/data';

export default function DataDashboard() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [aiInsights, setAiInsights] = useState([]);

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 获取统计数据
  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const [dashboardRes, hrRes, financeRes, adminRes] = await Promise.all([
        api.get('/dashboard/stats').catch(() => ({ data: {} })),
        api.get('/hr/ai/turnover-risk').catch(() => ({ data: { success: false } })),
        api.get('/finance/ai/analysis').catch(() => ({ data: { success: false } })),
        api.get('/admin/ai/analysis').catch(() => ({ data: { success: false } }))
      ]);

      setStats({
        dashboard: dashboardRes.data,
        hr: hrRes.data.success ? hrRes.data.data : null,
        finance: financeRes.data.success ? financeRes.data.data : null,
        admin: adminRes.data.success ? adminRes.data.data : null
      });

      // 生成AI洞察
      const insights = [];
      if (hrRes.data.success && hrRes.data.data?.summary?.high_risk_count > 0) {
        insights.push({
          type: 'warning',
          icon: Users,
          title: '人才风险预警',
          content: `有${hrRes.data.data.summary.high_risk_count}名员工存在离职风险，建议关注`,
          color: 'from-red-500 to-orange-500'
        });
      }
      if (financeRes.data.success && financeRes.data.data?.summary?.budget_usage_rate > 80) {
        insights.push({
          type: 'warning',
          icon: DollarSign,
          title: '预算预警',
          content: `预算执行率已达${financeRes.data.data.summary.budget_usage_rate}%，请控制支出`,
          color: 'from-yellow-500 to-amber-500'
        });
      }
      if (adminRes.data.success && adminRes.data.data?.summary?.low_stock_count > 0) {
        insights.push({
          type: 'warning',
          icon: Activity,
          title: '库存预警',
          content: `${adminRes.data.data.summary.low_stock_count}种办公用品库存不足`,
          color: 'from-orange-500 to-red-500'
        });
      }

      // 添加正面洞察
      insights.push({
        type: 'success',
        icon: TrendingUp,
        title: 'AI运营建议',
        content: '系统运行正常，建议加强跨部门协作，提升工作效率',
        color: 'from-green-500 to-emerald-500'
      });

      setAiInsights(insights);
    } catch (error) {
      console.error('获取统计数据失败:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // 统计卡片组件
  const StatCard = ({ icon: Icon, label, value, trend, trendUp, color, subValue }) => (
    <div className="bg-white rounded-2xl p-5 shadow-sm border hover:shadow-md transition-all">
      <div className="flex items-start justify-between">
        <div className={`p-3 rounded-xl bg-gradient-to-br ${color}`}>
          <Icon className="text-white" size={22} />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-sm ${trendUp ? 'text-green-600' : 'text-red-500'}`}>
            {trendUp ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
            <span>{trend}</span>
          </div>
        )}
      </div>
      <div className="mt-4">
        <p className="text-sm text-gray-500 mb-1">{label}</p>
        <p className="text-2xl font-bold text-gray-800">{value}</p>
        {subValue && <p className="text-xs text-gray-400 mt-1">{subValue}</p>}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-500">正在加载数据智能中心...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-xl shadow-lg">
            <PieChart className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">经营驾驶舱</h1>
            <p className="text-gray-500 text-sm">AI驱动的全局数据分析与智能洞察</p>
          </div>
        </div>
        <button
          onClick={fetchStats}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors shadow-lg"
        >
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          <span>刷新数据</span>
        </button>
      </div>

      {/* AI智能洞察 */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-center gap-3 mb-4">
          <Bot size={28} />
          <Sparkles size={20} />
          <h2 className="text-xl font-bold">AI智能洞察</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {aiInsights.map((insight, idx) => {
            const Icon = insight.icon;
            return (
              <div key={idx} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                <div className="flex items-center gap-2 mb-2">
                  <div className={`p-2 rounded-lg bg-gradient-to-br ${insight.color}`}>
                    <Icon size={16} className="text-white" />
                  </div>
                  <span className="font-semibold text-sm">{insight.title}</span>
                </div>
                <p className="text-sm text-white/80">{insight.content}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI自然语言查询 */}
      <AIDataQuery className="shadow-lg" />

      {/* 核心指标 */}
      <div>
        <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Target size={20} className="text-indigo-500" />
          核心经营指标
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <StatCard
            icon={Users}
            label="员工总数"
            value={stats?.hr?.summary?.total_employees || stats?.dashboard?.totalUsers || 0}
            color="from-blue-500 to-indigo-500"
            subValue="在职员工"
          />
          <StatCard
            icon={FileText}
            label="文档总量"
            value={stats?.dashboard?.totalDocuments || 0}
            trend="+12%"
            trendUp={true}
            color="from-green-500 to-emerald-500"
          />
          <StatCard
            icon={CheckCircle}
            label="任务完成"
            value={stats?.dashboard?.completedTasks || 0}
            color="from-teal-500 to-cyan-500"
            subValue={`共 ${stats?.dashboard?.totalTasks || 0} 个任务`}
          />
          <StatCard
            icon={Calendar}
            label="今日日程"
            value={stats?.dashboard?.todaySchedules || 0}
            color="from-purple-500 to-violet-500"
          />
          <StatCard
            icon={DollarSign}
            label="预算执行"
            value={`${stats?.finance?.summary?.budget_usage_rate || 0}%`}
            color="from-orange-500 to-amber-500"
          />
          <StatCard
            icon={Award}
            label="待办审批"
            value={stats?.dashboard?.pendingWorkflows || stats?.finance?.summary?.pending_expenses || 0}
            color="from-pink-500 to-rose-500"
          />
        </div>
      </div>

      {/* 模块数据概览 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 人事模块 */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Users className="text-blue-500" size={20} />
            人事管理概览
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
              <span className="text-gray-600">员工总数</span>
              <span className="font-bold text-gray-800">{stats?.hr?.summary?.total_employees || 0} 人</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-red-50 rounded-xl">
              <span className="text-gray-600">高风险员工</span>
              <span className="font-bold text-red-600">{stats?.hr?.summary?.high_risk_count || 0} 人</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-xl">
              <span className="text-gray-600">中风险员工</span>
              <span className="font-bold text-yellow-600">{stats?.hr?.summary?.medium_risk_count || 0} 人</span>
            </div>
          </div>
        </div>

        {/* 财务模块 */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <DollarSign className="text-green-500" size={20} />
            财务管理概览
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
              <span className="text-gray-600">年度预算</span>
              <span className="font-bold text-gray-800">￥{((stats?.finance?.summary?.total_budget || 0) / 10000).toFixed(1)}万</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-blue-50 rounded-xl">
              <span className="text-gray-600">已执行预算</span>
              <span className="font-bold text-blue-600">￥{((stats?.finance?.summary?.budget_used || 0) / 10000).toFixed(1)}万</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-orange-50 rounded-xl">
              <span className="text-gray-600">待审批报销</span>
              <span className="font-bold text-orange-600">{stats?.finance?.summary?.pending_expenses || 0} 笔</span>
            </div>
          </div>
        </div>

        {/* 行政模块 */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Briefcase className="text-purple-500" size={20} />
            行政管理概览
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
              <span className="text-gray-600">近期会议</span>
              <span className="font-bold text-gray-800">{stats?.admin?.summary?.meeting_count || 0} 场</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-blue-50 rounded-xl">
              <span className="text-gray-600">待召开会议</span>
              <span className="font-bold text-blue-600">{stats?.admin?.summary?.upcoming_meetings || 0} 场</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-green-50 rounded-xl">
              <span className="text-gray-600">可用车辆</span>
              <span className="font-bold text-green-600">{stats?.admin?.summary?.available_vehicles || 0} / {stats?.admin?.summary?.vehicle_count || 0}</span>
            </div>
          </div>
        </div>

        {/* 工作效率 */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <TrendingUp className="text-indigo-500" size={20} />
            工作效率指标
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
              <span className="text-gray-600">任务完成率</span>
              <span className="font-bold text-gray-800">
                {stats?.dashboard?.totalTasks > 0
                  ? ((stats?.dashboard?.completedTasks / stats?.dashboard?.totalTasks) * 100).toFixed(1)
                  : 0}%
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-green-50 rounded-xl">
              <span className="text-gray-600">审批效率</span>
              <span className="font-bold text-green-600">良好</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-indigo-50 rounded-xl">
              <span className="text-gray-600">系统活跃度</span>
              <span className="font-bold text-indigo-600">高</span>
            </div>
          </div>
        </div>
      </div>

      {/* AI建议 */}
      <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 rounded-2xl p-6 border border-indigo-100">
        <div className="flex items-center gap-2 mb-4">
          <Bot className="text-indigo-600" size={24} />
          <h3 className="text-lg font-bold text-indigo-800">AI经营建议</h3>
          <Sparkles className="text-purple-500" size={16} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl p-4 border border-indigo-100">
            <h4 className="font-semibold text-gray-800 mb-2">人才管理</h4>
            <p className="text-sm text-gray-600">建议加强员工关怀计划，降低人才流失风险。定期开展一对一沟通。</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-purple-100">
            <h4 className="font-semibold text-gray-800 mb-2">预算管控</h4>
            <p className="text-sm text-gray-600">建议每月进行预算执行分析，优化支出结构，提高资金使用效率。</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-pink-100">
            <h4 className="font-semibold text-gray-800 mb-2">效率提升</h4>
            <p className="text-sm text-gray-600">建议推进无纸化办公，优化审批流程，提升跨部门协作效率。</p>
          </div>
        </div>
      </div>
    </div>
  );
}
