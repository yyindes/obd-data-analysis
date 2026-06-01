import { useState, useEffect, useMemo } from 'react';
import { Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import WorkflowHome from './workflow/WorkflowHome';
import { workflowAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import WorkflowDetail from './WorkflowDetail';
import {
  GitBranch, Plus, Clock, CheckCircle, XCircle, AlertCircle,
  ChevronRight, ChevronLeft, FileText, User, Calendar, MessageSquare, Workflow, Zap, ArrowRight, Trash2,
  Users, DollarSign, Briefcase, Building, Package, Truck, Stamp, Search, LayoutGrid, ListFilter, List, Edit3, Send, Save, BarChart3, Shield, FileDown
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../components/common/PageHeader';
import DynamicForm from '../components/workflow/DynamicForm';
import WorkflowDelegation from './workflow/WorkflowDelegation';
import WorkflowStats from './workflow/WorkflowStats';

const statusConfig = {
  pending: { label: '待审批', color: 'bg-orange-100 text-orange-700', icon: Clock },
  approved: { label: '已通过', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-700', icon: XCircle },
  cancelled: { label: '已撤回', color: 'bg-gray-100 text-gray-500', icon: XCircle },
  draft: { label: '草稿', color: 'bg-blue-100 text-blue-600', icon: Edit3 },
  returned: { label: '已退回', color: 'bg-orange-100 text-orange-600', icon: AlertCircle }
};

// Category Configuration for Grouping
const categoryConfig = {
  hr: { label: '人事行政', colorClass: 'from-blue-500 to-indigo-500', bgClass: 'bg-blue-50', textClass: 'text-blue-600' },
  finance: { label: '财务相关', colorClass: 'from-green-500 to-emerald-500', bgClass: 'bg-green-50', textClass: 'text-green-600' },
  admin: { label: '行政综合', colorClass: 'from-purple-500 to-violet-500', bgClass: 'bg-purple-50', textClass: 'text-purple-600' },
  general: { label: '通用流程', colorClass: 'from-orange-500 to-amber-500', bgClass: 'bg-orange-50', textClass: 'text-orange-600' },
};

// Dynamic Icon Resolver
const IconMap = { FileText, Users, DollarSign, Briefcase, Building, Package, Truck, Stamp, Workflow };
const getIcon = (iconName) => IconMap[iconName] || FileText;

// 工作流列表组件 (Enhanced)
function WorkflowListView({ type }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { confirm } = useConfirm();
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });

  useEffect(() => {
    loadWorkflows(1);
    setSelectedIds([]); // Clear selection on tab change
  }, [type]);

  const loadWorkflows = async (page = pagination.page) => {
    try {
      setLoading(true);
      const params = { page, limit: pagination.limit };
      if (type === 'drafts') params.status = 'draft';

      let response;
      if (type === 'pending') {
        response = await workflowAPI.getPending(params);
      } else if (type === 'my' || type === 'drafts') {
        response = await workflowAPI.getMy(params);
      } else {
        response = await workflowAPI.getAll(params);
      }

      const data = response.data.requests || response.data.data || response.data || [];
      const paginationData = response.data.pagination || { page, limit: 10, total: data.length };

      setWorkflows(data);
      setPagination(paginationData);
    } catch (error) {
      console.error('Load workflows error:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const handleApprove = async (id, e) => {
    e.stopPropagation();
    try {
      await workflowAPI.approve(id, { comment: '同意' });
      toast.success('审批通过');
      loadWorkflows();
    } catch (error) {
      toast.error(error.response?.data?.error || '操作失败');
    }
  };

  const handleReject = async (id, e) => {
    e.stopPropagation();
    const reason = prompt('请输入拒绝原因:');
    if (!reason) return;
    try {
      await workflowAPI.reject(id, { comment: reason });
      toast.success('已拒绝');
      loadWorkflows();
    } catch (error) {
      toast.error(error.response?.data?.error || '操作失败');
    }
  };

  const handleBatchAction = async (action) => {
    let comment = '';
    if (action === 'reject') {
      comment = prompt('请输入批量拒绝的原因:');
      if (!comment) return;
    } else {
      comment = '批量通过';
    }

    const loadingToast = toast.loading(`正在批量处理 ${selectedIds.length} 项...`);
    try {
      const response = await workflowAPI.batchAction({
        ids: selectedIds,
        action,
        comment
      });

      const successCount = response.data.success.length;
      const failedCount = response.data.failed.length;

      if (failedCount === 0) {
        toast.success(`成功处理 ${successCount} 项`, { id: loadingToast });
      } else {
        toast.error(`完成: ${successCount} 成功, ${failedCount} 失败`, { id: loadingToast });
      }

      setSelectedIds([]);
      loadWorkflows();
    } catch (error) {
      toast.error('批量操作失败', { id: loadingToast });
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredWorkflows.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredWorkflows.map(w => w.id));
    }
  };

  const toggleSelectOne = (e, id) => {
    e.stopPropagation();
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const tabs = [
    { path: '/workflow', label: '概览', icon: LayoutGrid },
    { path: '/workflow/new', label: '发起申请', icon: Plus },
    { path: '/workflow/my', label: '我的申请', icon: FileText },
    { path: '/workflow/pending', label: '待我审批', icon: Clock },
    { path: '/workflow/drafts', label: '草稿箱', icon: Edit3 },
    { path: '/workflow/stats', label: '审批效能', icon: BarChart3, adminOnly: true },
    { path: '/workflow/delegation', label: '委托设置', icon: Shield }
  ];

  const location = useLocation();

  const filteredWorkflows = useMemo(() => {
    if (!searchTerm) return workflows;
    const term = searchTerm.toLowerCase();
    return workflows.filter(w => w.title?.toLowerCase().includes(term) || w.template_name?.toLowerCase().includes(term));
  }, [workflows, searchTerm]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="工作流审批"
        icon={<Workflow size={20} />}
        gradient="from-orange-600 via-orange-500 to-amber-500"
        actions={
          <div className="relative z-10 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {tabs.filter(tab => !tab.adminOnly || user?.role !== 'user').map(tab => {
              const Icon = tab.icon;
              const isActive = location.pathname === tab.path;
              return (
                <Link
                  key={tab.path}
                  to={tab.path}
                  className={`flex items-center px-3 py-1.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${isActive
                    ? 'bg-white text-orange-600 shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <Icon size={16} className="mr-1.5" />
                  {tab.label}
                </Link>
              );
            })}
          </div>
        }
      />

      {/* Search & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="搜索申请标题或业务类型..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all text-sm"
          />
        </div>
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 bg-orange-50 rounded-xl border border-orange-100 flex items-center gap-2">
            <span className="text-sm font-bold text-orange-600">{filteredWorkflows.length}</span>
            <span className="text-xs text-orange-400 font-medium">项审批</span>
          </div>
          <button
            onClick={() => {
              const url = `/api/workflow/export?status=${type === 'pending' ? 'pending' : 'all'}`;
              window.open(url, '_blank');
            }}
            className="px-4 py-2 bg-white border border-gray-200 rounded-xl flex items-center gap-2 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
            title="导出 CSV"
          >
            <FileDown size={16} />
            导出
          </button>
        </div>
      </div>

      {filteredWorkflows.length > 0 ? (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50/50 border-b border-gray-100">
                  {type === 'pending' && (
                    <th className="px-6 py-4 text-left">
                      <input
                        type="checkbox"
                        checked={selectedIds.length > 0 && selectedIds.length === filteredWorkflows.length}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">业务标题 & 类型</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">申请人</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">当前审批人</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">当前状态</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">发起时间</th>
                  <th className="px-6 py-4 text-right text-xs font-bold text-gray-400 uppercase tracking-wider">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredWorkflows.map(item => {
                  const status = statusConfig[item.status] || statusConfig.pending;
                  const StatusIcon = status.icon;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => item.status === 'draft' ? navigate(`/workflow/edit/${item.id}`) : navigate(`/workflow/requests/${item.id}`)}
                      className={`group hover:bg-orange-50/30 transition-colors cursor-pointer ${selectedIds.includes(item.id) ? 'bg-orange-50/50' : ''}`}
                    >
                      {type === 'pending' && (
                        <td className="px-6 py-5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(item.id)}
                            onChange={(e) => toggleSelectOne(e, item.id)}
                            className="w-4 h-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-4">
                          <div className="p-2.5 bg-gray-100 text-gray-400 rounded-xl group-hover:bg-orange-500 group-hover:text-white transition-all shadow-sm">
                            <GitBranch size={20} />
                          </div>
                          <div>
                            <div className="font-bold text-gray-900 leading-tight group-hover:text-orange-600 transition-colors">{item.title}</div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] font-bold text-gray-400 uppercase bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100">
                                {item.template_name || item.type}
                              </span>
                              {item.applicant_id === user.id && (
                                <span className="text-[10px] font-bold text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded border border-orange-100">
                                  我发起的
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">
                            {item.creator_name?.slice(0, 1) || '用'}
                          </div>
                          <span className="text-sm font-medium text-gray-700">{item.creator_name || item.applicant_name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        {item.current_approvers && item.current_approvers.length > 0 ? (
                          <div className="flex items-center gap-1" title={item.current_approvers.map(u => u.name).join(', ')}>
                            <div className="flex -space-x-1.5">
                              {item.current_approvers.slice(0, 3).map((u, i) => (
                                <div key={i} className="w-6 h-6 rounded-full bg-blue-100 border-2 border-white flex items-center justify-center text-[9px] font-bold text-blue-600">
                                  {u.name?.charAt(0)}
                                </div>
                              ))}
                              {item.current_approvers.length > 3 && (
                                <div className="w-6 h-6 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center text-[9px] font-bold text-gray-500">
                                  +{item.current_approvers.length - 3}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-1">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${status.color} border border-current/10`}>
                            <StatusIcon size={12} strokeWidth={3} />
                            {status.label}
                          </span>
                          {item.status === 'pending' && item.expected_at && new Date(item.expected_at) < new Date() && (
                            <span className="text-orange-500 animate-pulse" title={`超时未处理 (预期: ${formatDate(item.expected_at)})`}>🔥</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="text-sm text-gray-500 font-mono">
                          {formatDate(item.created_at)}
                        </div>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <div className="inline-flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          {type === 'pending' && item.status === 'pending' && (
                            <>
                              <button
                                onClick={(e) => { e.stopPropagation(); handleApprove(item.id, e); }}
                                className="p-2 text-green-600 hover:bg-green-100 rounded-lg transition-colors"
                                title="快速通过"
                              >
                                <CheckCircle size={18} />
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); handleReject(item.id, e); }}
                                className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                                title="快速驳回"
                              >
                                <XCircle size={18} />
                              </button>
                            </>
                          )}
                          {type === 'my' && item.status === 'pending' && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (!await confirm({ title: '撤回申请', message: '确定要撤销此流程吗？', type: 'warning' })) return;
                                try { await workflowAPI.revoke(item.id); loadWorkflows(); toast.success('已撤回'); } catch (err) { toast.error('撤回失败'); }
                              }}
                              className="p-2 text-orange-600 hover:bg-orange-100 rounded-lg transition-colors"
                              title="撤回申请"
                            >
                              <AlertCircle size={18} />
                            </button>
                          )}
                          {type === 'my' && ['cancelled', 'rejected', 'draft'].includes(item.status) && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (!await confirm({ title: '删除申请', message: '确定要彻底删除此记录吗？此操作不可撤销。', type: 'danger' })) return;
                                try {
                                  await workflowAPI.delete(item.id);
                                  loadWorkflows();
                                  toast.success('已删除');
                                } catch (err) {
                                  toast.error('删除失败');
                                }
                              }}
                              className="p-2 text-red-400 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors"
                              title="删除记录"
                            >
                              <Trash2 size={18} />
                            </button>
                          )}
                          <ChevronRight size={18} className="text-gray-300" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {pagination.total > pagination.limit && (
            <div className="px-6 py-4 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between">
              <div className="text-sm text-gray-400 font-medium">
                显示 第 <span className="text-gray-900">{(pagination.page - 1) * pagination.limit + 1}</span> 至 <span className="text-gray-900">{Math.min(pagination.page * pagination.limit, pagination.total)}</span> 项，共 <span className="text-gray-900 font-bold">{pagination.total}</span> 项
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => loadWorkflows(pagination.page - 1)}
                  disabled={pagination.page <= 1}
                  className="p-2 rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, Math.ceil(pagination.total / pagination.limit)) }).map((_, i) => {
                    const pageNum = i + 1;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => loadWorkflows(pageNum)}
                        className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm font-bold transition-all ${pagination.page === pageNum
                          ? 'bg-orange-500 text-white shadow-lg shadow-orange-200'
                          : 'text-gray-500 hover:bg-gray-100'
                          }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => loadWorkflows(pagination.page + 1)}
                  disabled={pagination.page >= Math.ceil(pagination.total / pagination.limit)}
                  className="p-2 rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-20 text-center flex flex-col items-center justify-center min-h-[400px]">
          <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-6">
            <GitBranch size={48} className="text-slate-300" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">暂无流程记录</h3>
          <p className="text-gray-500 mb-8 max-w-xs mx-auto">
            {type === 'pending' ? '当前没有需要您审批的流程' : type === 'my' ? '您还没有发起过任何流程申请' : type === 'drafts' ? '您的草稿箱是空的' : '暂无相关数据'}
          </p>
          {type !== 'pending' && (
            <button
              onClick={() => navigate('/workflow/new')}
              className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-slate-600 to-slate-700 text-white rounded-xl hover:shadow-lg transition-all font-bold"
            >
              <Plus size={18} className="mr-2" />
              发起新申请
            </button>
          )}
        </div>
      )}

      {/* Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 px-6 py-4 flex items-center gap-6 min-w-[400px]">
            <div className="flex items-center gap-3 pr-6 border-r border-gray-100">
              <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-bold text-sm">
                {selectedIds.length}
              </div>
              <span className="text-sm font-bold text-gray-900">项已选择</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleBatchAction('approve')}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors text-sm font-bold"
              >
                <CheckCircle size={16} />
                批量通过
              </button>
              <button
                onClick={() => handleBatchAction('reject')}
                className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors text-sm font-bold"
              >
                <XCircle size={16} />
                批量驳回
              </button>
              <button
                onClick={() => setSelectedIds([])}
                className="px-4 py-2 text-gray-500 hover:text-gray-700 text-sm font-medium"
              >
                取消选择
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 发起申请组件 (Enterprise Version with Categories)
function CreateWorkflow() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation(); // Add useLocation
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [formData, setFormData] = useState({ title: '', content: '', custom_data: {} });
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [recentlyUsedIds, setRecentlyUsedIds] = useState([]);

  // Recently Used Helpers
  const RECENT_KEY = 'workflow_recent_templates';
  const MAX_RECENT = 3;

  const loadRecentlyUsed = () => {
    try {
      const stored = localStorage.getItem(RECENT_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  };

  const saveRecentlyUsed = (templateId) => {
    const recent = loadRecentlyUsed().filter(id => id !== templateId);
    recent.unshift(templateId);
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, MAX_RECENT)));
    setRecentlyUsedIds(recent.slice(0, MAX_RECENT));
  };

  useEffect(() => {
    loadTemplates();
    setRecentlyUsedIds(loadRecentlyUsed());
  }, []);

  const loadTemplates = async () => {
    try {
      const response = await workflowAPI.getTemplates();
      const allTemplates = response.data || [];
      setTemplates(allTemplates);

      // Auto-select template from query params
      const searchParams = new URLSearchParams(location.search);
      const templateId = searchParams.get('template');
      if (templateId) {
        const found = allTemplates.find(t => t.id === templateId);
        if (found) {
          setSelectedTemplate(found);
        }
      }
    } catch (error) {
      console.error('Load templates error:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupedTemplates = useMemo(() => {
    const groups = {};
    templates.forEach(t => {
      const cat = t.category || 'general';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(t);
    });
    return groups;
  }, [templates]);

  const displayedTemplates = useMemo(() => {
    if (activeCategory === 'all') return templates;
    return groupedTemplates[activeCategory] || [];
  }, [templates, groupedTemplates, activeCategory]);

  // Recently Used Templates (resolved)
  const recentTemplates = useMemo(() => {
    return recentlyUsedIds.map(id => templates.find(t => t.id === id)).filter(Boolean);
  }, [recentlyUsedIds, templates]);

  const handleSubmit = async (e, asDraft = false) => {
    e.preventDefault();
    if (!selectedTemplate || !formData.title.trim()) {
      toast.error('请选择流程类型并填写标题');
      return;
    }
    try {
      // Save to Recently Used
      saveRecentlyUsed(selectedTemplate.id);

      await workflowAPI.create({
        template_id: selectedTemplate.id,
        title: formData.title,
        form_data: {
          content: formData.content,
          ...formData.custom_data // Flatten for easier legacy support if needed
        },
        status: asDraft ? 'draft' : 'pending'
      });
      toast.success(asDraft ? '草稿已保存' : '申请已提交');
      navigate(asDraft ? '/workflow/drafts' : '/workflow/my');
    } catch (error) {
      toast.error(error.response?.data?.error || '操作失败');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  const categoryTabs = [{ key: 'all', label: '全部' }, ...Object.entries(categoryConfig).map(([k, v]) => ({ key: k, label: v.label }))];

  return (
    <div className="space-y-6">
      <PageHeader
        title="发起申请"
        icon={<Plus size={20} />}
        gradient="from-orange-600 via-orange-500 to-amber-500"
        actions={
          <button
            onClick={() => navigate('/workflow/my')}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-xl backdrop-blur-sm transition-all text-sm font-medium"
          >
            返回列表
          </button>
        }
      />

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left: Template Selection */}
        <div className="lg:w-1/3 xl:w-1/4 space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sticky top-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 flex items-center">
                <div className="p-2 bg-orange-100 rounded-lg mr-3">
                  <LayoutGrid size={20} className="text-orange-600" />
                </div>
                选择流程
              </h2>
            </div>

            <div className="flex bg-gray-100 rounded-xl p-1 gap-1 mb-4">
              {['all', 'hr', 'finance', 'admin'].map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`flex-1 px-2 py-1.5 text-xs font-bold rounded-lg transition-all ${activeCategory === cat ? 'bg-white shadow text-orange-600' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  {cat === 'all' ? '全部' : categoryConfig[cat]?.label.slice(0, 2)}
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-[calc(100vh-320px)] overflow-y-auto pr-2 custom-scrollbar">
              {displayedTemplates.map(template => {
                const catCfg = categoryConfig[template.category] || categoryConfig.general;
                const TemplateIcon = getIcon(template.icon);
                const isSelected = selectedTemplate?.id === template.id;
                return (
                  <div
                    key={template.id}
                    onClick={() => setSelectedTemplate(template)}
                    className={`relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer group ${isSelected
                      ? `border-orange-500 bg-orange-50/50 shadow-sm`
                      : 'border-transparent bg-gray-50/50 hover:border-orange-200 hover:bg-white hover:shadow-md'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg transition-all ${isSelected
                        ? `bg-orange-500 text-white shadow-lg`
                        : `${catCfg.bgClass} ${catCfg.textClass} group-hover:scale-105`
                        }`}>
                        <TemplateIcon size={18} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-bold text-sm truncate ${isSelected ? 'text-orange-900' : 'text-gray-700'}`}>{template.name}</h3>
                        <p className="text-[10px] text-gray-400 truncate mt-0.5">{template.description || '暂无描述'}</p>
                      </div>
                      {(user?.role === 'admin' || user?.role === 'superadmin') && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/workflow/design/${template.id}`);
                          }}
                          className={`p-1.5 rounded-lg transition-colors ${isSelected ? 'text-orange-500 hover:bg-white' : 'text-gray-300 hover:text-orange-500 hover:bg-white'}`}
                          title="修改流程"
                        >
                          <Edit3 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Form & Preview */}
        <div className="flex-1 space-y-6">
          {!selectedTemplate ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 flex flex-col items-center justify-center text-center text-gray-400 min-h-[500px]">
              <div className="w-20 h-20 bg-orange-50 rounded-full flex items-center justify-center mb-6">
                <Workflow size={40} className="text-orange-200" />
              </div>
              <h3 className="text-lg font-bold text-gray-600">请从左侧选择一个流程</h3>
              <p className="mt-2 text-sm max-w-xs text-gray-400">选择您需要申请的流程类型后即可开始填写申请单。</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
              <div className="bg-white px-8 py-6 flex items-center justify-between border-b border-gray-100">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-orange-50 rounded-xl text-orange-600">
                    {(() => {
                      const Icon = getIcon(selectedTemplate.icon);
                      return <Icon size={24} />;
                    })()}
                  </div>
                  <div>
                    <h3 className="font-bold text-xl text-gray-900">{selectedTemplate.name}</h3>
                    <p className="text-sm text-gray-400 mt-1">填写并提交您的审批申请</p>
                  </div>
                </div>
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-lg text-xs text-gray-500 font-bold border border-gray-100">
                  <Clock size={14} />
                  平均耗时: 2h
                </div>
              </div>

              <div className="p-6 md:p-8">
                <form onSubmit={(e) => handleSubmit(e)} className="space-y-8">
                  {/* Form fields */}
                  <div className="grid grid-cols-1 gap-6">
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2.5">申请标题 <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        required
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        className="w-full px-5 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 focus:bg-white transition-all text-gray-900 font-semibold"
                        placeholder={`请输入申请标题 (例如: ${user.real_name}的${selectedTemplate.name})`}
                      />
                    </div>

                    {/* Dynamic Custom Fields */}
                    {selectedTemplate.form_fields && selectedTemplate.form_fields.length > 0 && (
                      <div className="p-6 bg-slate-50/50 rounded-2xl border-2 border-slate-100">
                        <label className="block text-sm font-bold text-slate-700 mb-6 flex items-center gap-2">
                          <List size={18} className="text-orange-500" />
                          业务详细信息 (表单)
                        </label>
                        <DynamicForm
                          fields={selectedTemplate.form_fields}
                          value={formData.custom_data}
                          onChange={(data) => setFormData({ ...formData, custom_data: data })}
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2.5">申请说明/正文</label>
                      <textarea
                        rows={6}
                        value={formData.content}
                        onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                        className="w-full px-5 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 focus:bg-white transition-all text-gray-900 min-h-[150px] leading-relaxed"
                        placeholder="如果不包含详细表单，请在此处填写申请原因、时间安排等具体事项..."
                      />
                    </div>
                  </div>

                  {/* Process Preview Section */}
                  <div className="p-6 bg-orange-50/50 rounded-3xl border border-orange-100/50">
                    <div className="flex items-center justify-between mb-6">
                      <h4 className="flex items-center gap-2 text-sm font-bold text-orange-900">
                        <GitBranch size={16} className="text-orange-600" />
                        审批流程预览
                      </h4>
                      <span className="text-[10px] font-bold text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Standard Process
                      </span>
                    </div>

                    <div className="flex items-center gap-4 overflow-x-auto pb-4 custom-scrollbar-h">
                      <div className="flex-shrink-0 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-white shadow-sm border border-orange-100 flex items-center justify-center text-xs font-bold text-orange-600">
                          开
                        </div>
                        <div className="text-[10px] font-bold text-orange-400 uppercase tracking-tighter">Start</div>
                      </div>

                      {(selectedTemplate.steps || []).map((step, idx) => (
                        <div key={idx} className="flex-shrink-0 flex items-center gap-4">
                          <ArrowRight size={16} className="text-orange-200" />
                          <div className="flex items-center gap-3 px-4 py-3 bg-white rounded-2xl border-2 border-orange-50 shadow-sm hover:border-orange-100 transition-colors">
                            <div className="w-8 h-8 rounded-xl bg-orange-100 flex items-center justify-center">
                              <User size={14} className="text-orange-600" />
                            </div>
                            <div className="min-w-[80px]">
                              <div className="text-xs font-bold text-slate-800 leading-tight">{step.name}</div>
                              <div className="text-[9px] font-medium text-slate-400 mt-1 uppercase">Approver</div>
                            </div>
                          </div>
                        </div>
                      ))}

                      <div className="flex-shrink-0 flex items-center gap-4">
                        <ArrowRight size={16} className="text-orange-200" />
                        <div className="w-10 h-10 rounded-2xl bg-green-500 shadow-lg shadow-green-100 flex items-center justify-center text-xs font-bold text-white border-2 border-green-400">
                          结
                        </div>
                        <div className="text-[10px] font-bold text-green-500 uppercase tracking-tighter">Done</div>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-4 pt-8 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={(e) => handleSubmit(e, true)}
                      className="px-8 py-3.5 border-2 border-gray-100 text-gray-500 rounded-2xl hover:bg-gray-50 hover:border-gray-200 font-bold transition-all flex items-center gap-2"
                    >
                      <Save size={18} />
                      保存草稿
                    </button>
                    <button
                      type="submit"
                      className="flex-1 md:flex-none flex items-center justify-center gap-2 px-12 py-3.5 bg-gradient-to-r from-orange-500 to-amber-600 text-white rounded-2xl hover:shadow-2xl hover:shadow-orange-200 hover:-translate-y-1 active:translate-y-0 transition-all font-bold shadow-xl shadow-orange-100 text-lg"
                    >
                      <Send size={20} />
                      立即提交申请
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 主组件
export default function WorkflowList() {
  return (
    <Routes>
      <Route index element={<WorkflowHome />} />
      <Route path="new" element={<CreateWorkflow />} />
      <Route path="my" element={<WorkflowListView type="my" />} />
      <Route path="pending" element={<WorkflowListView type="pending" />} />
      <Route path="drafts" element={<WorkflowListView type="drafts" />} />
      <Route path="stats" element={<WorkflowStats />} />
      <Route path="delegation" element={<WorkflowDelegation />} />
      <Route path="requests/:id" element={<WorkflowDetail />} />
      <Route path="*" element={<Navigate to="pending" replace />} />
    </Routes>
  );
}
