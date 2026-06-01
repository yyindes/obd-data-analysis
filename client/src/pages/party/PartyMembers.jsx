import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  Flag, Users, Calendar, BookOpen, DollarSign, Heart, Plus,
  Eye, Edit, Search, RefreshCw, CheckCircle, Clock, AlertTriangle,
  Bot, Sparkles, Star, Award, FileText, UserPlus, TrendingUp
} from 'lucide-react';

export default function PartyMembers() {
  const { token, user } = useAuth();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({ department_id: '', status: '', keyword: '' });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [showDetail, setShowDetail] = useState(false);

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 获取党员列表
  const fetchMembers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page,
        limit: pagination.limit,
        ...Object.fromEntries(Object.entries(filters).filter(([_, v]) => v))
      });
      const res = await api.get(`/party/members?${params}`);
      if (res.data.success) {
        setMembers(res.data.data.items);
        setPagination(prev => ({
          ...prev,
          total: res.data.data.total,
          totalPages: res.data.data.totalPages
        }));
      }
    } catch (error) {
      console.error('获取党员列表失败:', error);
    } finally {
      setLoading(false);
    }
  }, [token, pagination.page, pagination.limit, filters]);

  // 获取部门列表
  const fetchDepartments = useCallback(async () => {
    try {
      const res = await api.get('/organization/departments');
      setDepartments(res.data || []);
    } catch (error) {
      console.error('获取部门失败:', error);
    }
  }, [token]);

  // AI分析
  const fetchAiAnalysis = async () => {
    setAiLoading(true);
    try {
      const res = await api.get('/party/ai/analysis');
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
    fetchMembers();
    fetchDepartments();
  }, [fetchMembers, fetchDepartments]);

  // 状态标签
  const StatusBadge = ({ status }) => {
    const styles = {
      active: 'bg-red-100 text-red-700',
      transferred: 'bg-gray-100 text-gray-600',
      suspended: 'bg-yellow-100 text-yellow-700'
    };
    const labels = { active: '正常', transferred: '已转出', suspended: '停止党籍' };
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status] || styles.active}`}>
        {labels[status] || '正常'}
      </span>
    );
  };

  // 党员类型标签
  const MemberTypeBadge = ({ type }) => {
    const styles = {
      formal: 'bg-red-600 text-white',
      probationary: 'bg-orange-100 text-orange-700',
      applicant: 'bg-blue-100 text-blue-700'
    };
    const labels = { formal: '正式党员', probationary: '预备党员', applicant: '入党积极分子' };
    return (
      <span className={`px-2 py-1 rounded-lg text-xs font-medium ${styles[type] || styles.formal}`}>
        {labels[type] || '正式党员'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-red-600 to-red-700 rounded-xl shadow-lg">
            <Flag className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">党员管理</h1>
            <p className="text-gray-500 text-sm">党员档案、组织关系、党费管理</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setShowAiPanel(!showAiPanel); if (!aiAnalysis) fetchAiAnalysis(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              showAiPanel 
                ? 'bg-gradient-to-r from-red-600 to-red-700 text-white shadow-lg' 
                : 'bg-gradient-to-r from-red-50 to-orange-50 text-red-600 border border-red-200 hover:shadow-md'
            }`}
          >
            <Bot size={18} />
            <Sparkles size={14} />
            <span>AI分析</span>
          </button>
          {user?.role === 'admin' && (
            <button className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors shadow-lg">
              <UserPlus size={18} />
              <span>添加党员</span>
            </button>
          )}
        </div>
      </div>

      {/* AI分析面板 */}
      {showAiPanel && (
        <div className="bg-gradient-to-r from-red-50 via-orange-50 to-yellow-50 rounded-2xl p-6 border border-red-100 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bot className="text-red-600" size={24} />
              <h3 className="text-lg font-bold text-red-800">AI党建工作分析</h3>
            </div>
            <button onClick={fetchAiAnalysis} className="p-2 hover:bg-white/50 rounded-lg transition-colors" disabled={aiLoading}>
              <RefreshCw size={18} className={`text-red-600 ${aiLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          
          {aiLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
              <span className="ml-3 text-red-600">正在分析...</span>
            </div>
          ) : aiAnalysis ? (
            <div className="space-y-4">
              {/* 统计卡片 */}
              <div className="grid grid-cols-4 gap-4">
                <div className="bg-white rounded-xl p-4 border border-red-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Users className="text-red-500" size={18} />
                    <span className="text-sm text-gray-500">党员总数</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-800">{aiAnalysis.summary.total_members}</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-red-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Star className="text-yellow-500" size={18} />
                    <span className="text-sm text-gray-500">活跃党员</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-800">{aiAnalysis.summary.active_members}</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-green-100">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="text-green-500" size={18} />
                    <span className="text-sm text-gray-500">党费缴纳率</span>
                  </div>
                  <p className="text-2xl font-bold text-green-600">{aiAnalysis.summary.dues_paid_rate}%</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-blue-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Calendar className="text-blue-500" size={18} />
                    <span className="text-sm text-gray-500">近期活动</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-800">{aiAnalysis.summary.recent_activities}次</p>
                </div>
              </div>
              
              {/* 洞察分析 */}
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
              
              {/* AI建议 */}
              <div className="bg-white rounded-xl p-4 border border-red-100">
                <h4 className="font-semibold text-red-700 mb-3 flex items-center gap-2">
                  <Sparkles size={16} />
                  AI工作建议
                </h4>
                <ul className="space-y-2">
                  {aiAnalysis.recommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-gray-600">
                      <span className="text-red-500 mt-0.5">•</span>
                      {rec}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-center text-gray-500 py-4">暂无分析数据</p>
          )}
        </div>
      )}

      {/* 搜索和筛选 */}
      <div className="flex flex-wrap gap-4 bg-white p-4 rounded-xl shadow-sm border">
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="搜索姓名、党支部..."
              value={filters.keyword}
              onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
              className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
            />
          </div>
        </div>
        <select
          value={filters.department_id}
          onChange={(e) => setFilters(prev => ({ ...prev, department_id: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
        >
          <option value="">全部部门</option>
          {departments.map(dept => (
            <option key={dept.id} value={dept.id}>{dept.name}</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
        >
          <option value="">全部状态</option>
          <option value="active">正常</option>
          <option value="transferred">已转出</option>
          <option value="suspended">停止党籍</option>
        </select>
        <button onClick={fetchMembers} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          刷新
        </button>
      </div>

      {/* 党员列表 */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600"></div>
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <Flag size={48} className="mx-auto mb-4 text-gray-300" />
            <p>暂无党员数据</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-red-50 border-b border-red-100">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-red-800">党员信息</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-red-800">党支部</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-red-800">入党日期</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-red-800">党员类型</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-red-800">状态</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-red-800">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {members.map(member => (
                <tr key={member.id} className="hover:bg-red-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center text-white font-semibold">
                        {(member.real_name || '?')[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{member.real_name || '未知'}</p>
                        <p className="text-sm text-gray-500">{member.department_name || '-'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-700">{member.party_branch || '-'}</td>
                  <td className="px-6 py-4 text-gray-600">
                    {member.join_date ? new Date(member.join_date).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-6 py-4">
                    <MemberTypeBadge type={member.member_type} />
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={member.status} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => { setSelectedMember(member); setShowDetail(true); }}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="查看详情"
                      >
                        <Eye size={18} />
                      </button>
                      {user?.role === 'admin' && (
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
        
        {/* 分页 */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50">
            <p className="text-sm text-gray-500">共 {pagination.total} 条记录</p>
            <div className="flex gap-2">
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page <= 1}
                className="px-3 py-1 border rounded-lg disabled:opacity-50"
              >
                上一页
              </button>
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page >= pagination.totalPages}
                className="px-3 py-1 border rounded-lg disabled:opacity-50"
              >
                下一页
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 详情弹窗 */}
      {showDetail && selectedMember && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowDetail(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b bg-gradient-to-r from-red-50 to-orange-50">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                  {(selectedMember.real_name || '?')[0].toUpperCase()}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-800">{selectedMember.real_name}</h2>
                  <p className="text-gray-500">{selectedMember.party_branch || '未分配党支部'}</p>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><span className="text-gray-500">党员类型：</span><MemberTypeBadge type={selectedMember.member_type} /></div>
                <div><span className="text-gray-500">状态：</span><StatusBadge status={selectedMember.status} /></div>
                <div><span className="text-gray-500">入党日期：</span><span className="font-medium">{selectedMember.join_date || '-'}</span></div>
                <div><span className="text-gray-500">转正日期：</span><span className="font-medium">{selectedMember.become_formal_date || '-'}</span></div>
                <div><span className="text-gray-500">联系电话：</span><span className="font-medium">{selectedMember.phone || '-'}</span></div>
                <div><span className="text-gray-500">所属部门：</span><span className="font-medium">{selectedMember.department_name || '-'}</span></div>
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end">
              <button onClick={() => setShowDetail(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg">
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
