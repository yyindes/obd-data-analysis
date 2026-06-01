import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  Award, Star, Target, TrendingUp, Users, Calendar, Plus,
  Eye, Edit, CheckCircle, Clock, AlertCircle, RefreshCw,
  Bot, Sparkles, BarChart3, PieChart, Filter, Search
} from 'lucide-react';

export default function PerformanceList() {
  const { token, user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    year: new Date().getFullYear(),
    status: ''
  });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 获取绩效考核列表
  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year: filters.year,
        ...(filters.status && { status: filters.status })
      });
      const res = await api.get(`/hr/performance?${params}`);
      if (res.data.success) {
        setReviews(res.data.data);
      }
    } catch (error) {
      console.error('获取绩效记录失败:', error);
    } finally {
      setLoading(false);
    }
  }, [token, filters]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  // 状态标签
  const StatusBadge = ({ status }) => {
    const styles = {
      pending: { bg: 'bg-gray-100', text: 'text-gray-600', label: '待评估' },
      self_review: { bg: 'bg-blue-100', text: 'text-blue-600', label: '自评中' },
      manager_review: { bg: 'bg-yellow-100', text: 'text-yellow-600', label: '主管评审' },
      completed: { bg: 'bg-green-100', text: 'text-green-600', label: '已完成' },
      archived: { bg: 'bg-gray-100', text: 'text-gray-500', label: '已归档' }
    };
    const style = styles[status] || styles.pending;
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
        {style.label}
      </span>
    );
  };

  // 评分等级
  const ScoreGrade = ({ score }) => {
    if (!score) return <span className="text-gray-400">-</span>;
    const getGrade = (s) => {
      if (s >= 90) return { label: 'A', color: 'text-green-600 bg-green-50' };
      if (s >= 80) return { label: 'B', color: 'text-blue-600 bg-blue-50' };
      if (s >= 70) return { label: 'C', color: 'text-yellow-600 bg-yellow-50' };
      if (s >= 60) return { label: 'D', color: 'text-orange-600 bg-orange-50' };
      return { label: 'E', color: 'text-red-600 bg-red-50' };
    };
    const grade = getGrade(score);
    return (
      <div className="flex items-center gap-2">
        <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${grade.color}`}>
          {grade.label}
        </span>
        <span className="font-semibold text-gray-800">{score}</span>
      </div>
    );
  };

  // 周期格式化
  const formatPeriod = (review) => {
    if (review.period === 'monthly') {
      return `${review.year}年${review.month}月`;
    } else if (review.period === 'quarterly') {
      return `${review.year}年第${review.quarter}季度`;
    } else {
      return `${review.year}年度`;
    }
  };

  // 年份选项
  const yearOptions = [];
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= currentYear - 5; y--) {
    yearOptions.push(y);
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-yellow-500 to-orange-600 rounded-xl shadow-lg">
            <Award className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">绩效考核</h1>
            <p className="text-gray-500 text-sm">KPI设定、评估打分、绩效分析</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-600 border border-indigo-200 rounded-lg hover:shadow-md transition-all">
            <Bot size={18} />
            <Sparkles size={14} />
            <span>AI建议</span>
          </button>
          {user?.role === 'admin' && (
            <button 
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg hover:shadow-lg transition-all"
            >
              <Plus size={18} />
              <span>发起考核</span>
            </button>
          )}
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Users className="text-blue-600" size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">考核人数</p>
              <p className="text-2xl font-bold text-gray-800">{reviews.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <Clock className="text-yellow-600" size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">进行中</p>
              <p className="text-2xl font-bold text-gray-800">
                {reviews.filter(r => r.status !== 'completed' && r.status !== 'archived').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircle className="text-green-600" size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">已完成</p>
              <p className="text-2xl font-bold text-gray-800">
                {reviews.filter(r => r.status === 'completed').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <TrendingUp className="text-orange-600" size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">平均绩效</p>
              <p className="text-2xl font-bold text-gray-800">
                {reviews.length > 0 
                  ? (reviews.reduce((sum, r) => sum + (r.final_score || 0), 0) / reviews.filter(r => r.final_score).length || 0).toFixed(1)
                  : '-'
                }
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* AI智能建议面板 */}
      <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 rounded-2xl p-6 border border-indigo-100">
        <div className="flex items-center gap-2 mb-4">
          <Bot className="text-indigo-600" size={24} />
          <h3 className="text-lg font-bold text-indigo-800">AI绩效分析</h3>
          <Sparkles className="text-purple-500" size={16} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl p-4 border border-indigo-100">
            <div className="flex items-center gap-2 mb-2">
              <Target className="text-indigo-500" size={18} />
              <span className="font-medium text-gray-700">目标达成分析</span>
            </div>
            <p className="text-sm text-gray-500">基于历史数据，预测本季度目标达成率约85%，建议关注销售指标。</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-purple-100">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="text-purple-500" size={18} />
              <span className="font-medium text-gray-700">绩效趋势</span>
            </div>
            <p className="text-sm text-gray-500">团队整体绩效较上季度提升3.2%，技术部门表现突出。</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-pink-100">
            <div className="flex items-center gap-2 mb-2">
              <Star className="text-pink-500" size={18} />
              <span className="font-medium text-gray-700">优化建议</span>
            </div>
            <p className="text-sm text-gray-500">建议增加团队协作类KPI权重，提升跨部门协作效率。</p>
          </div>
        </div>
      </div>

      {/* 筛选栏 */}
      <div className="flex flex-wrap gap-4 bg-white p-4 rounded-xl shadow-sm border">
        <select
          value={filters.year}
          onChange={(e) => setFilters(prev => ({ ...prev, year: parseInt(e.target.value) }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-yellow-500"
        >
          {yearOptions.map(y => (
            <option key={y} value={y}>{y}年</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-yellow-500"
        >
          <option value="">全部状态</option>
          <option value="pending">待评估</option>
          <option value="self_review">自评中</option>
          <option value="manager_review">主管评审</option>
          <option value="completed">已完成</option>
        </select>
        <button
          onClick={fetchReviews}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          刷新
        </button>
      </div>

      {/* 绩效列表 */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-yellow-500"></div>
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <Award size={48} className="mx-auto mb-4 text-gray-300" />
            <p>暂无绩效考核记录</p>
            <p className="text-sm text-gray-400 mt-2">点击"发起考核"创建新的考核周期</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">员工</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">考核周期</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">自评分</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">主管评分</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">最终得分</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">状态</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {reviews.map(review => (
                <tr key={review.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center text-white font-semibold">
                        {(review.real_name || '?')[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{review.real_name || '未知'}</p>
                        <p className="text-sm text-gray-500">{review.department_name || '-'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Calendar size={16} className="text-gray-400" />
                      <span className="text-gray-700">{formatPeriod(review)}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <ScoreGrade score={review.self_score} />
                  </td>
                  <td className="px-6 py-4">
                    <ScoreGrade score={review.manager_score} />
                  </td>
                  <td className="px-6 py-4">
                    <ScoreGrade score={review.final_score} />
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={review.status} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      <button 
                        onClick={() => setSelectedReview(review)}
                        className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                        title="查看详情"
                      >
                        <Eye size={18} />
                      </button>
                      {(review.status === 'pending' || review.status === 'self_review') && (
                        <button className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors" title="编辑">
                          <Edit size={18} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 创建考核弹窗 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b">
              <h2 className="text-xl font-bold text-gray-800">发起绩效考核</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">考核周期</label>
                <select className="w-full px-4 py-2 border rounded-lg">
                  <option value="monthly">月度考核</option>
                  <option value="quarterly">季度考核</option>
                  <option value="yearly">年度考核</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">考核年份</label>
                <select className="w-full px-4 py-2 border rounded-lg">
                  {yearOptions.map(y => (
                    <option key={y} value={y}>{y}年</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">考核部门</label>
                <select className="w-full px-4 py-2 border rounded-lg">
                  <option value="">全部部门</option>
                </select>
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg">
                取消
              </button>
              <button className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg hover:shadow-lg">
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
