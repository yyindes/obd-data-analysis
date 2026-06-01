import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import RichTextEditor from '../components/RichTextEditor';
import api, { tasksAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import {
  CheckSquare, Plus, Search, Filter, MoreHorizontal, Calendar, Clock, AlertCircle,
  CheckCircle, ArrowUpCircle, XCircle, ChevronDown, ChevronUp, ChevronRight, Bot, RefreshCw, X, Sparkles,
  FolderKanban, User, Zap, Trash2, ListChecks, Target, SlidersHorizontal, GitBranch, BarChart3, Play
} from 'lucide-react';
import toast from 'react-hot-toast';
import TaskBoard from '../components/tasks/TaskBoard';
import TaskCalendar from '../components/tasks/TaskCalendar';
import TaskGantt from '../components/tasks/TaskGantt';
import { organizationAPI } from '../services/api';
import PageHeader from '../components/common/PageHeader';

const priorityConfig = {
  high: { label: '高', color: 'bg-gradient-to-r from-red-500 to-pink-500 text-white', dot: 'bg-red-500' },
  medium: { label: '中', color: 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white', dot: 'bg-yellow-500' },
  low: { label: '低', color: 'bg-gray-200 text-gray-600', dot: 'bg-gray-400' }
};

const statusConfig = {
  pending: { label: '待开始', color: 'bg-gray-100 text-gray-700', icon: Clock },
  in_progress: { label: '进行中', color: 'bg-blue-100 text-blue-700', icon: Zap },
  completed: { label: '已完成', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  cancelled: { label: '已取消', color: 'bg-red-100 text-red-700', icon: XCircle }
};

export default function TaskList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { confirm } = useConfirm();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAICreator, setShowAICreator] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'medium',
    due_date: '',
    assignee_id: '', // Will be set to user.id in useEffect
    collaborator_ids: []
  });

  // Update assignee_id when user loads or modal opens
  useEffect(() => {
    if (showCreateModal && user?.id && !formData.assignee_id) {
      setFormData(prev => ({ ...prev, assignee_id: user.id }));
    }
  }, [showCreateModal, user]);
  const [ownerFilter, setOwnerFilter] = useState('all'); // all, assigned, created
  const [users, setUsers] = useState([]);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  // AI任务拆解状态
  const [aiSuggestions, setAiSuggestions] = useState([]);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);

  // 批量操作状态
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'board'
  // const [showFilterPanel, setShowFilterPanel] = useState(false); // 移除筛选面板折叠状态
  const [expandedTasks, setExpandedTasks] = useState(new Set()); // 展开的任务ID集合
  const [subtasks, setSubtasks] = useState({}); // 子任务缓存 { taskId: [subtasks] }
  const [quickTaskTitle, setQuickTaskTitle] = useState(''); // 快捷创建输入

  // 部门数据
  const [departments, setDepartments] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState('all'); // 部门筛选
  const [assigneeDeptId, setAssigneeDeptId] = useState(''); // 指派人部门筛选
  const [collaboratorDeptId, setCollaboratorDeptId] = useState(''); // 协作者部门筛选
  const [ganttViewMode, setGanttViewMode] = useState('Week'); // Appended Gantt view mode state
  const [newAttachments, setNewAttachments] = useState([]); // 新任务附件

  useEffect(() => {
    loadTasks();
  }, [filter, ownerFilter, searchKeyword, dateRange]);

  useEffect(() => {
    loadUsers();
    loadDepartments();
  }, []);

  const loadUsers = async () => {
    try {
      // 使用 getAllUsers 获取所有用户（无分页），否则只会获取前20个
      const res = await organizationAPI.getAllUsers();
      setUsers(res.data?.data || []);
    } catch (e) { console.log('Load users error:', e); }
  };

  const loadDepartments = async () => {
    try {
      const res = await organizationAPI.getDepartments();
      setDepartments(res.data || []);
    } catch (e) { console.log('Load departments error:', e); }
  };

  const loadTasks = async () => {
    try {
      setLoading(true);
      const params = {};

      // Default unified view parameters
      if (filter !== 'all') params.status = filter;
      if (searchKeyword.trim()) params.search = searchKeyword.trim();
      if (dateRange.start) params.start_date = dateRange.start;
      if (dateRange.end) params.end_date = dateRange.end;

      // Add Department filter
      if (selectedDeptId !== 'all') params.department_id = selectedDeptId;

      // Filter by scope (all/assigned/created)
      if (ownerFilter !== 'all') params.scope = ownerFilter;

      // Use Unified Endpoint
      const response = await tasksAPI.getUnifiedTasks(params);
      setTasks(response.data.data || []);
    } catch (error) {
      console.error('Load tasks error:', error);
      toast.error('加载任务失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error('请输入任务标题');
      return;
    }
    try {
      const res = await tasksAPI.create(formData);

      // 上传附件
      if (newAttachments.length > 0) {
        const uploadToast = toast.loading('正在上传附件...');
        try {
          // 并行上传
          await Promise.all(newAttachments.map(file => tasksAPI.uploadAttachment(res.data.id, file)));
          toast.dismiss(uploadToast);
        } catch (uplErr) {
          console.error('Attachment upload failed:', uplErr);
          toast.dismiss(uploadToast);
          toast.error('任务创建成功，但部分附件上传失败');
        }
      }

      toast.success('任务创建成功');
      setShowCreateModal(false);
      setFormData({
        title: '',
        description: '',
        priority: 'medium',
        due_date: '',
        assignee_id: user?.id || '', // Default to current user
        collaborator_ids: []
      });
      setNewAttachments([]);
      loadTasks();
    } catch (error) {
      toast.error(error.response?.data?.error || '创建失败');
    }
  };

  const handleUpdateStatus = async (taskId, status) => {
    try {
      await tasksAPI.updateStatus(taskId, status);
      toast.success('状态已更新');
      loadTasks();
    } catch (error) {
      toast.error('更新失败');
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!await confirm({
      title: '删除任务',
      message: '确定要删除这个任务吗？此操作不可恢复。',
      type: 'danger',
      confirmText: '删除'
    })) return;
    try {
      await tasksAPI.delete(taskId);
      toast.success('任务已删除');
      loadTasks();
    } catch (error) {
      toast.error('删除失败');
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '无截止日期';
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  };

  const isOverdue = (dueDate) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };


  // 批量操作处理
  const toggleSelection = (taskId) => {
    setSelectedTaskIds(prev => {
      if (prev.includes(taskId)) return prev.filter(id => id !== taskId);
      return [...prev, taskId];
    });
  };

  const toggleSelectAll = () => {
    if (selectedTaskIds.length === tasks.length) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(tasks.map(t => t.id));
    }
  };

  const handleBatchDelete = async () => {
    if (!await confirm({
      title: '批量删除',
      message: `确定要删除选中的 ${selectedTaskIds.length} 个任务吗？此操作不可恢复。`,
      type: 'danger',
      confirmText: '批量删除'
    })) return;
    try {
      await tasksAPI.batchDelete(selectedTaskIds);
      toast.success('批量删除成功');
      setSelectedTaskIds([]);
      loadTasks();
    } catch (error) {
      toast.error('批量删除失败');
    }
  };

  const handleBatchStatus = async (status) => {
    try {
      await tasksAPI.batchUpdateStatus(selectedTaskIds, status);
      toast.success('批量更新成功');
      setSelectedTaskIds([]);
      loadTasks();
    } catch (error) {
      toast.error('批量更新失败');
    }
  };

  // 展开/折叠子任务
  const toggleExpand = async (e, taskId) => {
    e.stopPropagation();
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId);
    } else {
      newExpanded.add(taskId);
      // 如果还没有加载过子任务，则加载
      if (!subtasks[taskId]) {
        try {
          const res = await tasksAPI.getOne(taskId);
          if (res.data?.subtasks) {
            setSubtasks(prev => ({ ...prev, [taskId]: res.data.subtasks }));
          }
        } catch (err) {
          console.error('Load subtasks error:', err);
        }
      }
    }
    setExpandedTasks(newExpanded);
  };

  // 快捷创建任务
  const handleQuickCreate = async (e) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    try {
      await tasksAPI.create({ title: quickTaskTitle.trim(), priority: 'medium' });
      toast.success('任务创建成功');
      setQuickTaskTitle('');
      loadTasks();
    } catch (error) {
      toast.error('创建失败');
    }
  };

  // AI智能拆解任务
  const handleAiAnalyze = async () => {
    if (!formData.title.trim()) {
      toast.error('请先输入任务标题');
      return;
    }

    try {
      setAiAnalyzing(true);
      setShowAiPanel(true);
      setAiSuggestions([]);

      const prompt = `请将以下任务拆解为3-5个具体的子任务，并预估工时：

任务标题：${formData.title}
${formData.description ? `任务描述：${formData.description}` : ''}

要求：
1. 每个子任务包含：标题、预估工时（小时）、优先级(high/medium/low)
2. 返回JSON数组格式，示例：[{"title":"子任务标题","hours":2,"priority":"medium"}]
3. 只返回JSON，不要其他内容`;

      const response = await fetch('/api/ai/quick-analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('obd_token')}`
        },
        body: JSON.stringify({
          type: 'task',
          question: prompt
        })
      });

      if (!response.ok) throw new Error('AI服务异常');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n').filter(line => line.startsWith('data: '));

        for (const line of lines) {
          const data = line.slice(6);
          if (data === '[DONE]') continue;
          try {
            const json = JSON.parse(data);
            if (json.content) fullContent += json.content;
          } catch { }
        }
      }

      // 解析AI返回的JSON
      const jsonMatch = fullContent.match(/\[.*\]/s);
      if (jsonMatch) {
        const subtasks = JSON.parse(jsonMatch[0]);
        setAiSuggestions(subtasks);
      } else {
        toast.error('AI返回格式异常，请重试');
      }
    } catch (error) {
      console.error('AI analyze error:', error);
      toast.error('AI分析失败');
    } finally {
      setAiAnalyzing(false);
    }
  };

  // 应用AI建议创建多个任务
  const applyAiSuggestions = async () => {
    if (aiSuggestions.length === 0) return;

    try {
      // 先创建主任务
      const res = await tasksAPI.create(formData);

      // 上传附件到主任务
      if (newAttachments.length > 0) {
        try {
          await Promise.all(newAttachments.map(file => tasksAPI.uploadAttachment(res.data.id, file)));
        } catch (uplErr) {
          console.error('AI Task attachment upload failed:', uplErr);
          toast.error('附件上传失败');
        }
      }

      // 创建子任务
      for (const sub of aiSuggestions) {
        await tasksAPI.create({
          title: `[${formData.title}] ${sub.title}`,
          description: `预估工时: ${sub.hours}小时`,
          priority: sub.priority || 'medium',
          due_date: formData.due_date
        });
      }

      toast.success(`已创建主任务和${aiSuggestions.length}个子任务`);
      setShowCreateModal(false);
      setShowAiPanel(false);
      setAiSuggestions([]);
      setFormData({ title: '', description: '', priority: 'medium', due_date: '' });
      setNewAttachments([]);
      loadTasks();
    } catch (error) {
      toast.error('创建失败');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="任务管理"
        icon={<Target size={20} />}
        gradient="from-purple-600 via-pink-600 to-red-600"
        stats={[
          { label: '待办', value: tasks.filter(t => t.status === 'pending').length, icon: Clock },
          { label: '进行', value: tasks.filter(t => t.status === 'in_progress').length, icon: Zap },
          { label: '完成', value: tasks.filter(t => t.status === 'completed').length, icon: CheckCircle },
          { label: '逾期', value: tasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'completed').length, icon: AlertCircle }
        ]}
        actions={
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowAICreator(true)}
              className="inline-flex items-center px-4 py-2 bg-white/20 backdrop-blur-sm text-white rounded-xl hover:bg-white/30 transition-all text-sm font-semibold border border-white/30 shadow-sm"
            >
              <Bot size={16} className="mr-2" />
              AI助手
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl hover:shadow-lg hover:shadow-purple-200 transition-all text-sm font-semibold shadow-md active:scale-95"
            >
              <Plus size={18} className="mr-1.5" />
              新建任务
            </button>
          </div>
        }
      />

      {/* Command Center - 悬浮式控制栏 */}
      <div className="sticky top-4 z-10 mx-1">
        <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-white/40 shadow-xl shadow-purple-500/5 p-2 flex items-center justify-between gap-4">

          {/* 左侧：视图切换 (Segmented Control) */}
          <div className="flex bg-gray-100/50 p-1 rounded-xl">
            {[
              { id: 'list', icon: ListChecks, label: '列表' },
              { id: 'board', icon: FolderKanban, label: '看板' },
              { id: 'calendar', icon: Calendar, label: '日历' },
              { id: 'gantt', icon: BarChart3, label: '甘特' }
            ].map(view => (
              <button
                key={view.id}
                onClick={() => setViewMode(view.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === view.id
                  ? 'bg-white text-purple-600 shadow-sm scale-100 ring-1 ring-black/5'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50 scale-95 hover:scale-100'
                  }`}
              >
                <view.icon size={16} />
                <span className="hidden sm:inline">{view.label}</span>
              </button>
            ))}
          </div>

          {/* 中间：智能搜索 */}
          <div className="flex-1 max-w-xl group">
            <div className="relative transition-all duration-300 transform group-hover:scale-[1.01]">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search size={16} className="text-gray-400 group-hover:text-purple-500 transition-colors" />
              </div>
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="搜索任务标题、描述或负责人..."
                className="block w-full pl-10 pr-3 py-2.5 border border-gray-200/60 rounded-xl leading-5 bg-gray-50/50 text-gray-900 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 transition-all shadow-sm"
              />
              {/* 快捷键提示 */}
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <span className="text-gray-400 text-xs border border-gray-200 rounded px-1.5 py-0.5">⌘K</span>
              </div>
            </div>
          </div>

          {/* 右侧：筛选器组 (Pills) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-hide">
            {/* 状态筛选 Pill */}
            <div className="relative group/filter">
              <button className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border transition-all ${filter !== 'all'
                ? 'bg-purple-50 text-purple-700 border-purple-200'
                : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300 hover:text-purple-600'
                }`}>
                <Filter size={14} />
                <span>{statusConfig[filter]?.label || '所有状态'}</span>
                <ChevronDown size={12} className="opacity-50" />
              </button>
              {/* 下拉菜单 (Hover显示) */}
              <div className="absolute right-0 top-full mt-2 w-40 bg-white rounded-xl shadow-xl border border-gray-100 p-1 opacity-0 group-hover/filter:opacity-100 invisible group-hover/filter:visible transition-all z-50 transform origin-top-right">
                <button onClick={() => setFilter('all')} className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-gray-50 text-gray-700">全部状态</button>
                {Object.entries(statusConfig).map(([k, v]) => (
                  <button key={k} onClick={() => setFilter(k)} className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-purple-50 text-gray-700 hover:text-purple-700 flex items-center gap-2">
                    <v.icon size={14} className={v.color.split(' ')[1]} /> {v.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 归属筛选 Pill */}
            <div className="relative group/filter">
              <button className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border transition-all ${ownerFilter !== 'all'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300 hover:text-blue-600'
                }`}>
                <User size={14} />
                <span>{ownerFilter === 'assigned' ? '分配给我' : ownerFilter === 'created' ? '我创建的' : '所有成员'}</span>
                <ChevronDown size={12} className="opacity-50" />
              </button>
              <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 p-1 opacity-0 group-hover/filter:opacity-100 invisible group-hover/filter:visible transition-all z-50 transform origin-top-right max-h-64 overflow-y-auto">
                <div className="p-1 mb-1 border-b border-gray-50">
                  {[
                    { value: 'all', label: '所有成员' },
                    { value: 'assigned', label: '分配给我' },
                    { value: 'created', label: '我创建的' }
                  ].map(item => (
                    <button key={item.value} onClick={() => setOwnerFilter(item.value)} className={`w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-blue-50 hover:text-blue-700 flex items-center justify-between ${ownerFilter === item.value ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700'}`}>
                      {item.label}
                      {ownerFilter === item.value && <CheckCircle size={12} />}
                    </button>
                  ))}
                </div>
                {users.length > 0 && (
                  <div className="p-1">
                    <div className="px-3 py-1 text-xs font-semibold text-gray-400 uppercase">选择成员</div>
                    {users.map(user => (
                      <button
                        key={user.id}
                        onClick={() => setOwnerFilter(user.id)}
                        className={`w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2 ${ownerFilter === user.id ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700'}`}
                      >
                        <div className="w-5 h-5 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {user.avatar ? <img src={user.avatar} className="w-full h-full object-cover" /> : <span className="text-[10px] text-gray-500">{user.real_name?.[0]}</span>}
                        </div>
                        <span className="truncate">{user.real_name}</span>
                        {ownerFilter === user.id && <CheckCircle size={12} className="ml-auto flex-shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 甘特图视图切换 (仅Gantt模式显示) */}
            {viewMode === 'gantt' && (
              <div className="bg-orange-50 p-1 rounded-xl flex border border-orange-100">
                {['Day', 'Week', 'Month'].map(mode => (
                  <button
                    key={mode}
                    onClick={() => setGanttViewMode(mode)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${ganttViewMode === mode
                      ? 'bg-white text-orange-600 shadow-sm'
                      : 'text-orange-400 hover:bg-white/50'
                      }`}
                  >
                    {mode === 'Day' ? '日' : mode === 'Week' ? '周' : '月'}
                  </button>
                ))}
              </div>
            )}

            {/* 清除筛选 */}
            {(filter !== 'all' || ownerFilter !== 'all' || searchKeyword) && (
              <button
                onClick={() => {
                  setFilter('all');
                  setOwnerFilter('all');
                  setSearchKeyword('');
                }}
                className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                title="清除所有筛选"
              >
                <X size={16} />
              </button>
            )}

            {/* 部门筛选 (仅管理者可见) */}
            {(user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'manager' || user?.position?.includes('部长') || user?.permissions?.includes('dept:view')) && (
              <div className="relative group/filter">
                <button className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border transition-all ${selectedDeptId !== 'all'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300 hover:text-amber-600'
                  }`}>
                  <FolderKanban size={14} />
                  <span>{departments.find(d => d.id === selectedDeptId)?.name || '所有部门'}</span>
                  <ChevronDown size={12} className="opacity-50" />
                </button>
                <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 p-1 opacity-0 group-hover/filter:opacity-100 invisible group-hover/filter:visible transition-all z-50 transform origin-top-right max-h-64 overflow-y-auto">
                  <div className="p-1">
                    <button
                      onClick={() => setSelectedDeptId('all')}
                      className={`w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-amber-50 hover:text-amber-700 flex items-center justify-between ${selectedDeptId === 'all' ? 'bg-amber-50 text-amber-700 font-medium' : 'text-gray-700'}`}
                    >
                      所有部门
                      {selectedDeptId === 'all' && <CheckCircle size={12} />}
                    </button>
                    {departments.map(dept => (
                      <button
                        key={dept.id}
                        onClick={() => setSelectedDeptId(dept.id)}
                        className={`w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-amber-50 hover:text-amber-700 flex items-center justify-between ${selectedDeptId === dept.id ? 'bg-amber-50 text-amber-700 font-medium' : 'text-gray-700'}`}
                      >
                        <span className="truncate">{dept.name}</span>
                        {selectedDeptId === dept.id && <CheckCircle size={12} className="flex-shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="w-px h-6 bg-gray-200 mx-1"></div>

            {/* 批量操作开关 */}
            <button
              onClick={() => {
                setIsSelectionMode(!isSelectionMode);
                if (isSelectionMode) setSelectedTaskIds([]);
              }}
              className={`p-2 rounded-xl transition-all border ${isSelectionMode
                ? 'bg-purple-100 text-purple-600 border-purple-200 ring-2 ring-purple-100'
                : 'bg-white text-gray-400 border-gray-200 hover:border-gray-300 hover:text-gray-600'
                }`}
              title="批量管理"
            >
              <CheckSquare size={18} />
            </button>

            {/* 刷新 */}
            <button
              onClick={loadTasks}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* 批量操作工具栏 */}
      {
        selectedTaskIds.length > 0 && (
          <div className="sticky top-4 z-20 bg-white rounded-xl shadow-lg border border-purple-100 p-3 mb-4 flex items-center justify-between animate-slide-in-top">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-gray-700 ml-2">已选择 {selectedTaskIds.length} 项</span>
              <button
                onClick={() => setSelectedTaskIds([])}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                取消选择
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleBatchStatus('in_progress')}
                className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 text-sm font-medium flex items-center"
              >
                <Zap size={16} className="mr-1" /> 设为进行中
              </button>
              <div className="h-4 w-px bg-gray-200 mx-1"></div>
              <button
                onClick={handleBatchDelete}
                className="px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 text-sm font-medium flex items-center"
              >
                <Trash2 size={16} className="mr-1" /> 删除
              </button>
            </div>
          </div>
        )
      }

      {/* 快捷创建输入框 */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <form onSubmit={handleQuickCreate} className="flex items-center gap-3 p-3">
          <div className="w-6 h-6 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center">
            <Plus size={14} className="text-gray-400" />
          </div>
          <input
            type="text"
            value={quickTaskTitle}
            onChange={(e) => setQuickTaskTitle(e.target.value)}
            placeholder="快捷添加任务，按 Enter 创建..."
            className="flex-1 outline-none text-sm text-gray-700 placeholder-gray-400"
          />
          {quickTaskTitle.trim() && (
            <button
              type="submit"
              className="px-3 py-1.5 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-all"
            >
              创建
            </button>
          )}
        </form>
      </div>

      {/* 任务列表 / 看板 */}
      {
        loading ? (
          <div className="flex-1 flex items-center justify-center min-h-[400px]">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent"></div>
          </div>
        ) : tasks.length > 0 ? (
          viewMode === 'board' ? (
            <TaskBoard
              tasks={tasks}
              onTaskUpdate={handleUpdateStatus}
              onTaskClick={(task) => navigate(`/tasks/${task.id}`)}
            />
          ) : viewMode === 'calendar' ? (
            <TaskCalendar
              tasks={tasks}
              onTaskClick={(task) => navigate(`/tasks/${task.id}`)}
            />
          ) : viewMode === 'gantt' ? (
            <TaskGantt
              key={ganttViewMode}
              tasks={tasks}
              viewMode={ganttViewMode}
              onTaskClick={(task) => navigate(`/tasks/${task.id}`)}
            />
          ) : (
            <div className="space-y-3">
              {tasks.map(task => (
                <div
                  key={task.id}
                  className="bg-white rounded-2xl border border-gray-100 p-4 hover:shadow-lg hover:shadow-purple-500/5 hover:border-purple-200 transition-all cursor-pointer group relative overflow-hidden"
                  onClick={() => navigate(`/tasks/${task.id}`)}
                >
                  {/* 左侧装饰条 (优先级颜色) */}
                  <div className={`absolute left-0 top-0 bottom-0 w-1 ${task.priority === 'high' ? 'bg-red-500' :
                    task.priority === 'medium' ? 'bg-orange-400' : 'bg-green-400'
                    }`} />

                  <div className="flex items-start gap-4 pl-2">
                    {/* 状态复选框 */}
                    <div className="mt-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                      {isSelectionMode || selectedTaskIds.length > 0 ? (
                        <div className="flex items-center justify-center w-6 h-6">
                          <input
                            type="checkbox"
                            checked={selectedTaskIds.includes(task.id)}
                            onChange={() => toggleSelection(task.id)}
                            className="w-5 h-5 rounded-md border-gray-300 text-purple-600 focus:ring-purple-500 cursor-pointer"
                          />
                        </div>
                      ) : (
                        <div
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${task.status === 'completed'
                            ? 'bg-green-500 border-green-500 text-white shadow-sm scale-110'
                            : 'border-gray-300'
                            }`}
                        >
                          {task.status === 'completed' && <CheckCircle size={14} strokeWidth={3} />}
                        </div>
                      )}
                    </div>

                    {/* 主体内容 */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className={`font-bold text-gray-800 line-clamp-2 ${task.status === 'completed' ? 'text-gray-400 line-through' : ''}`}>
                            {task.title}
                          </h3>
                          {task.is_collaborator && (
                            <span className="flex-shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-600 border border-purple-200">
                              协作
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity">
                          {task.status === 'pending' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUpdateStatus(task.id, 'in_progress');
                              }}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg tooltip-trigger"
                              title="开始执行"
                            >
                              <Play size={16} />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            title="删除"
                          >
                            <Trash2 size={16} />
                          </button>
                          <button
                            onClick={(e) => toggleExpand(e, task.id)}
                            className={`p-2 text-gray-400 hover:bg-gray-100 rounded-lg transition-transform ${expandedTasks.has(task.id) ? 'rotate-180' : ''}`}
                          >
                            <ChevronDown size={16} />
                          </button>
                        </div>
                      </div>

                      {/* 底部元数据行 */}
                      <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                        {/* 负责人 */}
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 flex items-center justify-center text-white text-[10px] font-bold">
                            {task.assignee_name?.[0] || 'U'}
                          </div>
                          <span>{task.assignee_name || '未分配'}</span>
                        </div>

                        {/* 截止日期 */}
                        {task.due_date && (
                          <div className={`flex items-center gap-1 ${isOverdue(task.due_date) && task.status !== 'completed' ? 'text-red-500 font-medium' : ''}`}>
                            <Calendar size={12} />
                            <span>{formatDate(task.due_date)}</span>
                            {isOverdue(task.due_date) && task.status !== 'completed' && '!'}
                          </div>
                        )}

                        {/* 进度条 (仅进行中显示) */}
                        {task.status === 'in_progress' && (
                          <div className="flex items-center gap-2 flex-1 max-w-[120px]">
                            <div className="h-1.5 flex-1 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-purple-500 rounded-full" style={{ width: `${task.progress || 0}%` }} />
                            </div>
                            <span className="text-[10px] font-medium text-purple-600">{task.progress || 0}%</span>
                          </div>
                        )}

                        {/* 项目关联 */}
                        {task.project_name && (
                          <div className="flex items-center gap-1 text-blue-600/80 bg-blue-50/50 px-1.5 py-0.5 rounded">
                            <FolderKanban size={10} />
                            {task.project_name}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 子任务展开区域 */}
                  {expandedTasks.has(task.id) && subtasks[task.id] && subtasks[task.id].length > 0 && (
                    <div className="mt-3 ml-12 border-t border-gray-50 pt-2 space-y-1">
                      {subtasks[task.id].map(sub => (
                        <div
                          key={sub.id}
                          className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 cursor-pointer text-sm group/sub"
                          onClick={(e) => { e.stopPropagation(); navigate(`/tasks/${sub.id}`); }}
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUpdateStatus(sub.id, sub.status === 'completed' ? 'pending' : 'completed');
                            }}
                            className={`w-4 h-4 rounded-full border border-gray-300 flex items-center justify-center ${sub.status === 'completed' ? 'bg-green-500 border-green-500' : 'hover:border-purple-500'}`}
                          >
                            {sub.status === 'completed' && <CheckCircle size={10} className="text-white" />}
                          </button>
                          <span className={`flex-1 ${sub.status === 'completed' ? 'text-gray-400 line-through' : 'text-gray-700'}`}>{sub.title}</span>
                          <span className="text-xs text-gray-400 opacity-0 group-hover/sub:opacity-100 transition-opacity">
                            {sub.due_date ? formatDate(sub.due_date) : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl border border-purple-100 p-12 text-center">
            <div className="w-24 h-24 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full mx-auto flex items-center justify-center mb-6 shadow-lg shadow-purple-200">
              <CheckSquare size={48} className="text-white" />
            </div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">暂无任务</h3>
            <p className="text-gray-500 mb-6">您可以手动创建任务，或使用AI快速生成</p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setShowAICreator(true)}
                className="inline-flex items-center px-5 py-2.5 bg-white border-2 border-purple-400 text-purple-600 rounded-xl hover:bg-purple-50 transition-all font-medium"
              >
                <Bot size={18} className="mr-2" />
                AI智能创建
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center px-5 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl hover:shadow-lg shadow-purple-200 transition-all font-medium"
              >
                <Plus size={18} className="mr-2" />
                手动创建
              </button>
            </div>
          </div>
        )
      }

      {/* 创建任务模态框 */}
      {
        showCreateModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-6xl overflow-hidden shadow-2xl h-[80vh] flex flex-col">
              <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-4 flex-shrink-0">
                <h2 className="text-xl font-bold text-white">新建任务</h2>
              </div>

              <form onSubmit={handleCreateTask} className="flex-1 overflow-hidden flex flex-col">
                <div className="flex-1 overflow-y-auto p-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
                    {/* 左侧：主要内容 (2/3) */}
                    <div className="lg:col-span-2 flex flex-col gap-5">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          任务标题 *
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            className="flex-1 px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                            placeholder="输入任务标题"
                          />
                          <button
                            type="button"
                            onClick={handleAiAnalyze}
                            disabled={aiAnalyzing || !formData.title.trim()}
                            className="flex items-center gap-2 px-3 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl hover:shadow-lg disabled:opacity-50 transition-all font-medium whitespace-nowrap"
                            title="AI智能拆解任务"
                          >
                            {aiAnalyzing ? (
                              <RefreshCw size={18} className="animate-spin" />
                            ) : (
                              <Bot size={18} />
                            )}
                            AI拆解
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 flex flex-col min-h-[300px]">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          任务描述
                        </label>
                        <div className="flex-1 border border-gray-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-purple-500 focus-within:border-purple-500 transition-all flex flex-col">
                          <RichTextEditor
                            content={formData.description}
                            onChange={(html) => setFormData({ ...formData, description: html })}
                            placeholder="输入任务描述（可选，支持富文本）..."
                            className="flex-1"
                          />
                        </div>
                      </div>

                      {/* 附件上传区域 */}
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          附件上传
                        </label>
                        <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 transition-all hover:border-purple-300 hover:bg-purple-50/30">
                          <input
                            type="file"
                            multiple
                            onChange={(e) => {
                              if (e.target.files) {
                                setNewAttachments(prev => [...prev, ...Array.from(e.target.files)]);
                              }
                            }}
                            className="hidden"
                            id="task-attachment-upload"
                          />
                          <label
                            htmlFor="task-attachment-upload"
                            className="flex flex-col items-center justify-center cursor-pointer py-2"
                          >
                            <div className="w-10 h-10 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center mb-2">
                              <FolderKanban size={20} />
                            </div>
                            <span className="text-sm text-gray-600 font-medium">点击或者拖拽文件到这里上传</span>
                            <span className="text-xs text-gray-400 mt-1">支持图片、文档、压缩包等各种类型</span>
                          </label>

                          {/* 已选文件列表 */}
                          {newAttachments.length > 0 && (
                            <div className="mt-4 space-y-2 border-t border-gray-100 pt-3">
                              {newAttachments.map((file, index) => (
                                <div key={index} className="flex items-center justify-between bg-white border border-gray-200 p-2 rounded-lg text-sm">
                                  <div className="flex items-center gap-2 overflow-hidden">
                                    <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center flex-shrink-0 text-gray-500 font-bold text-xs uppercase">
                                      {file.name.split('.').pop()}
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                      <span className="truncate font-medium text-gray-700">{file.name}</span>
                                      <span className="text-xs text-gray-400">{(file.size / 1024).toFixed(1)} KB</span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setNewAttachments(prev => prev.filter((_, i) => i !== index))}
                                    className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                  >
                                    <X size={16} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* AI拆解建议面板 */}
                      {showAiPanel && (
                        <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-4 border border-indigo-200">
                          {/* AI Panel Content (Simplified for brevity, logic preserved) */}
                          <div className="flex items-center gap-2 mb-3">
                            <Sparkles size={18} className="text-purple-600" />
                            <span className="font-semibold text-gray-800">AI 任务拆解建议</span>
                            {aiAnalyzing && (
                              <span className="text-xs text-purple-600 animate-pulse ml-2">分析中...</span>
                            )}
                          </div>

                          {aiSuggestions.length > 0 ? (
                            <div className="space-y-2">
                              {aiSuggestions.map((sub, idx) => (
                                <div key={idx} className="flex items-center gap-3 bg-white rounded-lg p-3 border border-gray-200">
                                  <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center text-sm font-bold text-purple-600">
                                    {idx + 1}
                                  </div>
                                  <div className="flex-1">
                                    <p className="font-medium text-gray-800">{sub.title}</p>
                                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                                      <span className="flex items-center">
                                        <Clock size={12} className="mr-1" />
                                        {sub.hours}小时
                                      </span>
                                      <span className={`px-2 py-0.5 rounded-full text-xs ${sub.priority === 'high' ? 'bg-red-100 text-red-600' :
                                        sub.priority === 'low' ? 'bg-gray-100 text-gray-600' :
                                          'bg-yellow-100 text-yellow-600'
                                        }`}>
                                        {sub.priority === 'high' ? '高' : sub.priority === 'low' ? '低' : '中'}优先级
                                      </span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setAiSuggestions(aiSuggestions.filter((_, i) => i !== idx))}
                                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                  >
                                    <XCircle size={16} />
                                  </button>
                                </div>
                              ))}

                              <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-200">
                                <span className="text-sm text-gray-600">
                                  <ListChecks size={14} className="inline mr-1" />
                                  将创建 1 个主任务 + {aiSuggestions.length} 个子任务
                                </span>
                                <button
                                  type="button"
                                  onClick={applyAiSuggestions}
                                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg text-sm font-medium hover:shadow-lg transition-all"
                                >
                                  <CheckCircle size={16} />
                                  应用并创建
                                </button>
                              </div>
                            </div>
                          ) : !aiAnalyzing ? (
                            <p className="text-sm text-gray-500 text-center py-4">
                              AI 将帮您拆解复杂任务，生成可执行的子任务列表
                            </p>
                          ) : null}
                        </div>
                      )}
                    </div>

                    {/* 右侧：属性设置 (1/3) */}
                    <div className="lg:col-span-1 flex flex-col gap-5 bg-gray-50 p-4 rounded-xl h-fit">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          优先级
                        </label>
                        <select
                          value={formData.priority}
                          onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                          className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all bg-white"
                        >
                          <option value="low">低</option>
                          <option value="medium">中</option>
                          <option value="high">高</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          截止日期
                        </label>
                        <input
                          type="date"
                          value={formData.due_date}
                          onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                          className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all bg-white"
                        />
                      </div>

                      {/* 分配给 */}
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          负责人
                        </label>
                        {(() => {
                          // Permission Logic
                          const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
                          // Only Chairman has true global access among executives
                          const isChairman = user?.position === '董事长';
                          const isGM = user?.position === '总经理';
                          const isVGM = user?.position === '副总经理';

                          const managedDeptIds = departments.filter(d => d.manager_id === user?.id).map(d => d.id);
                          const isManager = managedDeptIds.length > 0;

                          // [FIX] Only Admins and Chairman have true global access
                          // GM and VGM can assign to business departments only
                          const hasGlobalAccess = isAdmin || isChairman;
                          const hasBusinessAccess = isGM || isVGM; // Can access business (management) departments only
                          const canAssignOthers = hasGlobalAccess || hasBusinessAccess || isManager;

                          // Departments blacklist for GM/VGM (党务、纪检、监事等独立于行政体系)
                          const restrictedDeptIds = ['dept-company', 'dept-board', 'dept-supervisory', 'dept-party', 'dept-discipline', 'dept-union'];

                          // Filter departments based on role
                          const getVisibleDepartments = () => {
                            if (hasGlobalAccess) {
                              // Chairman/Admin sees all except container nodes
                              return departments.filter(d => !['dept-company', 'dept-management'].includes(d.id));
                            }
                            if (hasBusinessAccess) {
                              // GM/VGM sees only business departments (under dept-management)
                              return departments.filter(d => !restrictedDeptIds.includes(d.id) && d.id !== 'dept-management');
                            }
                            // Manager sees only their managed departments
                            return departments.filter(d => managedDeptIds.includes(d.id));
                          };

                          const visibleDepartments = getVisibleDepartments();

                          if (!canAssignOthers) {
                            return (
                              <div className="w-full px-4 py-3 border-2 border-gray-200 bg-gray-100 rounded-xl text-gray-600 flex items-center gap-2 cursor-not-allowed">
                                <User size={16} />
                                <span>{user?.real_name || user?.username} (我)</span>
                                <span className="ml-auto text-xs text-gray-400">仅限自己</span>
                              </div>
                            );
                          }

                          return (
                            <div className="space-y-2">
                              {/* Department Filter */}
                              <select
                                value={assigneeDeptId}
                                onChange={(e) => setAssigneeDeptId(e.target.value)}
                                className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all text-sm bg-white"
                              >
                                {hasGlobalAccess ? (
                                  <option value="">所有部门</option>
                                ) : hasBusinessAccess ? (
                                  <option value="">业务部门</option>
                                ) : (
                                  <option value="">我管理的部门</option>
                                )}
                                {visibleDepartments.map(dept => (
                                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                                ))}
                              </select>

                              {/* User Selector */}
                              <select
                                value={formData.assignee_id}
                                onChange={(e) => {
                                  const newAssigneeId = e.target.value;
                                  setFormData(prev => ({
                                    ...prev,
                                    assignee_id: newAssigneeId,
                                    collaborator_ids: prev.collaborator_ids.filter(id => id !== newAssigneeId)
                                  }));
                                }}
                                className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all text-sm bg-white"
                              >
                                {/* Logic to show relevant users */}
                                {users
                                  .filter(u => {
                                    // [FIX] GM/VGM can only see users from business departments
                                    if (hasBusinessAccess && !assigneeDeptId) {
                                      // Exclude users from restricted departments (党务、纪检、监事等)
                                      if (restrictedDeptIds.includes(u.department_id)) return false;
                                      // GM Special Logic: Only show Department Heads (Ministers)
                                      if (isGM && !u.position?.includes('部长')) return false;
                                      return true;
                                    }

                                    // Global Access (Admin/Chairman) can see everyone if no dept selected
                                    if (hasGlobalAccess && !assigneeDeptId) return true;

                                    // Filter by Department:
                                    if (assigneeDeptId && u.department_id !== assigneeDeptId) return false;

                                    // Manager falling back to own managed depts if no specific filter
                                    if (!assigneeDeptId && !hasGlobalAccess && !hasBusinessAccess && !managedDeptIds.includes(u.department_id)) return false;

                                    // GM Special Logic: Only show Department Heads when dept is selected
                                    if (isGM && !u.position?.includes('部长')) return false;

                                    return true;
                                  })
                                  .sort((a, b) => {
                                    // "部长" position priority sorting for GM/Admins
                                    const isAMinister = a.position?.includes('部长');
                                    const isBMinister = b.position?.includes('部长');
                                    // console.log(`Sorting: ${a.real_name} (${a.position}) vs ${b.real_name} (${b.position}) -> ${isAMinister} vs ${isBMinister}`);
                                    if (isAMinister && !isBMinister) return -1;
                                    if (!isAMinister && isBMinister) return 1;
                                    return 0;
                                  })
                                  .map(u => (
                                    <option key={u.id} value={u.id}>
                                      {u.real_name || u.username}
                                      {u.id === user?.id ? ' (我)' : ''}
                                    </option>
                                  ))}
                              </select>
                            </div>
                          );
                        })()}
                      </div>

                      {/* 协作者 */}
                      <div className="flex-1 flex flex-col min-h-0">
                        <div className="flex justify-between items-center mb-2">
                          <label className="text-sm font-semibold text-gray-700">
                            协作者 <span className="text-gray-400 font-normal">({formData.collaborator_ids.length})</span>
                          </label>
                          <div className="flex gap-1">
                            {/* Small Dept Filter for Collaborators */}
                            <select
                              value={collaboratorDeptId}
                              onChange={(e) => setCollaboratorDeptId(e.target.value)}
                              className="px-1 py-1 text-xs border rounded focus:ring-1 focus:ring-purple-500 max-w-[80px]"
                            >
                              <option value="">全部</option>
                              {departments.map(dept => (
                                <option key={dept.id} value={dept.id}>{dept.name}</option>
                              ))}
                            </select>
                            {collaboratorDeptId && (
                              <button
                                type="button"
                                onClick={() => {
                                  const deptUsers = users.filter(u => u.department_id === collaboratorDeptId && u.id !== user?.id && u.id !== formData.assignee_id);
                                  const deptUserIds = deptUsers.map(u => u.id);
                                  const allSelected = deptUserIds.every(id => formData.collaborator_ids.includes(id));
                                  if (allSelected) {
                                    setFormData({
                                      ...formData,
                                      collaborator_ids: formData.collaborator_ids.filter(id => !deptUserIds.includes(id))
                                    });
                                  } else {
                                    const newIds = [...formData.collaborator_ids];
                                    deptUserIds.forEach(id => {
                                      if (!newIds.includes(id)) newIds.push(id);
                                    });
                                    setFormData({ ...formData, collaborator_ids: newIds });
                                  }
                                }}
                                className="text-xs text-purple-600 bg-purple-50 px-1 py-1 rounded"
                              >
                                全/取
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="border border-gray-200 rounded-xl p-2 bg-white flex-1 overflow-y-auto custom-scrollbar max-h-[150px]">
                          {users.filter(u =>
                            u.id !== user?.id &&
                            u.id !== formData.assignee_id &&
                            (!collaboratorDeptId || u.department_id === collaboratorDeptId)
                          ).length === 0 ? (
                            <p className="text-xs text-gray-400 text-center py-2">无可选协作者</p>
                          ) : (
                            <div className="space-y-1">
                              {users.filter(u =>
                                u.id !== user?.id &&
                                u.id !== formData.assignee_id &&
                                (!collaboratorDeptId || u.department_id === collaboratorDeptId)
                              ).map(u => (
                                <label key={u.id} className={`flex items-center gap-2 p-1.5 rounded-lg border transition-all cursor-pointer ${formData.collaborator_ids.includes(u.id)
                                  ? 'bg-purple-50 border-purple-200 shadow-sm'
                                  : 'bg-white border-transparent hover:bg-gray-50'
                                  }`}>
                                  <input
                                    type="checkbox"
                                    checked={formData.collaborator_ids.includes(u.id)}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setFormData({ ...formData, collaborator_ids: [...formData.collaborator_ids, u.id] });
                                      } else {
                                        setFormData({ ...formData, collaborator_ids: formData.collaborator_ids.filter(id => id !== u.id) });
                                      }
                                    }}
                                    className="w-3.5 h-3.5 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-xs font-medium text-gray-900 truncate">{u.real_name || u.username}</div>
                                    <div className="text-[10px] text-gray-500 truncate">{u.department_name}</div>
                                  </div>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-3 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false);
                      setShowAiPanel(false);
                      setAiSuggestions([]);
                    }}
                    className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl hover:shadow-lg hover:shadow-purple-200 transition-all font-medium"
                  >
                    创建任务
                  </button>
                </div>
              </form>
            </div>
          </div >
        )
      }

      {/* AI智能创建任务模态框 */}
      {
        showAICreator && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="w-full max-w-lg">
              <AITaskCreator
                onTaskCreated={loadTasks}
                onClose={() => setShowAICreator(false)}
              />
            </div>
          </div>
        )
      }

      {/* 任务详情抽屉 - 已移除，改为独立页面 */}
    </div >
  );
}
