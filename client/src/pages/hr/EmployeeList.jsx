import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  UserCircle, Search, Filter, Plus, Edit, Eye, Download,
  Building2, Phone, Mail, Calendar, Award, GraduationCap,
  Bot, Sparkles, AlertTriangle, TrendingDown, ChevronDown, ChevronUp,
  Users, RefreshCw, FileText, Clock
} from 'lucide-react';

export default function EmployeeList() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({
    department_id: '',
    status: '',
    keyword: ''
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0
  });
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [aiRiskAnalysis, setAiRiskAnalysis] = useState(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 获取员工列表
  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page,
        limit: pagination.limit,
        ...Object.fromEntries(Object.entries(filters).filter(([_, v]) => v))
      });
      const res = await api.get(`/hr/employees?${params}`);
      if (res.data.success) {
        setEmployees(res.data.data.items);
        setPagination(prev => ({
          ...prev,
          total: res.data.data.total,
          totalPages: res.data.data.totalPages
        }));
      }
    } catch (error) {
      console.error('获取员工列表失败:', error);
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

  // AI风险分析
  const fetchAiRiskAnalysis = async () => {
    setAiLoading(true);
    try {
      const res = await api.get('/hr/ai/turnover-risk');
      if (res.data.success) {
        setAiRiskAnalysis(res.data.data);
      }
    } catch (error) {
      console.error('AI分析失败:', error);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchDepartments();
  }, [fetchEmployees, fetchDepartments]);

  // 查看员工详情
  const viewEmployee = async (id) => {
    try {
      const res = await api.get(`/hr/employees/${id}`);
      if (res.data.success) {
        setSelectedEmployee(res.data.data);
        setShowDetail(true);
      }
    } catch (error) {
      console.error('获取员工详情失败:', error);
    }
  };

  // 状态标签
  const StatusBadge = ({ status }) => {
    const styles = {
      active: 'bg-green-100 text-green-700',
      probation: 'bg-yellow-100 text-yellow-700',
      resigned: 'bg-gray-100 text-gray-500',
      leave: 'bg-blue-100 text-blue-700'
    };
    const labels = {
      active: '在职',
      probation: '试用期',
      resigned: '已离职',
      leave: '休假中'
    };
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status] || styles.active}`}>
        {labels[status] || '在职'}
      </span>
    );
  };

  // 风险等级标签
  const RiskBadge = ({ level }) => {
    const styles = {
      high: 'bg-red-100 text-red-700 border-red-200',
      medium: 'bg-yellow-100 text-yellow-700 border-yellow-200',
      low: 'bg-green-100 text-green-700 border-green-200'
    };
    const labels = { high: '高风险', medium: '中风险', low: '低风险' };
    return (
      <span className={`px-2 py-1 rounded-lg text-xs font-medium border ${styles[level]}`}>
        {labels[level]}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
            <UserCircle className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">员工档案</h1>
            <p className="text-gray-500 text-sm">管理员工信息、查看档案详情</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setShowAiPanel(!showAiPanel); if (!aiRiskAnalysis) fetchAiRiskAnalysis(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${showAiPanel
                ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg'
                : 'bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-600 border border-indigo-200 hover:shadow-md'
              }`}
          >
            <Bot size={18} />
            <Sparkles size={14} />
            <span>AI分析</span>
          </button>
          {user?.role === 'admin' && (
            <button className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors shadow-lg">
              <Plus size={18} />
              <span>添加员工</span>
            </button>
          )}
        </div>
      </div>

      {/* AI分析面板 */}
      {showAiPanel && (
        <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 rounded-2xl p-6 border border-indigo-100 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bot className="text-indigo-600" size={24} />
              <h3 className="text-lg font-bold text-indigo-800">AI人才流失风险分析</h3>
            </div>
            <button
              onClick={fetchAiRiskAnalysis}
              className="p-2 hover:bg-white/50 rounded-lg transition-colors"
              disabled={aiLoading}
            >
              <RefreshCw size={18} className={`text-indigo-600 ${aiLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {aiLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
              <span className="ml-3 text-indigo-600">正在分析...</span>
            </div>
          ) : aiRiskAnalysis ? (
            <div className="space-y-4">
              {/* 统计卡片 */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-white rounded-xl p-4 border border-indigo-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Users className="text-gray-400" size={18} />
                    <span className="text-sm text-gray-500">总员工数</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-800">{aiRiskAnalysis.summary.total_employees}</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-red-100">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="text-red-500" size={18} />
                    <span className="text-sm text-gray-500">高风险</span>
                  </div>
                  <p className="text-2xl font-bold text-red-600">{aiRiskAnalysis.summary.high_risk_count}</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-yellow-100">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingDown className="text-yellow-500" size={18} />
                    <span className="text-sm text-gray-500">中风险</span>
                  </div>
                  <p className="text-2xl font-bold text-yellow-600">{aiRiskAnalysis.summary.medium_risk_count}</p>
                </div>
              </div>

              {/* 高风险员工列表 */}
              {aiRiskAnalysis.high_risk.length > 0 && (
                <div className="bg-white rounded-xl p-4 border border-red-100">
                  <h4 className="font-semibold text-red-700 mb-3 flex items-center gap-2">
                    <AlertTriangle size={16} />
                    高风险员工预警
                  </h4>
                  <div className="space-y-2">
                    {aiRiskAnalysis.high_risk.map(emp => (
                      <div key={emp.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                            <UserCircle className="text-red-500" size={20} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-800">{emp.real_name || '未设置'}</p>
                            <p className="text-xs text-gray-500">{emp.department_name || '未分配部门'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-red-600">风险评分: {emp.risk_score}</p>
                          <p className="text-xs text-gray-500">{emp.risk_factors.join('、')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
              placeholder="搜索姓名、电话、工号..."
              value={filters.keyword}
              onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
              className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>
        <select
          value={filters.department_id}
          onChange={(e) => setFilters(prev => ({ ...prev, department_id: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value="">全部部门</option>
          {departments.map(dept => (
            <option key={dept.id} value={dept.id}>{dept.name}</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value="">全部状态</option>
          <option value="active">在职</option>
          <option value="probation">试用期</option>
          <option value="resigned">已离职</option>
        </select>
        <button
          onClick={fetchEmployees}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
        >
          <RefreshCw size={16} />
          刷新
        </button>
      </div>

      {/* 员工列表 */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500"></div>
          </div>
        ) : employees.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <UserCircle size={48} className="mx-auto mb-4 text-gray-300" />
            <p>暂无员工数据</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">员工信息</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">部门/职位</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">联系方式</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">入职日期</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">状态</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {employees.map(emp => (
                <tr key={emp.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center text-white font-semibold">
                        {(emp.real_name || emp.username || '?')[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{emp.real_name || emp.username}</p>
                        <p className="text-sm text-gray-500">{emp.employee_no || '无工号'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-medium text-gray-700">{emp.department_name || '未分配'}</p>
                      <p className="text-sm text-gray-500">{emp.position || '-'}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <p className="text-sm text-gray-600 flex items-center gap-1">
                        <Phone size={14} className="text-gray-400" />
                        {emp.phone || '-'}
                      </p>
                      <p className="text-sm text-gray-500 flex items-center gap-1">
                        <Mail size={14} className="text-gray-400" />
                        {emp.email || '-'}
                      </p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm text-gray-600">
                      {emp.hire_date ? new Date(emp.hire_date).toLocaleDateString() : '-'}
                    </p>
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={emp.emp_status || 'active'} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => viewEmployee(emp.id)}
                        className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                        title="查看详情"
                      >
                        <Eye size={18} />
                      </button>
                      {user?.role === 'admin' && (
                        <button
                          className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
                          title="编辑"
                        >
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
            <p className="text-sm text-gray-500">
              共 {pagination.total} 条记录，第 {pagination.page}/{pagination.totalPages} 页
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page <= 1}
                className="px-3 py-1 border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white transition-colors"
              >
                上一页
              </button>
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page >= pagination.totalPages}
                className="px-3 py-1 border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white transition-colors"
              >
                下一页
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 员工详情弹窗 */}
      {showDetail && selectedEmployee && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowDetail(false)}>
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                  {(selectedEmployee.real_name || selectedEmployee.username || '?')[0].toUpperCase()}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-800">{selectedEmployee.real_name || selectedEmployee.username}</h2>
                  <p className="text-gray-500">{selectedEmployee.department_name} · {selectedEmployee.position || '无职位'}</p>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-6">
              {/* 基本信息 */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <UserCircle size={20} className="text-blue-500" />
                  基本信息
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div><span className="text-gray-500">工号：</span><span className="font-medium">{selectedEmployee.employee_no || '-'}</span></div>
                  <div><span className="text-gray-500">性别：</span><span className="font-medium">{selectedEmployee.gender === 'male' ? '男' : selectedEmployee.gender === 'female' ? '女' : '-'}</span></div>
                  <div><span className="text-gray-500">学历：</span><span className="font-medium">{selectedEmployee.education || '-'}</span></div>
                  <div><span className="text-gray-500">政治面貌：</span><span className="font-medium">{selectedEmployee.political_status || '-'}</span></div>
                </div>
              </div>
              {/* 在职信息 */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <Calendar size={20} className="text-green-500" />
                  在职信息
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div><span className="text-gray-500">入职日期：</span><span className="font-medium">{selectedEmployee.hire_date || '-'}</span></div>
                  <div><span className="text-gray-500">转正日期：</span><span className="font-medium">{selectedEmployee.regular_date || '-'}</span></div>
                  <div><span className="text-gray-500">合同到期：</span><span className="font-medium">{selectedEmployee.contract_end || '-'}</span></div>
                  <div><span className="text-gray-500">员工状态：</span><StatusBadge status={selectedEmployee.status || 'active'} /></div>
                </div>
              </div>
              {/* 联系方式 */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <Phone size={20} className="text-purple-500" />
                  联系方式
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div><span className="text-gray-500">手机：</span><span className="font-medium">{selectedEmployee.phone || '-'}</span></div>
                  <div><span className="text-gray-500">邮箱：</span><span className="font-medium">{selectedEmployee.email || '-'}</span></div>
                </div>
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setShowDetail(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors">
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
