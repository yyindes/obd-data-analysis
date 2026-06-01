import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import {
    PiggyBank, Plus, TrendingUp, TrendingDown, AlertTriangle,
    Calendar, BarChart, X, Check, RefreshCw, Bot, Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function BudgetList() {
    const { user } = useAuth();
    const [budgets, setBudgets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [year, setYear] = useState(new Date().getFullYear());
    const [aiAnalysis, setAiAnalysis] = useState(null);
    const [showAiPanel, setShowAiPanel] = useState(false);
    const [form, setForm] = useState({ department_id: '', category: '', amount: '', description: '' });

    useEffect(() => { loadData(); }, [year]);

    const loadData = async () => {
        setLoading(true);
        try {
            const res = await api.get('/finance/budgets', { params: { year } });
            setBudgets(res.data?.data || []);
        } catch (error) {
            console.error('Load budgets error:', error);
            toast.error('加载失败');
        }
        finally { setLoading(false); }
    };

    const loadAiAnalysis = async () => {
        try {
            const res = await api.get('/finance/ai/analysis');
            setAiAnalysis(res.data?.data);
        } catch (error) {
            console.error('AI analysis error:', error);
        }
    };

    const totalBudget = budgets.reduce((s, b) => s + b.budget, 0);
    const totalUsed = budgets.reduce((s, b) => s + b.used, 0);
    const usageRate = totalBudget > 0 ? (totalUsed / totalBudget * 100).toFixed(1) : 0;

    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    return (
        <div className="space-y-6">
            <div className="relative bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 rounded-xl"><PiggyBank size={32} /></div>
                        <div><h1 className="text-2xl font-bold">预算管理</h1><p className="text-white/80 mt-1">预算编制、执行监控、调整审批</p></div>
                    </div>
                    <select value={year} onChange={(e) => setYear(parseInt(e.target.value))} className="px-4 py-2 bg-white/20 rounded-lg text-white border-none">
                        {[2024, 2023, 2022].map(y => (<option key={y} value={y} className="text-gray-800">{y}年</option>))}
                    </select>
                </div>
            </div>

            {/* 预算概览 */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border p-5">
                    <div className="text-sm text-gray-500 mb-1">年度预算</div>
                    <div className="text-2xl font-bold text-gray-800">¥{(totalBudget / 10000).toFixed(0)}万</div>
                </div>
                <div className="bg-white rounded-xl border p-5">
                    <div className="text-sm text-gray-500 mb-1">已使用</div>
                    <div className="text-2xl font-bold text-blue-600">¥{(totalUsed / 10000).toFixed(0)}万</div>
                </div>
                <div className="bg-white rounded-xl border p-5">
                    <div className="text-sm text-gray-500 mb-1">剩余</div>
                    <div className="text-2xl font-bold text-green-600">¥{((totalBudget - totalUsed) / 10000).toFixed(0)}万</div>
                </div>
                <div className="bg-white rounded-xl border p-5">
                    <div className="text-sm text-gray-500 mb-1">执行率</div>
                    <div className={`text-2xl font-bold ${parseFloat(usageRate) > 90 ? 'text-red-600' : 'text-gray-800'}`}>{usageRate}%</div>
                </div>
            </div>

            {/* 预算列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-4 border-teal-500 border-t-transparent" /></div>
            ) : budgets.length > 0 ? (
                <div className="bg-white rounded-xl border overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">部门</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">预算类别</th>
                                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">预算金额</th>
                                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">已使用</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">执行率</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">状态</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {budgets.map(b => {
                                const budget = b.total_amount || b.budget || 0;
                                const used = b.used_amount || b.used || 0;
                                const rate = budget > 0 ? (used / budget * 100).toFixed(1) : 0;
                                return (
                                    <tr key={b.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 font-medium">{b.department_name || b.department || '-'}</td>
                                        <td className="px-4 py-3 text-gray-600">{b.category}</td>
                                        <td className="px-4 py-3 text-right">¥{budget.toLocaleString()}</td>
                                        <td className="px-4 py-3 text-right">¥{used.toLocaleString()}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2">
                                                <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                                                    <div className={`h-full ${parseFloat(rate) > 90 ? 'bg-red-500' : parseFloat(rate) > 70 ? 'bg-yellow-500' : 'bg-green-500'}`} style={{ width: `${Math.min(parseFloat(rate), 100)}%` }} />
                                                </div>
                                                <span className="text-sm text-gray-600 w-12">{rate}%</span>
                                            </div>
                                        </td>
                                        <td className="text-center px-4 py-3">
                                            {parseFloat(rate) > 90 ? (
                                                <span className="px-2 py-1 bg-red-100 text-red-600 text-xs rounded-full flex items-center gap-1 justify-center"><AlertTriangle size={12} />超支预警</span>
                                            ) : (
                                                <span className="px-2 py-1 bg-green-100 text-green-600 text-xs rounded-full">正常</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-white rounded-xl border p-12 text-center">
                    <PiggyBank size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-500">暂无预算数据</p>
                </div>
            )}
        </div>
    );
}
