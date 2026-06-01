import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
    Gauge, User, Building2, Globe, CheckCircle, Clock, Calendar,
    TrendingUp, Users, FileText, Target, Award, BarChart3, RefreshCw,
    ChevronRight, ArrowUp, ArrowDown
} from 'lucide-react';

export default function DataCockpit() {
    const { token, user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [access, setAccess] = useState(null);
    const [activeView, setActiveView] = useState('personal');
    const [personalData, setPersonalData] = useState(null);
    const [deptData, setDeptData] = useState(null);
    const [globalData, setGlobalData] = useState(null);

    const api = axios.create({
        baseURL: '/api',
        headers: { Authorization: `Bearer ${token}` }
    });

    // 获取访问权限
    const fetchAccess = useCallback(async () => {
        try {
            const res = await api.get('/dashboard/cockpit/access');
            setAccess(res.data);
            return res.data;
        } catch (error) {
            console.error('获取权限失败:', error);
            return null;
        }
    }, [token]);

    // 获取个人驾驶舱数据
    const fetchPersonal = useCallback(async () => {
        try {
            const res = await api.get('/dashboard/cockpit/personal');
            setPersonalData(res.data);
        } catch (error) {
            console.error('获取个人数据失败:', error);
        }
    }, [token]);

    // 获取部门驾驶舱数据
    const fetchDepartment = useCallback(async (deptId) => {
        try {
            const url = deptId ? `/dashboard/cockpit/department/${deptId}` : '/dashboard/cockpit/department';
            const res = await api.get(url);
            setDeptData(res.data);
        } catch (error) {
            console.error('获取部门数据失败:', error);
        }
    }, [token]);

    // 获取全局驾驶舱数据
    const fetchGlobal = useCallback(async () => {
        try {
            const res = await api.get('/dashboard/cockpit/global');
            setGlobalData(res.data);
        } catch (error) {
            console.error('获取全局数据失败:', error);
        }
    }, [token]);

    // 初始化
    useEffect(() => {
        const init = async () => {
            setLoading(true);
            const accessData = await fetchAccess();
            if (accessData) {
                await fetchPersonal();
                if (accessData.department || accessData.supervised || accessData.global) {
                    await fetchDepartment();
                }
                if (accessData.global) {
                    await fetchGlobal();
                }
            }
            setLoading(false);
        };
        init();
    }, []);

    // 刷新数据
    const refresh = async () => {
        setLoading(true);
        if (activeView === 'personal') await fetchPersonal();
        else if (activeView === 'department') await fetchDepartment();
        else if (activeView === 'global') await fetchGlobal();
        setLoading(false);
    };

    // 统计卡片组件
    const StatCard = ({ icon: Icon, label, value, subValue, color, trend }) => (
        <div className="bg-white rounded-2xl p-5 shadow-sm border hover:shadow-md transition-all">
            <div className="flex items-start justify-between">
                <div className={`p-3 rounded-xl bg-gradient-to-br ${color}`}>
                    <Icon className="text-white" size={22} />
                </div>
                {trend !== undefined && (
                    <div className={`flex items-center gap-1 text-sm ${trend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {trend >= 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                        <span>{Math.abs(trend)}%</span>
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

    // 个人驾驶舱视图
    const PersonalView = () => (
        <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard
                    icon={CheckCircle}
                    label="已完成任务"
                    value={personalData?.tasks?.completed || 0}
                    subValue={`本月完成 ${personalData?.tasks?.monthCompleted || 0} 个`}
                    color="from-green-500 to-emerald-500"
                />
                <StatCard
                    icon={Clock}
                    label="进行中任务"
                    value={personalData?.tasks?.in_progress || 0}
                    color="from-blue-500 to-indigo-500"
                />
                <StatCard
                    icon={Target}
                    label="待办任务"
                    value={personalData?.tasks?.pending || 0}
                    color="from-orange-500 to-amber-500"
                />
                <StatCard
                    icon={Award}
                    label="待处理审批"
                    value={personalData?.pendingApprovals || 0}
                    color="from-purple-500 to-violet-500"
                />
            </div>

            {/* 任务完成率 */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border">
                <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <TrendingUp className="text-indigo-500" size={20} />
                    任务完成率
                </h3>
                <div className="relative pt-1">
                    <div className="flex mb-2 items-center justify-between">
                        <div>
                            <span className="text-xs font-semibold inline-block py-1 px-2 uppercase rounded-full text-indigo-600 bg-indigo-200">
                                {personalData?.tasks?.total > 0
                                    ? ((personalData?.tasks?.completed / personalData?.tasks?.total) * 100).toFixed(1)
                                    : 0}%
                            </span>
                        </div>
                        <div className="text-right">
                            <span className="text-xs font-semibold inline-block text-gray-600">
                                {personalData?.tasks?.completed || 0} / {personalData?.tasks?.total || 0}
                            </span>
                        </div>
                    </div>
                    <div className="overflow-hidden h-3 text-xs flex rounded-full bg-indigo-100">
                        <div
                            style={{ width: `${personalData?.tasks?.total > 0 ? (personalData?.tasks?.completed / personalData?.tasks?.total) * 100 : 0}%` }}
                            className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                        ></div>
                    </div>
                </div>
            </div>

            {/* 近期日程 */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border">
                <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Calendar className="text-purple-500" size={20} />
                    近期日程
                </h3>
                {personalData?.schedules?.length > 0 ? (
                    <div className="space-y-3">
                        {personalData.schedules.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                                <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-gray-800">{s.title}</p>
                                    <p className="text-xs text-gray-500">{new Date(s.start_time).toLocaleString('zh-CN')}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-gray-400 text-center py-4">暂无近期日程</p>
                )}
            </div>
        </div>
    );

    // 部门驾驶舱视图
    const DepartmentView = () => (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white">
                <h2 className="text-xl font-bold mb-2">{deptData?.department?.name || '部门'}</h2>
                <p className="text-blue-100">共 {deptData?.memberCount || 0} 名成员</p>
            </div>

            <div className="grid grid-cols-3 gap-4">
                <StatCard
                    icon={CheckCircle}
                    label="已完成任务"
                    value={deptData?.tasks?.completed || 0}
                    color="from-green-500 to-emerald-500"
                />
                <StatCard
                    icon={Clock}
                    label="进行中任务"
                    value={deptData?.tasks?.active || 0}
                    color="from-blue-500 to-indigo-500"
                />
                <StatCard
                    icon={FileText}
                    label="任务总数"
                    value={deptData?.tasks?.total || 0}
                    color="from-purple-500 to-violet-500"
                />
            </div>



            {/* [NEW] 资源瓶颈预警 (Risk Intelligence) */}
            {
                (deptData?.bottlenecks?.length > 0) && (
                    <div className="bg-red-50 rounded-2xl p-6 shadow-sm border border-red-100">
                        <h3 className="font-semibold text-red-800 mb-4 flex items-center gap-2">
                            <AlertTriangle className="text-red-500" size={20} />
                            资源负载预警 (Resource Bottlenecks)
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {deptData.bottlenecks.map((user) => (
                                <div key={user.userId} className="bg-white p-4 rounded-xl border border-red-100 shadow-sm flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-bold">
                                            {user.name[0]}
                                        </div>
                                        <div>
                                            <p className="font-bold text-gray-800">{user.name}</p>
                                            <p className="text-xs text-red-500 font-medium">负载率: {(user.risk * 100).toFixed(0)}%</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-lg font-bold">
                                            高风险
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <p className="mt-4 text-xs text-red-400">
                            * 建议立即进行任务重新分配，防止进度延误。
                        </p>
                    </div>
                )
            }

            {/* 预算执行概览 (Finance Fusion) */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border">
                <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <DollarSign className="text-green-500" size={20} />
                    预算执行情况
                </h3>
                <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-500">总预算: ￥{parseFloat(deptData?.finance?.totalBudget || 0).toLocaleString()}</span>
                    <span className="text-sm font-bold text-gray-700">已用: ￥{parseFloat(deptData?.finance?.usedBudget || 0).toLocaleString()}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-4 overflow-hidden">
                    <div
                        className={`h-full transition-all duration-500 ${parseFloat(deptData?.finance?.usageRate || 0) > 90 ? 'bg-red-500' :
                            parseFloat(deptData?.finance?.usageRate || 0) > 70 ? 'bg-yellow-500' : 'bg-green-500'
                            }`}
                        style={{ width: `${Math.min(parseFloat(deptData?.finance?.usageRate || 0), 100)}%` }}
                    />
                </div>
                <p className="text-right text-xs text-gray-400 mt-1">使用率: {deptData?.finance?.usageRate || 0}%</p>
            </div>
        </div >
    );

    // 全局驾驶舱视图
    const GlobalView = () => (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-2xl p-6 text-white">
                <h2 className="text-xl font-bold mb-2">公司全局驾驶舱</h2>
                <p className="text-indigo-100">整体运营数据一览</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <StatCard
                    icon={Users}
                    label="员工总数"
                    value={globalData?.overview?.totalUsers || 0}
                    color="from-blue-500 to-indigo-500"
                />
                <StatCard
                    icon={FileText}
                    label="任务总数"
                    value={globalData?.overview?.totalTasks || 0}
                    color="from-purple-500 to-violet-500"
                />
                <StatCard
                    icon={CheckCircle}
                    label="已完成"
                    value={globalData?.overview?.completedTasks || 0}
                    color="from-green-500 to-emerald-500"
                />
                <StatCard
                    icon={TrendingUp}
                    label="完成率"
                    value={`${globalData?.overview?.completionRate || 0}%`}
                    color="from-teal-500 to-cyan-500"
                />
                <StatCard
                    icon={FileText}
                    label="文档总量"
                    value={globalData?.overview?.totalDocs || 0}
                    color="from-orange-500 to-amber-500"
                />
            </div>

            {/* 部门对比 */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border">
                <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <BarChart3 className="text-indigo-500" size={20} />
                    各部门任务完成情况
                </h3>
                <div className="space-y-3">
                    {(globalData?.deptComparison || []).map((d, idx) => (
                        <div key={idx} className="flex items-center gap-3">
                            <span className="w-24 text-sm text-gray-700 truncate">{d.name}</span>
                            <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                                    style={{ width: `${d.total > 0 ? (d.completed / d.total) * 100 : 0}%` }}
                                ></div>
                            </div>
                            <span className="text-sm font-medium text-gray-600 w-16 text-right">
                                {d.completed}/{d.total}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );

    if (loading && !access) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                    <p className="text-gray-500">正在加载数据驾驶舱...</p>
                </div>
            </div>
        );
    }

    // 可用的视图选项
    const viewOptions = [
        { id: 'personal', label: '我的驾驶舱', icon: User, available: true },
        { id: 'department', label: '部门驾驶舱', icon: Building2, available: access?.department || access?.supervised || access?.global },
        { id: 'global', label: '全局驾驶舱', icon: Globe, available: access?.global }
    ].filter(v => v.available);

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-xl shadow-lg">
                        <Gauge className="text-white" size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">数据驾驶舱</h1>
                        <p className="text-gray-500 text-sm">
                            {access?.position || '工作人员'} · 多维度数据分析
                        </p>
                    </div>
                </div>
                <button
                    onClick={refresh}
                    disabled={loading}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors shadow-lg disabled:opacity-50"
                >
                    <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    <span>刷新</span>
                </button>
            </div>

            {/* 视图切换 */}
            <div className="bg-white rounded-2xl p-1.5 shadow-sm border inline-flex gap-1">
                {viewOptions.map(v => (
                    <button
                        key={v.id}
                        onClick={() => setActiveView(v.id)}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${activeView === v.id
                            ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-md'
                            : 'text-gray-600 hover:bg-gray-100'
                            }`}
                    >
                        <v.icon size={18} />
                        {v.label}
                    </button>
                ))}
            </div>

            {/* 内容区域 */}
            {activeView === 'personal' && <PersonalView />}
            {activeView === 'department' && <DepartmentView />}
            {activeView === 'global' && <GlobalView />}
        </div>
    );
}
