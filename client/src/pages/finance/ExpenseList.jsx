import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  Receipt, Plus, Eye, Edit, Search, RefreshCw, CheckCircle, XCircle,
  Clock, DollarSign, FileText, Filter, Bot, Sparkles, TrendingUp,
  AlertTriangle, Calendar, Paperclip
} from 'lucide-react';

export default function ExpenseList() {
  const { token, user } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ type: '', status: '', my_only: 'true' });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 报销类型
  const expenseTypes = {
    travel: { label: '差旅费', color: 'bg-blue-100 text-blue-700' },
    office: { label: '办公费', color: 'bg-green-100 text-green-700' },
    meal: { label: '餐饮费', color: 'bg-orange-100 text-orange-700' },
    transport: { label: '交通费', color: 'bg-purple-100 text-purple-700' },
    training: { label: '培训费', color: 'bg-indigo-100 text-indigo-700' },
    other: { label: '其他', color: 'bg-gray-100 text-gray-600' }
  };

  // 状态配置
  const statusConfig = {
    pending: { label: '待审批', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
    approved: { label: '已通过', color: 'bg-green-100 text-green-700', icon: CheckCircle },
    rejected: { label: '已驳回', color: 'bg-red-100 text-red-700', icon: XCircle },
    paid: { label: '已打款', color: 'bg-blue-100 text-blue-700', icon: DollarSign }
  };

  // 获取报销列表
  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([_, v]) => v)));
      const res = await api.get(`/finance/expenses?${params}`);
      if (res.data.success) {
        setExpenses(res.data.data);
      }
    } catch (error) {
      console.error('获取报销列表失败:', error);
    } finally {
      setLoading(false);
    }
  }, [token, filters]);

  // AI分析
  const fetchAiAnalysis = async () => {
    setAiLoading(true);
    try {
      const res = await api.get('/finance/ai/analysis');
      if (res.data.success) {
        setAiAnalysis(res.data.data);
      }
    } catch (error) {
      console.error('AI分析失败:', error);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  // 创建报销
  const [newExpense, setNewExpense] = useState({
    expense_type: 'office',
    amount: '',
    description: '',
    receipt_count: 1
  });

  const handleCreate = async () => {
    if (!newExpense.amount || !newExpense.description) {
      alert('请填写完整信息');
      return;
    }
    try {
      const res = await api.post('/finance/expenses', {
        ...newExpense,
        amount: parseFloat(newExpense.amount)
      });
      if (res.data.success) {
        alert('报销申请已提交');
        setShowCreateModal(false);
        setNewExpense({ expense_type: 'office', amount: '', description: '', receipt_count: 1 });
        fetchExpenses();
      }
    } catch (error) {
      console.error('提交失败:', error);
      alert('提交失败: ' + (error.response?.data?.message || error.message));
    }
  };

  // 审批报销
  const handleApprove = async (id, action) => {
    try {
      const res = await api.put(`/finance/expenses/${id}/approve`, { action });
      if (res.data.success) {
        alert(res.data.message);
        fetchExpenses();
      }
    } catch (error) {
      console.error('审批失败:', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-orange-500 to-amber-600 rounded-xl shadow-lg">
            <Receipt className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">费用报销</h1>
            <p className="text-gray-500 text-sm">差旅报销、办公报销、发票管理</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setShowAiPanel(!showAiPanel); if (!aiAnalysis) fetchAiAnalysis(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              showAiPanel 
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg' 
                : 'bg-gradient-to-r from-orange-50 to-amber-50 text-orange-600 border border-orange-200 hover:shadow-md'
            }`}
          >
            <Bot size={18} />
            <Sparkles size={14} />
            <span>AI分析</span>
          </button>
          <button 
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors shadow-lg"
          >
            <Plus size={18} />
            <span>新建报销</span>
          </button>
        </div>
      </div>

      {/* AI分析面板 */}
      {showAiPanel && (
        <div className="bg-gradient-to-r from-orange-50 via-amber-50 to-yellow-50 rounded-2xl p-6 border border-orange-100 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bot className="text-orange-600" size={24} />
              <h3 className="text-lg font-bold text-orange-800">AI财务分析</h3>
            </div>
            <button onClick={fetchAiAnalysis} className="p-2 hover:bg-white/50 rounded-lg" disabled={aiLoading}>
              <RefreshCw size={18} className={`text-orange-600 ${aiLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          
          {aiLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
            </div>
          ) : aiAnalysis ? (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div className="bg-white rounded-xl p-4 border border-orange-100">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="text-green-500" size={18} />
                    <span className="text-sm text-gray-500">年度预算</span>
                  </div>
                  <p className="text-xl font-bold text-gray-800">￥{((aiAnalysis.summary.total_budget || 0) / 10000).toFixed(1)}万</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-orange-100">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="text-blue-500" size={18} />
                    <span className="text-sm text-gray-500">预算执行率</span>
                  </div>
                  <p className="text-xl font-bold text-gray-800">{aiAnalysis.summary.budget_usage_rate}%</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-orange-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Receipt className="text-orange-500" size={18} />
                    <span className="text-sm text-gray-500">报销总额</span>
                  </div>
                  <p className="text-xl font-bold text-gray-800">￥{((aiAnalysis.summary.expense_total || 0) / 10000).toFixed(2)}万</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-yellow-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="text-yellow-500" size={18} />
                    <span className="text-sm text-gray-500">待审批</span>
                  </div>
                  <p className="text-xl font-bold text-yellow-600">{aiAnalysis.summary.pending_expenses}笔</p>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                {aiAnalysis.insights.map((insight, idx) => (
                  <div key={idx} className={`bg-white rounded-xl p-4 border ${
                    insight.type === 'warning' ? 'border-yellow-200' : insight.type === 'success' ? 'border-green-200' : 'border-gray-200'
                  }`}>
                    <div className="flex items-center gap-2 mb-2">
                      {insight.type === 'warning' ? <AlertTriangle className="text-yellow-500" size={18} /> :
                       insight.type === 'success' ? <CheckCircle className="text-green-500" size={18} /> :
                       <Clock className="text-gray-400" size={18} />}
                      <span className="font-medium text-gray-700">{insight.title}</span>
                    </div>
                    <p className="text-sm text-gray-600">{insight.content}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* 筛选栏 */}
      <div className="flex flex-wrap gap-4 bg-white p-4 rounded-xl shadow-sm border">
        <select
          value={filters.my_only}
          onChange={(e) => setFilters(prev => ({ ...prev, my_only: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
        >
          <option value="true">我的报销</option>
          <option value="">全部报销</option>
        </select>
        <select
          value={filters.type}
          onChange={(e) => setFilters(prev => ({ ...prev, type: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
        >
          <option value="">全部类型</option>
          {Object.entries(expenseTypes).map(([key, val]) => (
            <option key={key} value={key}>{val.label}</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
        >
          <option value="">全部状态</option>
          {Object.entries(statusConfig).map(([key, val]) => (
            <option key={key} value={key}>{val.label}</option>
          ))}
        </select>
        <button onClick={fetchExpenses} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          刷新
        </button>
      </div>

      {/* 报销列表 */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
          </div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <Receipt size={48} className="mx-auto mb-4 text-gray-300" />
            <p>暂无报销记录</p>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="mt-4 px-4 py-2 text-orange-600 hover:bg-orange-50 rounded-lg"
            >
              立即申请报销
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">报销信息</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">类型</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">金额</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">申请人</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">状态</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {expenses.map(expense => {
                const type = expenseTypes[expense.expense_type] || expenseTypes.other;
                const status = statusConfig[expense.status] || statusConfig.pending;
                const StatusIcon = status.icon;
                
                return (
                  <tr key={expense.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-medium text-gray-800 line-clamp-1">{expense.description || '无描述'}</p>
                        <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                          <Calendar size={12} />
                          {new Date(expense.created_at).toLocaleDateString()}
                          {expense.receipt_count > 0 && (
                            <span className="ml-2 flex items-center gap-1">
                              <Paperclip size={12} />
                              {expense.receipt_count}张发票
                            </span>
                          )}
                        </p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${type.color}`}>
                        {type.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-lg font-bold text-gray-800">￥{expense.amount?.toFixed(2)}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-medium text-gray-700">{expense.applicant_name || '未知'}</p>
                        <p className="text-xs text-gray-500">{expense.department_name || '-'}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                        <StatusIcon size={12} />
                        {status.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors" title="查看">
                          <Eye size={18} />
                        </button>
                        {user?.role === 'admin' && expense.status === 'pending' && (
                          <>
                            <button 
                              onClick={() => handleApprove(expense.id, 'approve')}
                              className="p-2 text-green-500 hover:bg-green-50 rounded-lg transition-colors" 
                              title="批准"
                            >
                              <CheckCircle size={18} />
                            </button>
                            <button 
                              onClick={() => handleApprove(expense.id, 'reject')}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors" 
                              title="驳回"
                            >
                              <XCircle size={18} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* 创建报销弹窗 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b">
              <h2 className="text-xl font-bold text-gray-800">新建报销申请</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">报销类型</label>
                <select
                  value={newExpense.expense_type}
                  onChange={(e) => setNewExpense(prev => ({ ...prev, expense_type: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                >
                  {Object.entries(expenseTypes).map(([key, val]) => (
                    <option key={key} value={key}>{val.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">报销金额</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">￥</span>
                    <input
                      type="number"
                      step="0.01"
                      value={newExpense.amount}
                      onChange={(e) => setNewExpense(prev => ({ ...prev, amount: e.target.value }))}
                      className="w-full pl-8 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                      placeholder="0.00"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">发票数量</label>
                  <input
                    type="number"
                    min="0"
                    value={newExpense.receipt_count}
                    onChange={(e) => setNewExpense(prev => ({ ...prev, receipt_count: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">费用说明</label>
                <textarea
                  value={newExpense.description}
                  onChange={(e) => setNewExpense(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 h-24"
                  placeholder="请详细说明费用用途..."
                />
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg">
                取消
              </button>
              <button onClick={handleCreate} className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600">
                提交申请
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
