import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { workflowAPI } from '../../services/api';
import {
    Clock, CheckCircle, Plus, Zap, AlertCircle, ArrowRight,
    TrendingUp, Activity, FileText, CheckSquare, XCircle, LayoutGrid, Sun, Cloud,
    Workflow, Edit3, BarChart3, Shield
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader from '../../components/common/PageHeader';

// Icon mapping helper (same as WorkflowList)
import {
    Users, DollarSign, Briefcase, Building, Package, Truck, Stamp
} from 'lucide-react';

const IconMap = { FileText, Users, DollarSign, Briefcase, Building, Package, Truck, Stamp, Workflow };
const getIcon = (iconName) => IconMap[iconName] || FileText;


export default function WorkflowHome() {
    const navigate = useNavigate();
    const location = useLocation(); // Hook for checking active tab
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    // Tabs config from WorkflowList to unify header
    const tabs = [
        { path: '/workflow', label: '概览', icon: LayoutGrid },
        { path: '/workflow/new', label: '发起申请', icon: Plus },
        { path: '/workflow/my', label: '我的申请', icon: FileText },
        { path: '/workflow/pending', label: '待我审批', icon: Clock },
        { path: '/workflow/drafts', label: '草稿箱', icon: Edit3 },
        { path: '/workflow/stats', label: '审批效能', icon: BarChart3, adminOnly: true },
        { path: '/workflow/delegation', label: '委托设置', icon: Shield }
    ];

    useEffect(() => {
        loadHomeData();
    }, []);

    const loadHomeData = async () => {
        try {
            const res = await workflowAPI.getHome();
            setData(res.data);
        } catch (error) {
            console.error('Home load error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleQuickApprove = async (id, e) => {
        e.stopPropagation();
        try {
            await workflowAPI.approve(id, { comment: '快速通过' });
            toast.success('已通过');
            loadHomeData();
        } catch (error) {
            toast.error('操作失败');
        }
    };

    const handleQuickReject = async (id, e) => {
        e.stopPropagation();
        const reason = prompt('请输入拒绝理由:');
        if (!reason) return;
        try {
            await workflowAPI.reject(id, { comment: reason });
            toast.success('已驳回');
            loadHomeData();
        } catch (error) {
            toast.error('操作失败');
        }
    };

    const formatDate = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return '早上好';
        if (hour < 18) return '下午好';
        return '晚上好';
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20 min-h-[400px]">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-orange-500 border-t-transparent"></div>
            </div>
        );
    }

    if (!data) return null;

    return (
        <div className="space-y-6">

            {/* 1. Page Header (Simplified & Themed) */}
            <PageHeader
                title="工作流审批"
                icon={<Workflow size={20} />}
                gradient="from-orange-600 via-orange-500 to-amber-500"
                stats={[
                    { label: '待我审批', value: data.stats.pending_approvals, icon: Clock },
                    { label: '进行中', value: data.stats.my_active, icon: Activity },
                    { label: '本月已办', value: data.stats.completed_month, icon: CheckCircle }
                ]}
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column (2/3) */}
                <div className="lg:col-span-2 space-y-8">

                    {/* 2. Function Navigation Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                        {[
                            { path: '/workflow/new', label: '发起申请', icon: Plus, color: 'text-white', bg: 'bg-gradient-to-br from-blue-500 to-indigo-600', shadow: 'shadow-blue-200' },
                            { path: '/workflow/my', label: '我的申请', icon: FileText, color: 'text-indigo-600', bg: 'bg-white', shadow: 'shadow-gray-200' },
                            { path: '/workflow/pending', label: '待我审批', icon: Clock, color: 'text-rose-600', bg: 'bg-white', shadow: 'shadow-gray-200' },
                            { path: '/workflow/drafts', label: '草稿箱', icon: Edit3, color: 'text-amber-600', bg: 'bg-white', shadow: 'shadow-gray-200' },
                            { path: '/workflow/delegation', label: '委托设置', icon: Shield, color: 'text-purple-600', bg: 'bg-white', shadow: 'shadow-gray-200' }
                        ].map((item, idx) => (
                            <div
                                key={idx}
                                onClick={() => navigate(item.path)}
                                className={`${item.bg} p-4 rounded-2xl border border-gray-100 shadow-sm ${item.shadow} hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer flex flex-col items-center justify-center gap-2 group relative overflow-hidden`}
                            >
                                <div className={`relative z-10 w-10 h-10 rounded-full ${item.label === '发起申请' ? 'bg-white/20' : 'bg-gray-50'} flex items-center justify-center ${item.color} group-hover:scale-110 transition-transform`}>
                                    <item.icon size={20} />
                                </div>
                                <span className={`relative z-10 text-xs font-bold ${item.label === '发起申请' ? 'text-white' : 'text-gray-700'}`}>{item.label}</span>
                                {item.label === '发起申请' && <div className="absolute top-0 right-0 w-16 h-16 bg-white/10 rounded-full -mr-8 -mt-8 pointer-events-none"></div>}
                            </div>
                        ))}
                    </div>

                    {/* 3. Categorized Workflow Launcher */}
                    <section className="space-y-6">


                        {/* Recent & Popular (Optimized Layout) */}
                        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm relative overflow-hidden">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-gradient-to-br from-amber-100 to-orange-100 text-amber-600 rounded-xl">
                                        <Zap size={20} />
                                    </div>
                                    <h3 className="text-lg font-bold text-gray-900">快捷发起</h3>
                                </div>
                                <button onClick={() => navigate('/workflow/new')} className="text-xs text-gray-500 hover:text-orange-600 font-bold flex items-center gap-1 transition-colors">
                                    全部流程 <ArrowRight size={12} />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                {data.recent_templates.slice(0, 7).map(template => { // Show max 7 + 1 'More'
                                    const Icon = getIcon(template.icon);
                                    // Assign color based on category logic (mocked here or derived)
                                    const isFinance = ['报销', '付款', '采购'].some(k => template.name.includes(k));
                                    const isHR = ['请假', '招聘', '入职'].some(k => template.name.includes(k));
                                    const iconBg = isFinance ? 'bg-green-50 text-green-600' : isHR ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-orange-600';

                                    return (
                                        <div
                                            key={template.id}
                                            onClick={() => navigate(`/workflow/new?template=${template.id}`)}
                                            className="group bg-gray-50/50 hover:bg-white p-4 rounded-2xl border border-gray-100 hover:border-gray-200 hover:shadow-lg transition-all cursor-pointer flex items-center gap-4 relative overflow-hidden"
                                        >
                                            <div className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform`}>
                                                <Icon size={20} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="font-bold text-gray-700 text-sm truncate group-hover:text-gray-900">{template.name}</div>
                                                <div className="text-[10px] text-gray-400 mt-0.5 group-hover:text-gray-500">点击发起</div>
                                            </div>
                                            {/* Hover indicator */}
                                            <div className="absolute right-2 opacity-0 group-hover:opacity-100 transition-opacity text-gray-300">
                                                <ArrowRight size={14} />
                                            </div>
                                        </div>
                                    );
                                })}

                                {/* 'More' Button */}
                                <div
                                    onClick={() => navigate('/workflow/new')}
                                    className="group bg-white p-4 rounded-2xl border-2 border-dashed border-gray-100 hover:border-blue-300 hover:bg-blue-50/10 transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-1"
                                >
                                    <div className="w-8 h-8 rounded-full bg-gray-50 text-gray-400 group-hover:bg-blue-500 group-hover:text-white flex items-center justify-center transition-all">
                                        <Plus size={16} />
                                    </div>
                                    <span className="text-xs font-bold text-gray-400 group-hover:text-blue-500">更多流程</span>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 4. Priority Inbox (Conditional Rendering) */}
                    {data.priority_inbox.length > 0 ? (
                        <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm relative overflow-hidden">
                            <div className="flex items-center justify-between mb-6 relative z-10">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-rose-50 text-rose-500 rounded-xl">
                                        <AlertCircle size={20} />
                                    </div>
                                    <h3 className="text-lg font-bold text-gray-900">急需处理</h3>
                                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-600 text-xs font-extrabold flex items-center gap-1">
                                        <AlertCircle size={10} /> {data.priority_inbox.length}
                                    </span>
                                </div>
                                <button onClick={() => navigate('/workflow/pending')} className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-lg text-xs font-bold transition-all flex items-center gap-1">
                                    前往处理中心 <ArrowRight size={12} />
                                </button>
                            </div>

                            <div className="space-y-3 relative z-10">
                                {data.priority_inbox.map(item => (
                                    <div
                                        key={item.id}
                                        onClick={() => navigate(`/workflow/requests/${item.id}`)}
                                        className="bg-gray-50 p-4 rounded-2xl border border-gray-100 hover:bg-white hover:shadow-md hover:border-blue-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between group gap-4 cursor-pointer"
                                    >
                                        <div className="flex items-start gap-4">
                                            <div className="w-1.5 h-12 rounded-full bg-rose-500/20 group-hover:bg-rose-500 transition-colors flex-shrink-0 mt-1" />
                                            <div>
                                                <div className="font-bold text-gray-900 text-base group-hover:text-blue-600 transition-colors mb-1">{item.title}</div>
                                                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                                                    <span className="bg-white px-2 py-1 rounded-md font-medium text-gray-600 border border-gray-100">{item.template_name}</span>
                                                    <span className="flex items-center gap-1"><Users size={12} /> {item.applicant_name}</span>
                                                    <span className={`flex items-center gap-1 font-bold ${item.expected_at && new Date(item.expected_at) < new Date() ? 'text-rose-500' : 'text-orange-500'}`}>
                                                        <Clock size={12} />
                                                        {item.expected_at ? `截止: ${formatDate(item.expected_at)}` : `发起: ${formatDate(item.created_at)}`}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3 pl-5 sm:pl-0 sm:opacity-0 group-hover:opacity-100 transition-all border-t sm:border-t-0 pt-3 sm:pt-0">
                                            <button
                                                onClick={(e) => handleQuickReject(item.id, e)}
                                                className="px-4 py-2 border border-gray-200 bg-white text-gray-600 rounded-xl hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 font-bold text-xs transition-all flex-1 sm:flex-none justify-center flex"
                                            >
                                                驳回
                                            </button>
                                            <button
                                                onClick={(e) => handleQuickApprove(item.id, e)}
                                                className="px-4 py-2 bg-gray-900 text-white rounded-xl hover:bg-green-600 hover:shadow-lg hover:shadow-green-200 font-bold text-xs transition-all flex items-center gap-2 flex-1 sm:flex-none justify-center"
                                            >
                                                <CheckCircle size={14} /> 快速通过
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    ) : (
                        /* Empty State - Minimal */
                        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl p-5 border border-emerald-100/50 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-emerald-500 shadow-sm">
                                    <CheckCircle size={24} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-emerald-900">太棒了，所有待办都已完成！</h3>
                                    <p className="text-emerald-600/70 text-xs mt-0.5">享受高效的一天吧 ✨</p>
                                </div>
                            </div>
                            <button onClick={() => navigate('/workflow/history')} className="text-xs font-bold text-emerald-600 bg-white px-3 py-2 rounded-lg shadow-sm hover:shadow hover:text-emerald-700 transition-all">
                                查看历史记录
                            </button>
                        </div>
                    )}

                    {/* 5. Recent Activities */}
                    <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm relative overflow-hidden">
                        <div className="flex items-center justify-between mb-4 relative z-10">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-50 text-blue-500 rounded-xl">
                                    <Activity size={20} />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900">最近动态</h3>
                            </div>
                        </div>
                        <div className="relative z-10 -mx-2">
                            {data.recent_activities && data.recent_activities.length > 0 ? (
                                <div className="space-y-1">
                                    {data.recent_activities.map((activity, idx) => {
                                        const isApprove = activity.action === 'approve';
                                        const isReject = activity.action === 'reject';
                                        const ActionIcon = isApprove ? CheckCircle : isReject ? XCircle : FileText;
                                        const actionColor = isApprove ? 'text-green-500' : isReject ? 'text-red-500' : 'text-blue-500';
                                        const actionBg = isApprove ? 'bg-green-50' : isReject ? 'bg-red-50' : 'bg-blue-50';

                                        return (
                                            <div key={idx} className="group p-3 flex items-start gap-4 hover:bg-gray-50 transition-all rounded-2xl cursor-pointer border border-transparent hover:border-gray-100" onClick={() => navigate(`/workflow/requests/${activity.request_id}`)}>
                                                <div className={`mt-1.5 w-9 h-9 rounded-xl ${actionBg} flex items-center justify-center flex-shrink-0 shadow-sm group-hover:scale-110 transition-transform`}>
                                                    <ActionIcon size={16} className={actionColor} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center justify-between">
                                                        <p className="text-sm font-bold text-gray-800 truncate">
                                                            {activity.action === 'approve' ? '通过' : activity.action === 'reject' ? '驳回' : '处理'}
                                                            <span className="text-gray-600 font-medium ml-1.5">"{activity.title}"</span>
                                                        </p>
                                                        <span className="text-[10px] text-gray-400 whitespace-nowrap ml-2 bg-gray-50 px-2 py-1 rounded-lg">{formatDate(activity.created_at)}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 mt-1.5">
                                                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded border border-gray-200">
                                                            {activity.template_name}
                                                        </span>
                                                        {activity.comment && (
                                                            <p className="text-xs text-gray-400 truncate max-w-[280px]">
                                                                {activity.comment}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="p-8 text-center text-gray-400">
                                    <p className="text-sm">暂无最近活动记录</p>
                                </div>
                            )}
                        </div>
                    </section>

                </div>

                {/* Right Column (1/3) */}
                <div className="space-y-6">

                    {/* 4. My Process Tracker */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 relative">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                <Activity className="text-blue-500" size={20} />
                                我的流程
                            </h3>
                            <button onClick={() => navigate('/workflow/my')} className="text-xs text-gray-400 hover:text-blue-600 font-bold">查看全部</button>
                        </div>

                        <div className="space-y-6 relative">
                            {/* Formatting Line */}
                            <div className="absolute left-[19px] top-2 bottom-4 w-0.5 bg-gray-100 z-0"></div>

                            {data.my_process.length > 0 ? (
                                data.my_process.map(proc => {
                                    const totalSteps = proc.steps ? proc.steps.length : 1;
                                    const currentStep = proc.current_step || 0;
                                    const progress = Math.min(100, Math.max(5, (currentStep / totalSteps) * 100)); // Min 5% for visual

                                    return (
                                        <div
                                            key={proc.id}
                                            onClick={() => navigate(`/workflow/requests/${proc.id}`)}
                                            className="group cursor-pointer relative z-10 pl-2"
                                        >
                                            <div className="flex items-start gap-4">
                                                {/* Status Dot */}
                                                <div className="w-10 h-10 rounded-xl bg-white border border-gray-100 shadow-sm flex items-center justify-center flex-shrink-0 group-hover:border-blue-300 transition-colors z-10">
                                                    <div className={`w-3 h-3 rounded-full ${proc.status === 'pending' ? 'bg-blue-500 animate-pulse' : 'bg-gray-300'}`} />
                                                </div>

                                                <div className="flex-1 min-w-0 pt-0.5">
                                                    <div className="flex justify-between items-start mb-1">
                                                        <div className="text-sm font-bold text-gray-800 truncate group-hover:text-blue-600 transition-colors pr-2">
                                                            {proc.title}
                                                        </div>
                                                        <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-bold whitespace-nowrap">
                                                            {proc.status === 'pending' ? '进行中' : proc.status}
                                                        </span>
                                                    </div>

                                                    <div className="relative h-1.5 bg-gray-100 rounded-full overflow-hidden mt-2">
                                                        <div
                                                            className="absolute left-0 top-0 h-full bg-blue-500 rounded-full transition-all duration-1000"
                                                            style={{ width: `${progress}%` }}
                                                        />
                                                    </div>
                                                    <div className="flex flex-wrap gap-2 mt-2">
                                                        <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">{currentStep}/{totalSteps} 节点</span>
                                                        <span className="text-[10px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                            <Clock size={10} /> {formatDate(proc.created_at)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="text-center py-10 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                                    <p className="text-gray-400 text-sm">暂无进行中的申请</p>
                                    <button onClick={() => navigate('/workflow/new')} className="text-blue-600 mt-2 text-xs font-bold hover:underline">立即发起</button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Helper Card */}
                    <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl p-5 text-white shadow-xl shadow-indigo-200 overflow-hidden relative">
                        <div className="relative z-10">
                            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mb-4 backdrop-blur-sm">
                                <Cloud size={20} />
                            </div>
                            <h4 className="font-bold text-lg mb-2">智能助手已就绪</h4>
                            <p className="text-sm text-indigo-100 mb-6 leading-relaxed opacity-90">
                                无论您想发起请假、报销还是合同审批，在这个界面找不到时，可以随时问我。
                            </p>
                            <button
                                onClick={() => navigate('/ai-assistant')}
                                className="w-full py-3 bg-white text-indigo-600 rounded-xl text-sm font-bold hover:bg-indigo-50 transition-all shadow-lg shadow-indigo-900/10 flex items-center justify-center gap-2"
                            >
                                <Zap size={16} fill="currentColor" /> 呼叫 AI 助手
                            </button>
                        </div>

                        {/* Decoration */}
                        <div className="absolute -right-8 -top-8 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
                        <div className="absolute -left-8 -bottom-8 w-40 h-40 bg-indigo-500/30 rounded-full blur-3xl"></div>
                    </div>

                </div>
            </div>
        </div>
    );
}
