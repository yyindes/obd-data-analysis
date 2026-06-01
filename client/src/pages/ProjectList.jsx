import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectsAPI, organizationAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import {
  FolderKanban, Plus, Search, Filter, LayoutGrid, List, Calendar,
  Users, Clock, TrendingUp, AlertTriangle, CheckCircle2, Pause,
  MoreHorizontal, ChevronRight, Target, X, Settings
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../components/common/PageHeader';

// 项目状态配置
const STATUS_CONFIG = {
  planning: { label: '规划中', color: 'bg-gray-100 text-gray-700', dot: 'bg-gray-400' },
  in_progress: { label: '进行中', color: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' },
  on_hold: { label: '已暂停', color: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500' },
  completed: { label: '已完成', color: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  cancelled: { label: '已取消', color: 'bg-red-100 text-red-700', dot: 'bg-red-500' },
  archived: { label: '已归档', color: 'bg-purple-100 text-purple-700', dot: 'bg-purple-500' }
};

const PRIORITY_CONFIG = {
  low: { label: '低', color: 'text-gray-500' },
  medium: { label: '中', color: 'text-blue-500' },
  high: { label: '高', color: 'text-orange-500' },
  urgent: { label: '紧急', color: 'text-red-500' }
};

export default function ProjectList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { confirm } = useConfirm();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [myProjects, setMyProjects] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all'); // all | manager | member
  const [viewMode, setViewMode] = useState('list'); // list | grid
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // 创建项目模态框
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState('basic'); // basic | team
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [collabDepts, setCollabDepts] = useState([]); // 协作部门
  const [form, setForm] = useState({
    name: '', code: '', description: '', priority: 'medium', type: 'internal',
    start_date: '', end_date: '', budget: '', manager_id: '', department_id: ''
  });

  useEffect(() => {
    loadData();
    loadStats();
  }, [currentPage, selectedStatus, searchTerm, myProjects, roleFilter]);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await projectsAPI.getAll({
        page: currentPage,
        limit: 12,
        status: selectedStatus || undefined,
        search: searchTerm || undefined,
        my_projects: myProjects || undefined,
        role_filter: roleFilter !== 'all' ? roleFilter : undefined
      });
      setProjects(res.data?.data || []);
      setTotalPages(res.data?.pagination?.totalPages || 1);
    } catch (error) {
      console.error('Load projects error:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const res = await projectsAPI.getStats();
      setStats(res.data);
    } catch (error) {
      console.error('Load stats error:', error);
    }
  };

  const handleOpenModal = async () => {
    try {
      const [empRes, deptRes] = await Promise.all([
        organizationAPI.getEmployees({ limit: 100 }),
        organizationAPI.getDepartments()
      ]);
      setEmployees(empRes.data?.employees || []);
      setDepartments(deptRes.data || []);
      setForm({
        name: '', code: '', description: '', priority: 'medium', type: 'internal',
        start_date: '', end_date: '', budget: '', manager_id: user?.id || '', department_id: ''
      });
      setSelectedMembers([]);
      setCollabDepts([]);
      setShowModal(true);
    } catch (error) {
      toast.error('加载数据失败');
    }
  };

  const handleCreate = async () => {
    if (!form.name) {
      toast.error('请输入项目名称');
      return;
    }
    try {
      await projectsAPI.create({ ...form, members: selectedMembers });
      toast.success('项目创建成功');
      setShowModal(false);
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '创建失败');
    }
  };

  const handleDelete = async (project) => {
    if (!await confirm({
      title: '删除项目',
      message: `确定要删除项目"${project.name}"吗？此操作不可恢复！`,
      type: 'danger',
      confirmText: '删除'
    })) return;
    try {
      await projectsAPI.delete(project.id);
      toast.success('项目已删除');
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '删除失败');
    }
  };

  const getProgressColor = (progress) => {
    if (progress >= 80) return 'bg-green-500';
    if (progress >= 50) return 'bg-blue-500';
    if (progress >= 20) return 'bg-yellow-500';
    return 'bg-gray-300';
  };

  const handleProjectClick = (project) => {
    // 管理员可以查看所有项目
    if (user?.role === 'admin' || project.is_member) {
      navigate(`/projects/${project.id}`);
    } else {
      toast.error('您不是该项目的成员，无权查看详情');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="项目管理"
        icon={<FolderKanban size={20} />}
        gradient="from-cyan-600 via-blue-600 to-indigo-600"
        stats={stats ? [
          { label: '我的项目', value: stats.myProjects, icon: FolderKanban },
          { label: '进行中', value: stats.byStatus?.in_progress || 0, icon: TrendingUp },
          { label: '我的任务', value: stats.myTasks, icon: CheckCircle2 },
          { label: '即将到期', value: stats.dueSoon, icon: Clock },
          { label: '已逾期', value: stats.overdue, icon: AlertTriangle }
        ] : []}
        actions={
          <button
            onClick={handleOpenModal}
            className="inline-flex items-center px-3 py-1.5 bg-white text-blue-600 rounded-lg hover:bg-white/90 transition-all shadow-sm text-sm font-medium border border-transparent"
          >
            <Plus size={16} className="mr-1.5" />
            新建项目
          </button>
        }
      />

      {/* 筛选和搜索 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        {/* 角色筛选 Tab */}
        <div className="flex items-center gap-2 mb-4 pb-3 border-b">
          {[
            { key: 'all', label: '全部项目', icon: FolderKanban },
            { key: 'manager', label: '我负责的', icon: Target },
            { key: 'member', label: '我参与的', icon: Users }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => { setRoleFilter(tab.key); setCurrentPage(1); }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${roleFilter === tab.key
                ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-md'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
            >
              <tab.icon size={16} />
              {tab.label}
              {stats && tab.key === 'manager' && (
                <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs ${roleFilter === 'manager' ? 'bg-white/20' : 'bg-blue-100 text-blue-600'
                  }`}>
                  {stats.myManagedProjects || 0}
                </span>
              )}
              {stats && tab.key === 'member' && (
                <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs ${roleFilter === 'member' ? 'bg-white/20' : 'bg-green-100 text-green-600'
                  }`}>
                  {stats.myParticipatedProjects || 0}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* 搜索和状态筛选 */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px] max-w-md relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="搜索项目..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-4 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500"
          >
            <option value="">全部状态</option>
            {Object.entries(STATUS_CONFIG).map(([key, val]) => (
              <option key={key} value={key}>{val.label}</option>
            ))}
          </select>

          <div className="flex items-center gap-1 ml-auto bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <LayoutGrid size={18} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <List size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* 项目列表 */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
        </div>
      ) : projects.length > 0 ? (
        viewMode === 'grid' ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map(project => {
              const status = STATUS_CONFIG[project.status] || STATUS_CONFIG.planning;
              const priority = PRIORITY_CONFIG[project.priority] || PRIORITY_CONFIG.medium;
              const canAccess = user?.role === 'admin' || project.is_member;
              return (
                <div
                  key={project.id}
                  onClick={() => handleProjectClick(project)}
                  className={`bg-white rounded-2xl shadow-sm border overflow-hidden transition-all duration-300 group
                    ${canAccess ? 'border-gray-100 hover:shadow-xl cursor-pointer' : 'border-gray-100 opacity-75 cursor-not-allowed'}`}
                >
                  {/* 项目封面 */}
                  <div className="h-32 bg-gradient-to-br from-blue-500 to-indigo-600 relative">
                    {project.cover_image && (
                      <img src={project.cover_image} alt="" className="w-full h-full object-cover" />
                    )}
                    <div className="absolute top-3 left-3 flex gap-2">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${status.color}`}>
                        {status.label}
                      </span>
                      {project.manager_id === user?.id ? (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-500 text-white flex items-center gap-1">
                          <Target size={10} />
                          负责
                        </span>
                      ) : project.is_member ? (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-500 text-white flex items-center gap-1">
                          <Users size={10} />
                          参与
                        </span>
                      ) : null}
                    </div>
                    <div className="absolute top-3 right-3">
                      <span className={`text-xs font-semibold px-2 py-1 bg-white/90 rounded-full ${priority.color}`}>
                        {priority.label}优先级
                      </span>
                    </div>
                  </div>

                  <div className="p-4">
                    <div className="mb-3">
                      <span className="text-xs text-gray-400 font-mono">{project.code}</span>
                      <h3 className="font-bold text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                        {project.name}
                      </h3>
                      <p className="text-sm text-gray-500 line-clamp-2 mt-1">
                        {project.description || '暂无描述'}
                      </p>
                    </div>

                    {/* 进度条 */}
                    <div className="mb-3">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-500">进度</span>
                        <span className="font-medium">{project.progress || 0}%</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${getProgressColor(project.progress || 0)} transition-all`}
                          style={{ width: `${project.progress || 0}%` }}
                        />
                      </div>
                    </div>

                    {/* 项目信息 */}
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <Users size={14} />
                          {project.member_count || 0}人
                        </span>
                        <span className="flex items-center gap-1">
                          <Target size={14} />
                          {project.task_count || 0}任务
                        </span>
                      </div>
                      {project.manager_name && (
                        <span className="text-blue-600">{project.manager_name}</span>
                      )}
                    </div>
                  </div>

                  {/* 底部 */}
                  <div className="px-4 py-3 bg-gray-50/80 border-t flex justify-between items-center">
                    <div className="text-xs text-gray-400">
                      {project.start_date && (
                        <span>{project.start_date.split('T')[0]}</span>
                      )}
                      {project.start_date && project.end_date && <span> ~ </span>}
                      {project.end_date && (
                        <span>{project.end_date.split('T')[0]}</span>
                      )}
                    </div>
                    {canAccess ? (
                      <ChevronRight size={16} className="text-gray-400 group-hover:text-blue-600 transition-colors" />
                    ) : (
                      <span className="text-xs text-gray-400">无权限</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* 列表视图 */
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">项目名称</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">状态</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">进度</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">负责人</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">截止日期</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {projects.map(project => {
                  const status = STATUS_CONFIG[project.status] || STATUS_CONFIG.planning;
                  const canAccess = user?.role === 'admin' || project.is_member;
                  return (
                    <tr
                      key={project.id}
                      onClick={() => handleProjectClick(project)}
                      className={canAccess ? 'hover:bg-gray-50 cursor-pointer' : 'opacity-75 cursor-not-allowed'}
                    >
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <div>
                            <span className="text-xs text-gray-400">{project.code}</span>
                            <p className="font-medium text-gray-900">{project.name}</p>
                          </div>
                          {/* 显示用户角色：负责 or 参与 */}
                          {project.manager_id === user?.id ? (
                            <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700 flex items-center gap-1">
                              <Target size={12} />
                              负责
                            </span>
                          ) : project.is_member ? (
                            <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700 flex items-center gap-1">
                              <Users size={12} />
                              参与
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${getProgressColor(project.progress || 0)}`}
                              style={{ width: `${project.progress || 0}%` }}
                            />
                          </div>
                          <span className="text-sm text-gray-600">{project.progress || 0}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600">
                        {project.manager_name || '-'}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600">
                        {project.end_date?.split('T')[0] || '-'}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleProjectClick(project); }}
                            className="px-2.5 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-all"
                          >
                            查看
                          </button>
                          {(user?.role === 'admin' || project.manager_id === user?.id) && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDelete(project); }}
                              className="px-2.5 py-1 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-all"
                            >
                              删除
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center">
          <div className="w-20 h-20 bg-blue-100 rounded-full mx-auto flex items-center justify-center mb-4">
            <FolderKanban size={40} className="text-blue-400" />
          </div>
          <p className="text-gray-500">暂无项目数据</p>
          <button
            onClick={handleOpenModal}
            className="mt-4 px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            创建第一个项目
          </button>
        </div>
      )}

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="px-4 py-2 rounded-lg border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            上一页
          </button>
          <span className="px-4 py-2 text-gray-600">{currentPage} / {totalPages}</span>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="px-4 py-2 rounded-lg border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            下一页
          </button>
        </div>
      )}

      {/* 创建项目模态框 */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4 flex-shrink-0 flex justify-between items-center">
              <h2 className="text-xl font-bold text-white">新建项目</h2>
              <button onClick={() => setShowModal(false)} className="text-white/80 hover:text-white">
                <X size={24} />
              </button>
            </div>

            {/* Tabs Navigation */}
            <div className="flex border-b border-gray-100 px-6 pt-2">
              <button
                onClick={() => setActiveTab('basic')}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'basic' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
              >
                基本信息
              </button>
              <button
                onClick={() => setActiveTab('team')}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'team' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
              >
                团队配置
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
              {activeTab === 'basic' ? (
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">项目名称 *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="输入项目名称"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">项目编码</label>
                    <input
                      type="text"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="自动生成"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">项目类型</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="internal">内部项目</option>
                      <option value="external">外部项目</option>
                      <option value="research">研发项目</option>
                      <option value="maintenance">运维项目</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">优先级</label>
                    <select
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="low">低</option>
                      <option value="medium">中</option>
                      <option value="high">高</option>
                      <option value="urgent">紧急</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">预算(元)</label>
                    <input
                      type="number"
                      value={form.budget}
                      onChange={(e) => setForm({ ...form, budget: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">开始日期</label>
                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">结束日期</label>
                    <input
                      type="date"
                      value={form.end_date}
                      onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">项目描述</label>
                    <textarea
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 resize-none"
                      rows={5}
                      placeholder="项目简介..."
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">所属部门 *</label>
                      <select
                        value={form.department_id}
                        onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">选择部门</option>
                        {departments.map(dept => (
                          <option key={dept.id} value={dept.id}>{dept.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">项目经理</label>
                      <select
                        value={form.manager_id}
                        onChange={(e) => setForm({ ...form, manager_id: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">选择项目经理</option>
                        {employees.map(emp => (
                          <option key={emp.id} value={emp.id}>{emp.real_name || emp.username}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">协作部门</label>
                    <div className="flex flex-wrap gap-2">
                      {departments.filter(d => d.id !== form.department_id).map(dept => {
                        const isSelected = collabDepts.includes(dept.id);
                        return (
                          <button
                            key={dept.id}
                            type="button"
                            onClick={() => {
                              if (isSelected) {
                                setCollabDepts(collabDepts.filter(id => id !== dept.id));
                                // 移除该部门成员
                                const deptMembers = employees.filter(e => e.department_id === dept.id).map(e => e.id);
                                setSelectedMembers(selectedMembers.filter(id => !deptMembers.includes(id)));
                              } else {
                                setCollabDepts([...collabDepts, dept.id]);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg text-sm transition-all ${isSelected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                          >
                            {dept.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col min-h-0">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      项目成员 <span className="text-gray-400 font-normal">(可多选)</span>
                    </label>
                    <div className="border rounded-lg p-3 max-h-[300px] overflow-y-auto bg-gray-50 space-y-3 custom-scrollbar">
                      {/* 所属部门成员 */}
                      {form.department_id && (
                        <div>
                          <div className="text-xs font-medium text-blue-600 mb-2 flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                            {departments.find(d => d.id === form.department_id)?.name || '所属部门'}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {employees.filter(emp => emp.department_id === form.department_id && emp.id !== form.manager_id).map(emp => {
                              const isSelected = selectedMembers.includes(emp.id);
                              return (
                                <button
                                  key={emp.id}
                                  type="button"
                                  onClick={() => {
                                    if (isSelected) {
                                      setSelectedMembers(selectedMembers.filter(id => id !== emp.id));
                                    } else {
                                      setSelectedMembers([...selectedMembers, emp.id]);
                                    }
                                  }}
                                  className={`px-3 py-1.5 rounded-full text-sm transition-all ${isSelected
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white border border-gray-200 text-gray-700 hover:border-blue-400'
                                    }`}
                                >
                                  {emp.real_name || emp.username}
                                </button>
                              );
                            })}
                            {employees.filter(emp => emp.department_id === form.department_id && emp.id !== form.manager_id).length === 0 && (
                              <span className="text-gray-400 text-sm">该部门暂无其他成员</span>
                            )}
                          </div>
                        </div>
                      )}
                      {!form.department_id && (
                        <div className="text-gray-400 text-sm py-2 text-center">请先在上方选择所属部门</div>
                      )}
                      {/* 协作部门成员 */}
                      {collabDepts.map(deptId => {
                        const dept = departments.find(d => d.id === deptId);
                        const deptEmployees = employees.filter(emp => emp.department_id === deptId && emp.id !== form.manager_id);
                        return (
                          <div key={deptId}>
                            <div className="text-xs font-medium text-indigo-600 mb-2 flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                              {dept?.name || '协作部门'}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {deptEmployees.map(emp => {
                                const isSelected = selectedMembers.includes(emp.id);
                                return (
                                  <button
                                    key={emp.id}
                                    type="button"
                                    onClick={() => {
                                      if (isSelected) {
                                        setSelectedMembers(selectedMembers.filter(id => id !== emp.id));
                                      } else {
                                        setSelectedMembers([...selectedMembers, emp.id]);
                                      }
                                    }}
                                    className={`px-3 py-1.5 rounded-full text-sm transition-all ${isSelected
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-white border border-gray-200 text-gray-700 hover:border-indigo-400'
                                      }`}
                                  >
                                    {emp.real_name || emp.username}
                                  </button>
                                );
                              })}
                              {deptEmployees.length === 0 && (
                                <span className="text-gray-400 text-sm">该部门暂无成员</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {selectedMembers.length > 0 && (
                        <div className="pt-2 border-t text-xs text-gray-500">
                          已选择 {selectedMembers.length} 人
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-3 flex-shrink-0">
              <button
                onClick={() => setShowModal(false)}
                className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleCreate}
                className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:shadow-lg transition-all"
              >
                创建项目
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
