import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
    BarChart3, PieChart, TrendingUp, DollarSign, Calendar, Download,
    RefreshCw, Filter, ArrowUp, ArrowDown, Building2, FileText
} from 'lucide-react';

export default function FinanceReports() {
    const { token } = useAuth();
    const [loading, setLoading] = useState(true);
    const [period, setPeriod] = useState('month'); // month, quarter, year
    const [reportData, setReportData] = useState(null);

    const api = axios.create({
        baseURL: '/api',
        headers: { Authorization: `Bearer ${token}` }
    });

    // 获取报表数据
    const fetchReportData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`/finance/reports?period=${period}`);
            setReportData(res.data);
        } catch (error) {
            console.error('获取报表数据失败:', error);
            // 使用模拟数据
            setReportData({
                summary: {
                    totalIncome: 1250000,
                    totalExpense: 890000,
                    netProfit: 360000,
                    budgetUsage: 71.2
                },
                departmentExpenses: [
                    { name: '研发部', amount: 320000, percentage: 36 },
                    { name: '市场部', amount: 180000, percentage: 20 },
                    { name: '行政部', amount: 150000, percentage: 17 },
                    { name: '人事部', amount: 120000, percentage: 13 },
                    { name: '财务部', amount: 80000, percentage: 9 },
                    { name: '其他', amount: 40000, percentage: 5 },
                ],
                monthlyTrend: [
                    { month: '1月', income: 100000, expense: 75000 },
                    { month: '2月', income: 95000, expense: 70000 },
                    { month: '3月', income: 110000, expense: 82000 },
                    { month: '4月', income: 105000, expense: 78000 },
                    { month: '5月', income: 120000, expense: 85000 },
                    { month: '6月', income: 115000, expense: 80000 },
                ],
                expenseCategories: [
                    { name: '人员成本', amount: 450000, icon: '👥' },
                    { name: '办公费用', amount: 120000, icon: '🏢' },
                    { name: '差旅费用', amount: 85000, icon: '✈️' },
                    { name: '设备采购', amount: 95000, icon: '💻' },
                    { name: '市场推广', amount: 80000, icon: '📢' },
                    { name: '其他支出', amount: 60000, icon: '📦' },
                ]
            });
        } finally {
            setLoading(false);
        }
    }, [token, period]);

    useEffect(() => {
        fetchReportData();
    }, [fetchReportData]);

    // 格式化金额
    const formatAmount = (amount) => {
        if (amount >= 10000) {
            return `¥${(amount / 10000).toFixed(1)}万`;
        }
        return `¥${amount.toLocaleString()}`;
    };

    // 统计卡片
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

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
                    <p className="text-gray-500">正在加载财务报表...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl shadow-lg">
                        <BarChart3 className="text-white" size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">财务报表</h1>
                        <p className="text-gray-500 text-sm">财务数据分析与可视化</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {/* 周期选择 */}
                    <div className="flex bg-gray-100 rounded-lg p-1">
                        {[
                            { id: 'month', label: '本月' },
                            { id: 'quarter', label: '本季度' },
                            { id: 'year', label: '本年' },
                        ].map(p => (
                            <button
                                key={p.id}
                                onClick={() => setPeriod(p.id)}
                                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${period === p.id
                                        ? 'bg-white text-green-600 shadow-sm'
                                        : 'text-gray-600 hover:text-gray-800'
                                    }`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                    <button
                        onClick={fetchReportData}
                        disabled={loading}
                        className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                    >
                        <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                        刷新
                    </button>
                    <button className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">
                        <Download size={18} />
                        导出
                    </button>
                </div>
            </div>

            {/* 核心指标 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard
                    icon={DollarSign}
                    label="总收入"
                    value={formatAmount(reportData?.summary?.totalIncome || 0)}
                    color="from-green-500 to-emerald-500"
                    trend={12.5}
                />
                <StatCard
                    icon={FileText}
                    label="总支出"
                    value={formatAmount(reportData?.summary?.totalExpense || 0)}
                    color="from-red-500 to-rose-500"
                    trend={-5.2}
                />
                <StatCard
                    icon={TrendingUp}
                    label="净利润"
                    value={formatAmount(reportData?.summary?.netProfit || 0)}
                    color="from-blue-500 to-indigo-500"
                    trend={18.3}
                />
                <StatCard
                    icon={PieChart}
                    label="预算执行率"
                    value={`${reportData?.summary?.budgetUsage || 0}%`}
                    subValue="年度预算"
                    color="from-purple-500 to-violet-500"
                />
            </div>

            {/* 图表区域 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 部门费用分布 */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border">
                    <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                        <Building2 className="text-green-500" size={20} />
                        部门费用分布
                    </h3>
                    <div className="space-y-4">
                        {(reportData?.departmentExpenses || []).map((dept, idx) => (
                            <div key={idx}>
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-sm text-gray-700">{dept.name}</span>
                                    <span className="text-sm font-medium text-gray-800">{formatAmount(dept.amount)}</span>
                                </div>
                                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-green-500 to-emerald-500 transition-all duration-500"
                                        style={{ width: `${dept.percentage}%` }}
                                    ></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* 支出分类 */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border">
                    <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                        <PieChart className="text-purple-500" size={20} />
                        支出分类
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                        {(reportData?.expenseCategories || []).map((cat, idx) => (
                            <div key={idx} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                                <span className="text-2xl">{cat.icon}</span>
                                <div>
                                    <p className="text-sm font-medium text-gray-800">{cat.name}</p>
                                    <p className="text-sm text-gray-500">{formatAmount(cat.amount)}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* 收支趋势 */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border">
                <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <TrendingUp className="text-blue-500" size={20} />
                    收支趋势
                </h3>
                <div className="h-64 flex items-end justify-between gap-4">
                    {(reportData?.monthlyTrend || []).map((item, idx) => (
                        <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                            <div className="w-full flex gap-1 h-48 items-end">
                                <div
                                    className="flex-1 bg-gradient-to-t from-green-500 to-green-300 rounded-t-lg transition-all duration-500"
                                    style={{ height: `${(item.income / 150000) * 100}%` }}
                                    title={`收入: ${formatAmount(item.income)}`}
                                ></div>
                                <div
                                    className="flex-1 bg-gradient-to-t from-red-500 to-red-300 rounded-t-lg transition-all duration-500"
                                    style={{ height: `${(item.expense / 150000) * 100}%` }}
                                    title={`支出: ${formatAmount(item.expense)}`}
                                ></div>
                            </div>
                            <span className="text-xs text-gray-500">{item.month}</span>
                        </div>
                    ))}
                </div>
                <div className="flex items-center justify-center gap-6 mt-4">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                        <span className="text-sm text-gray-600">收入</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                        <span className="text-sm text-gray-600">支出</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
