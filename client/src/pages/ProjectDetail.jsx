import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { projectsAPI, organizationAPI, uploadAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import {
  Calendar, CheckSquare, Clock, Users, Building2, MoreHorizontal,
  ChevronDown, Search, Filter, Plus, FileText, MessageSquare,
  AlertTriangle, DollarSign, Activity, GitPullRequest, Award,
  Bot, Loader, Target, FolderKanban, Send, X, Paperclip,
  Flag, LayoutDashboard, PieChart, Zap, ArrowLeft, Sparkles, RefreshCw, Lightbulb, AlertCircle, CheckCircle, Upload, Trash2, GripVertical
} from 'lucide-react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors
} from '@dnd-kit/core';
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy, useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  PieChart as RePieChart, Pie, Cell, ResponsiveContainer, Tooltip as ReTooltip
} from 'recharts';
import toast from 'react-hot-toast';

// 状态配置
const STATUS_CONFIG = {
  planning: { label: '规划中', color: 'bg-emerald-100 text-emerald-700' },
  in_progress: { label: '进行中', color: 'bg-blue-100 text-blue-700' },
  on_hold: { label: '已暂停', color: 'bg-orange-100 text-orange-700' },
  completed: { label: '已完成', color: 'bg-gray-100 text-gray-700' },
  cancelled: { label: '已取消', color: 'bg-red-100 text-red-700' }
};

const TASK_STATUS = {
  pending: { label: '待处理', color: 'bg-gray-100 text-gray-700' },
  in_progress: { label: '进行中', color: 'bg-blue-100 text-blue-700' },
  review: { label: '待审核', color: 'bg-yellow-100 text-yellow-700' },
  completed: { label: '已完成', color: 'bg-green-100 text-green-700' },
  cancelled: { label: '已取消', color: 'bg-red-100 text-red-700' }
};

const PRIORITY_CONFIG = {
  low: { label: '低', color: 'bg-gray-100 text-gray-600' },
  medium: { label: '中', color: 'bg-blue-100 text-blue-600' },
  high: { label: '高', color: 'bg-orange-100 text-orange-600' },
  urgent: { label: '紧急', color: 'bg-red-100 text-red-600' }
};

const RISK_LEVEL = {
  low: { label: '低', color: 'text-green-600 bg-green-50' },
  medium: { label: '中', color: 'text-yellow-600 bg-yellow-50' },
  high: { label: '高', color: 'text-red-600 bg-red-50' }
};

const CHANGE_STATUS = {
  pending: { label: '待审批', color: 'bg-yellow-100 text-yellow-700' },
  approved: { label: '已通过', color: 'bg-green-100 text-green-700' },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-700' }
};

const CHANGE_TYPES = {
  scope: '范围变更',
  schedule: '进度变更',
  budget: '预算变更',
  resource: '资源变更',
  requirement: '需求变更',
  other: '其他变更'
};

// 可排序成员卡片组件
function SortableMemberCard({ member: m, memberTasks, activeTasks, canReorder, onViewTasks, onRemove, canRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: m.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : 'auto'
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group bg-white rounded-3xl p-5 border border-gray-100 shadow-sm hover:shadow-xl hover:border-blue-100 transition-all duration-300 flex flex-col items-center text-center relative overflow-hidden"
    >
      {/* 拖拽把手 */}
      {canReorder && (
        <div
          {...attributes}
          {...listeners}
          className="absolute top-2 left-2 p-1.5 text-gray-300 hover:text-gray-500 hover:bg-gray-100 rounded-lg cursor-grab active:cursor-grabbing transition-all opacity-0 group-hover:opacity-100"
          title="拖拽排序"
        >
          <GripVertical size={16} />
        </div>
      )}

      {/* 装饰性背景 */}
      <div className="absolute top-0 right-0 p-8 bg-blue-50 rounded-full -translate-y-1/2 translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all duration-500 scale-50 group-hover:scale-100" />

      <div className="relative">
        <div className="w-16 h-16 rounded-[2rem] bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white text-2xl font-black shadow-lg shadow-blue-200 group-hover:rotate-6 transition-transform">
          {m.real_name?.[0] || 'U'}
        </div>
        {m.role === 'manager' && (
          <div className="absolute -top-1 -right-1 bg-yellow-400 text-white p-1 rounded-lg shadow-md border-2 border-white" title="项目负责人">
            <Award size={12} className="fill-current" />
          </div>
        )}
      </div>

      <div className="mt-4 w-full">
        <p className="font-black text-gray-900 leading-tight truncate">{m.real_name}</p>
        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1 truncate">
          {m.position || (m.role === 'manager' ? '项目经理' : '项目成员')}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 w-full mt-6 pt-5 border-t border-gray-50 text-center">
        <div>
          <p className="text-sm font-black text-blue-600">{memberTasks.length}</p>
          <p className="text-[9px] font-bold text-gray-400 uppercase">总任务</p>
        </div>
        <div className="border-l border-gray-100">
          <p className="text-sm font-black text-orange-600">{activeTasks.length}</p>
          <p className="text-[9px] font-bold text-gray-400 uppercase">待执行</p>
        </div>
      </div>

      <div className="w-full mt-5 flex gap-2">
        <button
          onClick={onViewTasks}
          className="flex-1 py-2 bg-gray-50 text-[10px] font-black text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all uppercase tracking-widest"
        >
          查看任务
        </button>
        {canRemove && (
          <button
            onClick={onRemove}
            className="px-3 py-2 bg-gray-50 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
            title="移除成员"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { confirm } = useConfirm();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  // 数据
  const [tasks, setTasks] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [members, setMembers] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [risks, setRisks] = useState([]);
  const [costs, setCosts] = useState({ costs: [], stats: {} });
  const [financials, setFinancials] = useState(null); // Phase 6: Real-time Financials
  const [activities, setActivities] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [changes, setChanges] = useState([]);
  const [comments, setComments] = useState([]);
  const [performance, setPerformance] = useState(null);

  // AI分析状态
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);

  // 模态框
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showMilestoneModal, setShowMilestoneModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showRiskModal, setShowRiskModal] = useState(false);
  const [showCostModal, setShowCostModal] = useState(false);
  const [showChangeModal, setShowChangeModal] = useState(false);
  const [showAcceptanceModal, setShowAcceptanceModal] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showAiExpanded, setShowAiExpanded] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false); // 状态切换菜单
  const [showAddTaskModal, setShowAddTaskModal] = useState(false); // For quick action
  const [showAddMilestoneModal, setShowAddMilestoneModal] = useState(false); // For quick action

  // 筛选与交互状态
  const [taskFilterStatus, setTaskFilterStatus] = useState('all');
  const [taskFilterPriority, setTaskFilterPriority] = useState('all');
  const [taskFilterAssignee, setTaskFilterAssignee] = useState('all');
  const [memberFilterSearch, setMemberFilterSearch] = useState('');
  const [expandedTaskId, setExpandedTaskId] = useState(null);

  const filteredTasks = tasks.filter(task => {
    if (taskFilterStatus !== 'all' && task.status !== taskFilterStatus) return false;
    if (taskFilterPriority !== 'all' && task.priority !== taskFilterPriority) return false;
    if (taskFilterAssignee !== 'all' && task.assignee_id !== taskFilterAssignee) return false;
    return true;
  });

  const filteredMembers = members.filter(member => {
    const searchTerm = memberFilterSearch.toLowerCase();
    return member.real_name.toLowerCase().includes(searchTerm) ||
      (member.position && member.position.toLowerCase().includes(searchTerm)) ||
      (member.role === 'manager' && '项目经理'.includes(searchTerm)) ||
      (member.role === 'member' && '项目成员'.includes(searchTerm));
  });

  // 任务进度图表数据
  const taskChartData = [
    { name: '已完成', value: project?.taskStats?.completed || 0, color: '#10B981' }, // green-500
    { name: '进行中', value: project?.taskStats?.in_progress || 0, color: '#3B82F6' }, // blue-500
    { name: '待处理', value: project?.taskStats?.pending || 0, color: '#9CA3AF' } // gray-400
  ].filter(item => item.value > 0);

  // 表单
  const [taskForm, setTaskForm] = useState({ name: '', description: '', priority: 'medium', assignee_id: '', start_date: '', end_date: '', milestone_id: '' });
  const [milestoneForm, setMilestoneForm] = useState({ name: '', description: '', due_date: '', deliverables: '' });
  const [memberForm, setMemberForm] = useState({ user_id: '', role: 'member' });
  const [riskForm, setRiskForm] = useState({ name: '', description: '', category: 'other', probability: 'medium', impact: 'medium', mitigation_plan: '' });
  const [costForm, setCostForm] = useState({ category: '', name: '', planned_amount: '', actual_amount: '', cost_date: '' });
  const [changeForm, setChangeForm] = useState({ type: 'other', title: '', description: '', reason: '', impact: '' });
  const [commentText, setCommentText] = useState('');
  const [acceptanceForm, setAcceptanceForm] = useState({ status: 'completed', acceptance_date: '', acceptance_comment: '' });

  useEffect(() => {
    loadProject();
  }, [id]);

  useEffect(() => {
    if (project) {
      loadTabData();
    }
  }, [activeTab, project]);

  const loadProject = async () => {
    try {
      setLoading(true);
      const res = await projectsAPI.getOne(id);
      setProject(res.data);
      setMembers(res.data.members || []);
      setMilestones(res.data.milestones || []);
    } catch (error) {
      console.error('Load project error:', error);
      toast.error('加载项目失败');
    } finally {
      setLoading(false);
    }
  };

  const loadTabData = async () => {
    try {
      switch (activeTab) {
        case 'tasks':
          const taskRes = await projectsAPI.getTasks(id);
          setTasks(taskRes.data || []);
          break;
        case 'documents':
          const docRes = await projectsAPI.getDocuments(id);
          setDocuments(docRes.data || []);
          break;
        case 'risks':
          const riskRes = await projectsAPI.getRisks(id);
          setRisks(riskRes.data || []);
          break;
        case 'costs':
          const costRes = await projectsAPI.getCosts(id);
          setCosts(costRes.data || { costs: [], stats: {} });
          // Phase 6: Load Real-time Financials
          try {
            // We use a direct fetch here or add it to projectsAPI. 
            // Letting's assume we add it to projectsAPI later or use direct fetch for now.
            // Actually, better to stick to the pattern. I'll use a direct fetch wrapper or mock it if API not updated yet.
            // But wait, I can just use the endpoint I created: /api/projects/:id/financials
            const finRes = await fetch(`/api/projects/${id}/financials`, {
              headers: { 'Authorization': `Bearer ${localStorage.getItem('obd_token')}` }
            });
            if (finRes.ok) {
              const finData = await finRes.json();
              setFinancials(finData);
            }
          } catch (e) { console.error('Load financials error', e); }
          break;
        case 'activities':
          const actRes = await projectsAPI.getActivities(id, 50);
          setActivities(actRes.data || []);
          break;
        case 'changes':
          const changeRes = await projectsAPI.getChanges(id);
          setChanges(changeRes.data || []);
          break;
        case 'comments':
          const commentRes = await projectsAPI.getComments(id);
          setComments(commentRes.data || []);
          break;
        case 'performance':
          const perfRes = await projectsAPI.getPerformance(id);
          setPerformance(perfRes.data || null);
          break;
      }
    } catch (error) {
      console.error('Load tab data error:', error);
    }
  };

  const loadEmployees = async () => {
    try {
      const res = await organizationAPI.getEmployees({ limit: 100 });
      setEmployees(res.data?.employees || []);
    } catch (error) {
      console.error('Load employees error:', error);
    }
  };

  // AI智能分析项目
  const handleAiAnalysis = async () => {
    if (!project) return;

    try {
      setAiAnalyzing(true);

      // 构建项目数据摘要
      const projectData = {
        name: project.name,
        status: project.status,
        progress: project.progress || 0,
        budget: project.budget,
        actualCost: project.actual_cost,
        startDate: project.start_date,
        endDate: project.end_date,
        tasks: {
          total: project.taskStats?.total || 0,
          completed: project.taskStats?.completed || 0,
          inProgress: project.taskStats?.in_progress || 0,
          pending: project.taskStats?.pending || 0
        },
        members: members.length,
        milestones: milestones.length
      };

      const prompt = `分析以下项目数据，给出风险评估和建议：

项目：${projectData.name}
状态：${projectData.status}
进度：${projectData.progress}%
预算/已用：￥${projectData.budget?.toLocaleString() || 0} / ￥${projectData.actualCost?.toLocaleString() || 0}
任务：总${projectData.tasks.total}个，已完成${projectData.tasks.completed}个，进行中${projectData.tasks.inProgress}个，待处理${projectData.tasks.pending}个
成员：${projectData.members}人
里程碑：${projectData.milestones}个
开始日期：${projectData.startDate?.split('T')[0] || '未设置'}
截止日期：${projectData.endDate?.split('T')[0] || '未设置'}

请返回JSON格式（只返回JSON，不要其他内容）：
{
  "riskLevel": "low/medium/high",
  "summary": "一句话总结项目状态",
  "risks": ["风险1", "风险2"],
  "suggestions": ["建议1", "建议2", "建议3"],
  "progressPrediction": "预计完成时间预测"
}`;

      const response = await fetch('/api/ai/quick-analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('obd_token')}`
        },
        body: JSON.stringify({
          type: 'project',
          data: { projectId: id },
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

      // 解析JSON
      const jsonMatch = fullContent.match(/\{[\s\S]*\}/s);
      if (jsonMatch) {
        const analysis = JSON.parse(jsonMatch[0]);
        setAiAnalysis(analysis);
      } else {
        toast.error('AI返回格式异常');
      }
    } catch (error) {
      console.error('AI analysis error:', error);
      toast.error('AI分析失败');
    } finally {
      setAiAnalyzing(false);
    }
  };

  // 任务操作
  const handleOpenTaskModal = async () => {
    await loadEmployees();
    setTaskForm({ name: '', description: '', priority: 'medium', assignee_id: '', start_date: '', end_date: '', milestone_id: '' });
    setShowTaskModal(true);
  };

  const handleCreateTask = async () => {
    if (!taskForm.name) {
      toast.error('请输入任务名称');
      return;
    }
    try {
      await projectsAPI.createTask(id, taskForm);
      toast.success('任务已创建');
      setShowTaskModal(false);
      setShowAddTaskModal(false); // Close quick action modal
      const res = await projectsAPI.getTasks(id);
      setTasks(res.data || []);
      loadProject();
    } catch (error) {
      toast.error(error.response?.data?.error || '创建失败');
    }
  };

  const handleUpdateTaskStatus = async (taskId, status) => {
    try {
      await projectsAPI.updateTask(taskId, { status });
      const res = await projectsAPI.getTasks(id);
      setTasks(res.data || []);
      loadProject();
      toast.success('状态已更新');
    } catch (error) {
      toast.error('更新失败');
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!await confirm({
      title: '删除任务',
      message: '确定要删除此任务吗？',
      type: 'danger',
      confirmText: '删除'
    })) return;
    try {
      await projectsAPI.deleteTask(taskId);
      const res = await projectsAPI.getTasks(id);
      setTasks(res.data || []);
      loadProject();
      toast.success('任务已删除');
    } catch (error) {
      toast.error('删除失败');
    }
  };

  // 里程碑操作
  const handleCreateMilestone = async () => {
    if (!milestoneForm.name) {
      toast.error('请输入里程碑名称');
      return;
    }
    try {
      await projectsAPI.createMilestone(id, milestoneForm);
      toast.success('里程碑已创建');
      setShowMilestoneModal(false);
      setShowAddMilestoneModal(false); // Close quick action modal
      const res = await projectsAPI.getMilestones(id);
      setMilestones(res.data || []);
    } catch (error) {
      toast.error(error.response?.data?.error || '创建失败');
    }
  };

  // 成员操作
  const handleOpenMemberModal = async () => {
    await loadEmployees();
    setMemberForm({ user_id: '', role: 'member' });
    setShowMemberModal(true);
  };

  const handleAddMember = async () => {
    if (!memberForm.user_id) {
      toast.error('请选择成员');
      return;
    }
    try {
      await projectsAPI.addMember(id, memberForm);
      toast.success('成员已添加');
      setShowMemberModal(false);
      loadProject();
    } catch (error) {
      toast.error(error.response?.data?.error || '添加失败');
    }
  };

  const handleRemoveMember = async (memberId) => {
    if (!await confirm({
      title: '移除成员',
      message: '确定移除此成员吗？',
      type: 'warning',
      confirmText: '移除'
    })) return;
    try {
      await projectsAPI.removeMember(id, memberId);
      toast.success('成员已移除');
      loadProject();
    } catch (error) {
      toast.error(error.response?.data?.error || '移除失败');
    }
  };

  // 风险操作
  const handleCreateRisk = async () => {
    if (!riskForm.name) {
      toast.error('请输入风险名称');
      return;
    }
    try {
      await projectsAPI.createRisk(id, riskForm);
      toast.success('风险已添加');
      setShowRiskModal(false);
      const res = await projectsAPI.getRisks(id);
      setRisks(res.data || []);
    } catch (error) {
      toast.error(error.response?.data?.error || '添加失败');
    }
  };

  // 成本操作
  const handleAddCost = async () => {
    if (!costForm.category || !costForm.name) {
      toast.error('请填写成本类别和名称');
      return;
    }
    try {
      await projectsAPI.addCost(id, costForm);
      toast.success('成本已添加');
      setShowCostModal(false);
      const res = await projectsAPI.getCosts(id);
      setCosts(res.data || { costs: [], stats: {} });
    } catch (error) {
      toast.error(error.response?.data?.error || '添加失败');
    }
  };

  // 文档上传
  const handleDocumentUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const uploadRes = await uploadAPI.uploadFile(file);
      await projectsAPI.uploadDocument(id, {
        name: file.name,
        file_url: uploadRes.data.url,
        file_size: file.size,
        file_type: file.type
      });
      toast.success('文档已上传');
      const res = await projectsAPI.getDocuments(id);
      setDocuments(res.data || []);
    } catch (error) {
      toast.error('上传失败');
    }
  };

  // 变更操作
  const handleCreateChange = async () => {
    if (!changeForm.title || !changeForm.type) {
      toast.error('请填写变更标题和类型');
      return;
    }
    try {
      await projectsAPI.createChange(id, changeForm);
      toast.success('变更申请已提交');
      setShowChangeModal(false);
      const res = await projectsAPI.getChanges(id);
      setChanges(res.data || []);
    } catch (error) {
      toast.error(error.response?.data?.error || '提交失败');
    }
  };

  const handleApproveChange = async (changeId, status) => {
    try {
      await projectsAPI.approveChange(changeId, { status });
      toast.success(status === 'approved' ? '变更已通过' : '变更已拒绝');
      const res = await projectsAPI.getChanges(id);
      setChanges(res.data || []);
    } catch (error) {
      toast.error('操作失败');
    }
  };

  // 评论操作
  const handleAddComment = async () => {
    if (!commentText.trim()) {
      toast.error('请输入评论内容');
      return;
    }
    try {
      await projectsAPI.addComment(id, { content: commentText });
      toast.success('评论已发布');
      setCommentText('');
      const res = await projectsAPI.getComments(id);
      setComments(res.data || []);
    } catch (error) {
      toast.error('发布失败');
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!await confirm({
      title: '删除评论',
      message: '确定删除此评论吗？',
      type: 'warning',
      confirmText: '删除'
    })) return;
    try {
      await projectsAPI.deleteComment(commentId);
      toast.success('评论已删除');
      const res = await projectsAPI.getComments(id);
      setComments(res.data || []);
    } catch (error) {
      toast.error('删除失败');
    }
  };

  // 验收操作
  const handleAcceptance = async () => {
    try {
      await projectsAPI.acceptance(id, acceptanceForm);
      toast.success('项目验收已完成');
      setShowAcceptanceModal(false);
      loadProject();
    } catch (error) {
      toast.error(error.response?.data?.error || '验收失败');
    }
  };

  // 成员拖拽排序
  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleMemberDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = members.findIndex(m => m.id === active.id);
    const newIndex = members.findIndex(m => m.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reorderedMembers = arrayMove(members, oldIndex, newIndex);
    setMembers(reorderedMembers);

    try {
      await projectsAPI.updateMemberOrder(id, reorderedMembers.map(m => m.id));
      toast.success('成员顺序已更新');
    } catch (error) {
      // Revert on error
      setMembers(members);
      toast.error('排序保存失败');
    }
  };

  // 判断是否可以拖拽（仅项目经理和管理员）
  const canReorderMembers = project?.manager_id === user?.id || user?.role === 'admin' || user?.role === 'superadmin';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">项目不存在</p>
        <button onClick={() => navigate('/projects')} className="mt-4 text-blue-600 hover:underline">
          返回项目列表
        </button>
      </div>
    );
  }

  const status = STATUS_CONFIG[project.status] || STATUS_CONFIG.planning;
  const canManage = user?.role === 'admin' || project?.manager_id === user?.id;

  return (
    <div className="space-y-4">
      {/* 头部 - 紧凑科技风设计 */}
      <div className="relative rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600">
        {/* 科技感背景装饰 - 单独裁剪 */}
        <div className="absolute inset-0 overflow-hidden rounded-2xl opacity-20 pointer-events-none">
          <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-cyan-400/20 rounded-full blur-2xl translate-y-1/2 -translate-x-1/4" />
          <div className="absolute inset-0" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.05\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")' }} />
        </div>

        <div className="relative px-5 py-4 z-10">
          {/* 顶部行: 返回 + 项目编号 + 状态 + 操作按钮 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('/projects')}
                className="p-1.5 hover:bg-white/20 rounded-lg transition-all group"
              >
                <ArrowLeft size={18} className="text-white/80 group-hover:text-white" />
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/60 font-mono bg-white/10 px-2 py-0.5 rounded">{project.code}</span>
                {/* 状态切换下拉菜单 */}
                <div className="relative">
                  {canManage ? (
                    <>
                      <button
                        onClick={() => setShowStatusMenu(!showStatusMenu)}
                        className={`px-3 py-1 rounded-full text-xs font-medium ${status.color} flex items-center gap-1 hover:opacity-90 transition-opacity cursor-pointer`}
                      >
                        {status.label}
                        <ChevronDown size={12} className={`transition-transform ${showStatusMenu ? 'rotate-180' : ''}`} />
                      </button>
                      {showStatusMenu && (
                        <div className="absolute top-full left-0 mt-1 bg-white rounded-xl shadow-xl border border-gray-100 py-1 min-w-[140px] z-50">
                          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                            <button
                              key={key}
                              onClick={async () => {
                                if (key !== project.status) {
                                  try {
                                    await projectsAPI.update(id, { status: key });
                                    toast.success(`状态已更新为: ${cfg.label}`);
                                    loadProject();
                                  } catch (error) {
                                    toast.error(error.response?.data?.error || '更新失败');
                                  }
                                }
                                setShowStatusMenu(false);
                              }}
                              className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 ${key === project.status ? 'bg-blue-50 text-blue-600' : 'text-gray-700'
                                }`}
                            >
                              <span className={`w-2 h-2 rounded-full ${cfg.color.split(' ')[0]}`} />
                              {cfg.label}
                              {key === project.status && <span className="ml-auto text-xs text-blue-500">✓</span>}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${status.color}`}>
                      {status.label}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 主内容行: 标题 + 关键指标 */}
          <div className="mt-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {/* 左侧: 项目名称和描述 */}
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-bold text-white truncate">{project.name}</h1>
              <p className="text-sm text-white/60 mt-0.5 truncate max-w-xl">{project.description || '暂无项目描述'}</p>
            </div>

            {/* 右侧: 关键指标卡片 */}
            <div className="flex items-center gap-4 flex-shrink-0">
              {/* 进度圆环 */}
              <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-xl px-3 py-2">
                <div className="relative w-10 h-10">
                  <svg className="w-10 h-10 -rotate-90">
                    <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="4" />
                    <circle
                      cx="20" cy="20" r="16" fill="none" stroke="white" strokeWidth="4"
                      strokeDasharray={`${(project.progress || 0) * 1.005} 100`}
                      strokeLinecap="round"
                      className="transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
                    {project.progress || 0}%
                  </span>
                </div>
                <div className="text-xs text-white/80">
                  <div className="font-medium">进度</div>
                </div>
              </div>

              {/* 快速信息 */}
              <div className="hidden sm:flex items-center gap-4 text-xs text-white/80">
                <div className="flex items-center gap-1.5">
                  <Users size={14} className="text-white/50" />
                  <span>{project.manager_name || '-'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Users size={14} className="text-white/50" />
                  <span>{members.length}人</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-white/50" />
                  <span>{project.end_date?.split('T')[0] || '未设置'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* [NEW] 智能分析条 (Intelligence Strip) */}
      {(project.risk || project.finance) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 风险评估卡片 */}
          <div className={`rounded-2xl p-4 border flex items-center gap-4 shadow-sm ${project.risk?.level === 'high' ? 'bg-red-50 border-red-100' :
              project.risk?.level === 'medium' ? 'bg-orange-50 border-orange-100' : 'bg-green-50 border-green-100'
            }`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${project.risk?.level === 'high' ? 'bg-red-100 text-red-600' :
                project.risk?.level === 'medium' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'
              }`}>
              <AlertTriangle size={24} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase opacity-60">风险评估 (Risk)</p>
              <h3 className="text-lg font-black flex items-center gap-2">
                {project.risk?.score?.toFixed(2) || '0.00'}
                <span className="text-xs px-2 py-0.5 rounded-full bg-white/50 border border-black/5 uppercase">
                  {project.risk?.level || 'Low'}
                </span>
              </h3>
              {project.risk?.warnings?.length > 0 && (
                <div className="text-xs mt-1 text-red-600/80 truncate max-w-[200px]" title={project.risk.warnings.join(', ')}>
                  ⚠️ {project.risk.warnings[0]}
                </div>
              )}
            </div>
          </div>

          {/* 财务健康卡片 */}
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <DollarSign size={24} />
            </div>
            <div className="flex-1">
              <div className="flex justify-between items-center">
                <p className="text-xs font-bold text-gray-400 uppercase">成本控制 (Cost)</p>
                <p className="text-xs font-bold text-gray-800">{project.finance?.usageRate || 0}%</p>
              </div>
              <h3 className="text-lg font-black text-gray-800">￥{project.finance?.totalExpenses?.toLocaleString() || 0}</h3>
              <div className="w-full bg-gray-100 h-1.5 rounded-full mt-2 overflow-hidden">
                <div
                  className="bg-blue-500 h-full rounded-full transition-all"
                  style={{ width: `${Math.min(parseFloat(project.finance?.usageRate || 0), 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* 智能建议卡片 */}
          <div
            onClick={handleAiAnalysis}
            className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl p-4 border border-indigo-100 shadow-sm flex items-center gap-4 cursor-pointer hover:shadow-md transition-all group"
          >
            <div className="w-12 h-12 rounded-xl bg-white text-indigo-600 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
              <Sparkles size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-indigo-400 uppercase">AI 驾驶员</p>
              <h3 className="text-sm font-bold text-gray-800 mt-1">
                点击生成项目诊断报告
              </h3>
              <p className="text-xs text-indigo-400 mt-1 flex items-center gap-1 group-hover:gap-2 transition-all">
                立即分析 <ArrowLeft size={10} className="rotate-180" />
              </p>
            </div>
          </div>
        </div>
      )}
      {/* Tab导航 - 优化版 (主Tab + 更多下拉) */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex border-b items-center">
          {/* 主Tab */}
          {[
            { key: 'overview', label: '概览', icon: FolderKanban },
            { key: 'tasks', label: '任务', icon: Target },
            { key: 'members', label: '成员', icon: Users },
            { key: 'documents', label: '文档', icon: FileText },
            { key: 'comments', label: '讨论', icon: MessageSquare }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-5 py-4 text-sm font-medium whitespace-nowrap transition-colors ${activeTab === tab.key
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}

          {/* 更多下拉菜单 */}
          <div className="relative ml-auto">
            <button
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className={`flex items-center gap-1.5 px-4 py-4 text-sm font-medium transition-colors ${['milestones', 'risks', 'costs', 'changes', 'performance', 'activities'].includes(activeTab)
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
            >
              <MoreHorizontal size={18} />
              更多
              <ChevronDown size={14} className={`transition-transform ${showMoreMenu ? 'rotate-180' : ''}`} />
            </button>

            {showMoreMenu && (
              <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50">
                {[
                  { key: 'milestones', label: '里程碑', icon: Flag },
                  { key: 'risks', label: '风险管理', icon: AlertTriangle },
                  { key: 'costs', label: '成本管理', icon: DollarSign },
                  { key: 'changes', label: '变更管理', icon: GitPullRequest },
                  { key: 'performance', label: '绩效评估', icon: Award },
                  { key: 'activities', label: '项目动态', icon: Activity }
                ].map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => { setActiveTab(tab.key); setShowMoreMenu(false); }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${activeTab === tab.key
                      ? 'text-blue-600 bg-blue-50 font-medium'
                      : 'text-gray-600 hover:bg-gray-50'
                      }`}
                  >
                    <tab.icon size={16} />
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-6">
          {/* 概览 */}
          {activeTab === 'overview' && (
            <div className="grid md:grid-cols-3 gap-6">
              <div className="md:col-span-2 space-y-6">
                {/* AI智能分析卡片 - 可折叠版 */}
                <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-xl p-[2px]">
                  <div className="bg-white rounded-xl">
                    {/* 紧凑头部 - 始终显示 */}
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50/50 transition-colors rounded-xl"
                      onClick={() => setShowAiExpanded(!showAiExpanded)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg">
                          <Bot size={18} className="text-white" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-800 text-sm">AI 项目分析</h3>
                          {aiAnalysis ? (
                            <p className={`text-xs ${aiAnalysis.riskLevel === 'high' ? 'text-red-600' :
                              aiAnalysis.riskLevel === 'low' ? 'text-green-600' : 'text-yellow-600'
                              }`}>
                              风险{aiAnalysis.riskLevel === 'high' ? '高' : aiAnalysis.riskLevel === 'low' ? '低' : '中'} · {aiAnalysis.summary?.slice(0, 30)}...
                            </p>
                          ) : (
                            <p className="text-xs text-gray-400">点击展开获取AI分析</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleAiAnalysis(); }}
                          disabled={aiAnalyzing}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-xs rounded-lg hover:shadow-md disabled:opacity-50 transition-all"
                        >
                          {aiAnalyzing ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                          {aiAnalyzing ? '分析中' : '分析'}
                        </button>
                        <ChevronDown size={18} className={`text-gray-400 transition-transform ${showAiExpanded ? 'rotate-180' : ''}`} />
                      </div>
                    </div>

                    {/* 展开内容 */}
                    {showAiExpanded && aiAnalysis && (
                      <div className="px-4 pb-4 space-y-3 border-t border-gray-100 pt-3">
                        {/* 风险等级标签 */}
                        <div className={`flex items-center gap-2 p-2.5 rounded-lg ${aiAnalysis.riskLevel === 'high' ? 'bg-red-50' :
                          aiAnalysis.riskLevel === 'low' ? 'bg-green-50' : 'bg-yellow-50'
                          }`}>
                          <AlertTriangle size={16} className={
                            aiAnalysis.riskLevel === 'high' ? 'text-red-600' :
                              aiAnalysis.riskLevel === 'low' ? 'text-green-600' : 'text-yellow-600'
                          } />
                          <span className="text-sm text-gray-700">{aiAnalysis.summary}</span>
                        </div>

                        {/* 风险与建议 - 紧凑布局 */}
                        <div className="grid grid-cols-2 gap-3">
                          {aiAnalysis.risks?.length > 0 && (
                            <div className="bg-red-50/70 rounded-lg p-2.5">
                              <p className="text-xs font-medium text-red-700 mb-1.5 flex items-center gap-1">
                                <AlertCircle size={12} /> 风险
                              </p>
                              {aiAnalysis.risks.slice(0, 2).map((risk, i) => (
                                <p key={i} className="text-xs text-red-600">• {risk}</p>
                              ))}
                            </div>
                          )}
                          {aiAnalysis.suggestions?.length > 0 && (
                            <div className="bg-green-50/70 rounded-lg p-2.5">
                              <p className="text-xs font-medium text-green-700 mb-1.5 flex items-center gap-1">
                                <Lightbulb size={12} /> 建议
                              </p>
                              {aiAnalysis.suggestions.slice(0, 2).map((sug, i) => (
                                <p key={i} className="text-xs text-green-600">• {sug}</p>
                              ))}
                            </div>
                          )}
                        </div>

                        {aiAnalysis.progressPrediction && (
                          <div className="flex items-center gap-2 text-xs text-gray-600 bg-blue-50/70 rounded-lg p-2.5">
                            <Clock size={14} className="text-blue-600" />
                            <span>{aiAnalysis.progressPrediction}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 任务进度图表 (Full Width) */}
                <div className="bg-gray-50 rounded-xl p-5 mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-gray-800">任务进度</h3>
                    <div className="text-xs text-gray-500 bg-white px-2 py-1 rounded-lg border border-gray-100">
                      总计 {project.taskStats?.total || 0}
                    </div>
                  </div>

                  <div className="flex items-center">
                    <div className="h-32 w-32 relative flex-shrink-0">
                      {taskChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <RePieChart>
                            <Pie
                              data={taskChartData}
                              cx="50%"
                              cy="50%"
                              innerRadius={40}
                              outerRadius={55}
                              paddingAngle={5}
                              dataKey="value"
                            >
                              {taskChartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <ReTooltip
                              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                              itemStyle={{ fontSize: '12px' }}
                            />
                          </RePieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="w-full h-full rounded-full border-4 border-gray-200 border-dashed flex items-center justify-center">
                          <span className="text-xs text-gray-400">无数据</span>
                        </div>
                      )}
                      {/* 中心文字 */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <span className="text-xs font-bold text-gray-400">
                          {Math.round(((project.taskStats?.completed || 0) / (project.taskStats?.total || 1)) * 100)}%
                        </span>
                      </div>
                    </div>

                    {/* 图例 */}
                    <div className="flex-1 ml-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500"></div>
                          <span className="text-sm text-gray-600">已完成</span>
                        </div>
                        <span className="text-sm font-bold text-gray-800">{project.taskStats?.completed || 0}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                          <span className="text-sm text-gray-600">进行中</span>
                        </div>
                        <span className="text-sm font-bold text-gray-800">{project.taskStats?.in_progress || 0}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-gray-400"></div>
                          <span className="text-sm text-gray-600">待处理</span>
                        </div>
                        <span className="text-sm font-bold text-gray-800">{project.taskStats?.pending || 0}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 里程碑 */}
                <div>
                  <h3 className="font-semibold text-gray-800 mb-4">里程碑</h3>
                  {milestones.length > 0 ? (
                    <div className="space-y-3">
                      {milestones.slice(0, 5).map(ms => (
                        <div key={ms.id} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                          <Flag size={18} className={ms.status === 'completed' ? 'text-green-500' : 'text-gray-400'} />
                          <div className="flex-1">
                            <p className="font-medium text-gray-800">{ms.name}</p>
                            <p className="text-xs text-gray-500">{ms.due_date?.split('T')[0] || '未设置'}</p>
                          </div>
                          <span className={`px-2 py-1 rounded text-xs ${ms.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                            {ms.status === 'completed' ? '已完成' : '进行中'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-6 text-center border-2 border-dashed border-gray-100 rounded-xl bg-gray-50/50">
                      <Flag size={24} className="text-gray-300 mb-2" />
                      <p className="text-xs text-gray-400 mb-3">暂无里程碑计划</p>
                      {(project.manager_id === user?.id || user?.role === 'admin') && (
                        <button
                          onClick={() => { setActiveTab('milestones'); setShowAddMilestoneModal(true); }}
                          className="text-xs font-medium text-blue-600 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                        >
                          + 创建里程碑
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 右侧 */}
              <div className="space-y-6">
                {/* 快捷操作区 (Moved from Left Column for Balance) */}
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-5 border border-blue-100">
                  <h3 className="font-semibold text-blue-900 mb-4 flex items-center gap-2">
                    <Zap size={16} className="text-blue-500 fill-blue-500" />
                    快捷操作
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => { setActiveTab('tasks'); setShowAddTaskModal(true); }}
                      className="flex flex-col items-center justify-center p-3 bg-white hover:bg-blue-500 hover:text-white rounded-xl shadow-sm hover:shadow-md transition-all group border border-blue-100/50"
                    >
                      <div className="p-2 bg-blue-50 text-blue-600 rounded-lg mb-2 group-hover:bg-white/20 group-hover:text-white transition-colors">
                        <CheckSquare size={18} />
                      </div>
                      <span className="text-xs font-medium">新建任务</span>
                    </button>

                    <button
                      onClick={() => { setActiveTab('milestones'); setShowAddMilestoneModal(true); }}
                      className="flex flex-col items-center justify-center p-3 bg-white hover:bg-purple-500 hover:text-white rounded-xl shadow-sm hover:shadow-md transition-all group border border-purple-100/50"
                    >
                      <div className="p-2 bg-purple-50 text-purple-600 rounded-lg mb-2 group-hover:bg-white/20 group-hover:text-white transition-colors">
                        <Flag size={18} />
                      </div>
                      <span className="text-xs font-medium">新建里程碑</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('documents')}
                      className="flex flex-col items-center justify-center p-3 bg-white hover:bg-orange-500 hover:text-white rounded-xl shadow-sm hover:shadow-md transition-all group border border-orange-100/50"
                    >
                      <div className="p-2 bg-orange-50 text-orange-600 rounded-lg mb-2 group-hover:bg-white/20 group-hover:text-white transition-colors">
                        <FileText size={18} />
                      </div>
                      <span className="text-xs font-medium">上传文档</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('comments')}
                      className="flex flex-col items-center justify-center p-3 bg-white hover:bg-emerald-500 hover:text-white rounded-xl shadow-sm hover:shadow-md transition-all group border border-emerald-100/50"
                    >
                      <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg mb-2 group-hover:bg-white/20 group-hover:text-white transition-colors">
                        <MessageSquare size={18} />
                      </div>
                      <span className="text-xs font-medium">发起讨论</span>
                    </button>
                  </div>
                </div>
                {/* 成员 */}
                <div className="bg-gray-50 rounded-xl p-5">
                  <h3 className="font-semibold text-gray-800 mb-4">项目成员</h3>
                  <div className="space-y-3">
                    <div className="space-y-3">
                      {members.slice(0, 5).map(m => {
                        const taskCount = tasks.filter(t => t.assignee_id === m.user_id).length;
                        const activeCount = tasks.filter(t => t.assignee_id === m.user_id && t.status !== 'completed').length;

                        return (
                          <div key={m.id} className="flex items-center gap-3 p-2 hover:bg-white rounded-lg transition-colors group cursor-default relative">
                            {/* Hover Tooltip implementation via pure CSS/group */}
                            <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 bg-gray-900 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10 w-max max-w-[200px] truncate">
                              {activeCount > 0 ? `有 ${activeCount} 个待办任务` : '暂无待办任务'}
                              {/* Arrow */}
                              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                            </div>

                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center text-white text-sm font-medium shadow-sm">
                              {m.real_name?.[0] || 'U'}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-800 truncate">{m.real_name}</p>
                              <p className="text-xs text-gray-500">{m.role === 'manager' ? '项目经理' : '成员'}</p>
                            </div>
                            <div className="text-right">
                              <div className="text-xs font-bold text-gray-700">{activeCount} / {taskCount}</div>
                              <div className="text-[10px] text-gray-400 scale-90 origin-right">待办/总数</div>
                            </div>
                          </div>
                        );
                      })}
                      {members.length > 5 && (
                        <p className="text-sm text-center text-blue-600 cursor-pointer pt-2 hover:underline" onClick={() => setActiveTab('members')}>
                          查看全部 {members.length} 人 →
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* 预算 */}
                <div className="bg-gray-50 rounded-xl p-5">
                  <h3 className="font-semibold text-gray-800 mb-4">预算概况</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-500">预算</span>
                      <span className="font-medium">¥{(project.budget || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">已使用</span>
                      <span className="font-medium text-orange-600">¥{(project.actual_cost || 0).toLocaleString()}</span>
                    </div>
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-orange-500"
                        style={{ width: `${project.budget ? Math.min((project.actual_cost / project.budget) * 100, 100) : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 任务 */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar w-full sm:w-auto">
                  <button
                    onClick={() => setTaskFilterStatus('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${taskFilterStatus === 'all' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                  >
                    全部 ({tasks.length})
                  </button>
                  {Object.entries(TASK_STATUS).map(([key, cfg]) => (
                    <button
                      key={key}
                      onClick={() => setTaskFilterStatus(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${taskFilterStatus === key ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {cfg.label} ({tasks.filter(t => t.status === key).length})
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={taskFilterAssignee}
                    onChange={(e) => setTaskFilterAssignee(e.target.value)}
                    className="px-3 py-1.5 bg-gray-100 border-none rounded-lg text-xs font-medium text-gray-600 focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="all">所有负责人</option>
                    {members.map(m => <option key={m.user_id} value={m.user_id}>{m.real_name}</option>)}
                  </select>
                  <button onClick={handleOpenTaskModal} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium whitespace-nowrap shadow-sm transition-all active:scale-95">
                    <Plus size={16} />创建任务
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-gray-50 p-2 rounded-xl border border-gray-100">
                <span className="text-[11px] text-gray-400 font-semibold uppercase tracking-wider pl-1">优先级:</span>
                <div className="flex gap-1.5">
                  {['all', 'low', 'medium', 'high', 'urgent'].map(p => (
                    <button
                      key={p}
                      onClick={() => setTaskFilterPriority(p)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${taskFilterPriority === p
                        ? 'bg-white text-gray-900 shadow-sm ring-1 ring-gray-200'
                        : 'text-gray-500 hover:bg-white hover:text-gray-700'}`}
                    >
                      {p === 'all' ? '全部' : PRIORITY_CONFIG[p]?.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTasks.length > 0 ? (
                <div className="grid gap-3">
                  {filteredTasks.map(task => {
                    const taskStatus = TASK_STATUS[task.status] || TASK_STATUS.pending;
                    const priorityCfg = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium;
                    const isExpanded = expandedTaskId === task.id;

                    return (
                      <div
                        key={task.id}
                        className={`bg-white border border-gray-100 rounded-2xl overflow-hidden transition-all duration-300 group ${isExpanded ? 'ring-2 ring-blue-500/20 shadow-xl' : 'hover:border-gray-200 hover:shadow-md'}`}
                      >
                        <div
                          className="flex items-center gap-4 p-4 cursor-pointer select-none"
                          onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                        >
                          <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={task.status === 'completed'}
                              onChange={() => handleUpdateTaskStatus(task.id, task.status === 'completed' ? 'pending' : 'completed')}
                              className="w-6 h-6 rounded-lg border-gray-200 text-blue-600 focus:ring-blue-500/30 transition-all cursor-pointer shadow-sm"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className={`font-bold text-sm transition-all ${task.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                                {task.name}
                              </p>
                              <span className={`px-1.5 py-0.5 rounded-md text-[10px] uppercase font-black tracking-tight ${priorityCfg.color} shadow-sm border border-black/5`}>
                                {priorityCfg.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-4 mt-2 text-[11px] text-gray-500 font-medium">
                              <div className="flex items-center gap-1.5 group/user">
                                <User size={12} className="text-gray-400 group-hover/user:text-blue-500 transition-colors" />
                                <span className="truncate max-w-[80px] group-hover/user:text-gray-700">{task.assignee_name || '未指派'}</span>
                              </div>
                              {task.end_date && (
                                <div className="flex items-center gap-1.5">
                                  <Clock size={12} className="text-gray-400" />
                                  <span className={new Date(task.end_date) < new Date() && task.status !== 'completed' ? 'text-red-500 font-bold' : ''}>
                                    {task.end_date.split('T')[0]}
                                  </span>
                                </div>
                              )}
                              {task.milestone_name && (
                                <div className="flex items-center gap-1.5 text-indigo-600/80 bg-indigo-50 px-1.5 py-0.5 rounded">
                                  <Flag size={10} className="fill-current" />
                                  <span className="truncate max-w-[100px] font-bold text-[10px]">{task.milestone_name}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${taskStatus.color} border border-black/5 shadow-sm`}>
                              {taskStatus.label}
                            </span>
                            <div className="flex items-center gap-1 border-l pl-3 ml-1 border-gray-100">
                              {(project.manager_id === user?.id || user?.role === 'admin') && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id); }}
                                  className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all duration-300 opacity-0 group-hover:opacity-100"
                                  title="删除任务"
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                              <ChevronDown size={18} className={`text-gray-300 transition-transform duration-500 ease-in-out ${isExpanded ? 'rotate-180 text-blue-500' : ''}`} />
                            </div>
                          </div>
                        </div>

                        {/* 展开的详情部分 */}
                        <div
                          className={`bg-gray-50/50 border-t border-gray-100 px-14 transition-all duration-500 ease-in-out ${isExpanded ? 'max-h-96 py-5 opacity-100' : 'max-h-0 py-0 opacity-0 overflow-hidden'}`}
                        >
                          <div className="space-y-4">
                            <div>
                              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                <FileText size={12} />
                                任务详情描述
                              </p>
                              <div className="text-sm text-gray-600 leading-relaxed bg-white p-3 rounded-xl border border-gray-200/50 shadow-inner">
                                {task.description || <span className="text-gray-400 italic font-medium">暂无详细描述</span>}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-6 pt-2">
                              {task.start_date && (
                                <div className="space-y-1">
                                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">开始日期</p>
                                  <div className="flex items-center gap-1.5 text-xs text-gray-700 font-bold">
                                    <Calendar size={12} className="text-blue-500" />
                                    {task.start_date.split('T')[0]}
                                  </div>
                                </div>
                              )}
                              <div className="space-y-1">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">创建记录</p>
                                <div className="flex items-center gap-1.5 text-xs text-gray-700 font-bold">
                                  <Clock size={12} className="text-gray-400" />
                                  {new Date(task.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-20 bg-gray-50 rounded-[2rem] border-2 border-dashed border-gray-200 transition-all hover:bg-gray-100/50">
                  <div className="w-20 h-20 bg-white rounded-3xl shadow-sm flex items-center justify-center mx-auto mb-6 transform rotate-3 hover:rotate-0 transition-transform">
                    <Target size={40} className="text-gray-200" />
                  </div>
                  <p className="text-gray-400 font-bold text-lg">未找到匹配的任务</p>
                  <p className="text-gray-400 text-sm mt-1">请尝试调整筛选条件或搜索关键词</p>
                  <button onClick={() => { setTaskFilterStatus('all'); setTaskFilterPriority('all'); }} className="mt-6 px-6 py-2 bg-white text-blue-600 font-bold text-sm rounded-xl shadow-sm hover:shadow-md transition-all border border-blue-100 active:scale-95">
                    重置所有筛选
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 里程碑 */}
          {activeTab === 'milestones' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-white p-2 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 pl-2">
                  <div className="p-2 bg-indigo-50 rounded-xl">
                    <Milestone size={20} className="text-indigo-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-800 text-sm">项目里程碑</h3>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">共 {milestones.length} 个里程碑</p>
                  </div>
                </div>
                {(project.manager_id === user?.id || user?.role === 'admin') && (
                  <button onClick={() => { setMilestoneForm({ name: '', description: '', due_date: '', deliverables: '' }); setShowMilestoneModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 text-sm font-bold shadow-md transition-all active:scale-95">
                    <Plus size={16} />新增里程碑
                  </button>
                )}
              </div>

              {milestones.length > 0 ? (
                <div className="grid gap-6">
                  {milestones.map(ms => {
                    const linkedTasks = tasks.filter(t => t.milestone_id === ms.id);
                    const completedTasks = linkedTasks.filter(t => t.status === 'completed');
                    const progress = linkedTasks.length > 0
                      ? Math.round((completedTasks.length / linkedTasks.length) * 100)
                      : (ms.status === 'completed' ? 100 : 0);

                    return (
                      <div key={ms.id} className="relative bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-500 p-6 overflow-hidden group">
                        {/* 左侧进度条装饰 */}
                        <div className={`absolute left-0 top-0 bottom-0 w-1.5 transition-colors ${progress === 100 ? 'bg-green-500' : 'bg-indigo-500'}`} />

                        <div className="flex flex-col md:flex-row gap-8">
                          {/* 里程碑核心信息 */}
                          <div className="md:w-[35%] space-y-6">
                            <div>
                              <div className="flex items-center gap-2 mb-3">
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-tighter ${ms.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-indigo-100 text-indigo-700'}`}>
                                  {ms.status === 'completed' ? '已达成' : '进行中'}
                                </span>
                                {ms.due_date && new Date(ms.due_date) < new Date() && ms.status !== 'completed' && (
                                  <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 text-[10px] font-black uppercase flex items-center gap-1">
                                    <AlertTriangle size={10} /> 已逾期
                                  </span>
                                )}
                              </div>
                              <h4 className="text-xl font-black text-gray-900 leading-tight group-hover:text-indigo-600 transition-colors">
                                {ms.name}
                              </h4>
                              <p className="text-sm text-gray-500 mt-2 leading-relaxed">
                                {ms.description || '无详细描述'}
                              </p>
                            </div>

                            <div className="space-y-3">
                              <div className="flex items-center justify-between text-[11px] mb-1">
                                <span className="font-black text-gray-400 uppercase tracking-widest">达成进度</span>
                                <span className="font-black text-indigo-600">{progress}%</span>
                              </div>
                              <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden shadow-inner border border-gray-200/50">
                                <div
                                  className={`h-full transition-all duration-1000 ease-out rounded-full ${progress === 100 ? 'bg-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)]' : 'bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.4)]'}`}
                                  style={{ width: `${progress}%` }}
                                />
                              </div>
                            </div>

                            <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100">
                              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                <Calendar size={12} /> 交付节点
                              </p>
                              <p className="text-sm text-gray-800 font-black">
                                {ms.due_date?.split('T')[0] || '未设置日期'}
                              </p>
                              {ms.deliverables && (
                                <div className="mt-2 pt-2 border-t border-gray-200/50">
                                  <p className="text-[10px] font-black text-gray-400 uppercase mb-1">关键交付物</p>
                                  <p className="text-xs text-gray-600 font-medium">{ms.deliverables}</p>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* 关联任务列表 */}
                          <div className="flex-1 bg-white rounded-3xl p-5 border border-gray-100 shadow-inner">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center justify-between">
                              <span className="flex items-center gap-2"><Target size={14} className="text-indigo-400" /> 关联任务进度</span>
                              <span className="bg-indigo-50 text-indigo-600 px-2.5 py-0.5 rounded-full font-black text-[10px]">
                                {completedTasks.length} / {linkedTasks.length}
                              </span>
                            </p>

                            {linkedTasks.length > 0 ? (
                              <div className="grid gap-2.5 max-h-[280px] overflow-y-auto pr-1 no-scrollbar">
                                {linkedTasks.map(task => (
                                  <div key={task.id} className="bg-gray-50/50 border border-gray-100 p-3 rounded-2xl flex items-center justify-between hover:bg-white hover:border-indigo-100 hover:shadow-sm transition-all group/task">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${task.status === 'completed' ? 'bg-green-500' : 'bg-indigo-400 animate-pulse'}`} />
                                      <p className={`text-xs font-bold truncate ${task.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-800'}`}>
                                        {task.name}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-3 flex-shrink-0">
                                      <div className="flex -space-x-1.5">
                                        <div className="w-5 h-5 rounded-full bg-indigo-100 border border-white flex items-center justify-center text-[8px] font-black text-indigo-600 uppercase" title={task.assignee_name}>
                                          {task.assignee_name?.[0] || '?'}
                                        </div>
                                      </div>
                                      {task.status === 'completed' ? (
                                        <CheckCircle size={14} className="text-green-500" />
                                      ) : (
                                        <Clock size={14} className="text-gray-300" />
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="h-48 flex flex-col items-center justify-center text-gray-400 bg-gray-50/30 rounded-3xl border-2 border-dashed border-gray-200">
                                <Bot size={32} className="opacity-10 mb-3" />
                                <p className="text-xs font-bold tracking-widest">暂无关联任务</p>
                                <button
                                  onClick={() => setActiveTab('tasks')}
                                  className="mt-4 text-[10px] font-black text-indigo-500 uppercase flex items-center gap-1 hover:gap-2 transition-all"
                                >
                                  创建首个任务 <ChevronRight size={12} />
                                </button>
                              </div>
                            )}

                            {linkedTasks.length > 0 && (
                              <button
                                onClick={() => { setActiveTab('tasks'); setTaskFilterStatus('all'); }}
                                className="w-full mt-4 py-2 text-[10px] font-black text-gray-400 hover:text-indigo-600 uppercase tracking-widest border border-dashed border-gray-200 hover:border-indigo-200 hover:bg-indigo-50/30 rounded-xl transition-all"
                              >
                                查看完整任务视图
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-24 bg-gray-50 rounded-[3rem] border-2 border-dashed border-gray-200">
                  <div className="w-24 h-24 bg-white rounded-[2rem] shadow-sm flex items-center justify-center mx-auto mb-6">
                    <Flag size={48} className="text-gray-100" />
                  </div>
                  <p className="text-gray-400 font-black text-xl tracking-tight">尚未定义里程碑</p>
                  <p className="text-gray-400 text-sm mt-2">里程碑能帮助您更好地把握项目节奏</p>
                  {(project.manager_id === user?.id || user?.role === 'admin') && (
                    <button
                      onClick={() => setShowMilestoneModal(true)}
                      className="mt-8 px-8 py-3 bg-white text-indigo-600 font-black text-sm rounded-2xl shadow-sm hover:shadow-md transition-all border border-indigo-100"
                    >
                      立即开启首个里程碑
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 成员 */}
          {activeTab === 'members' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-3 rounded-2xl border border-gray-100 shadow-sm transition-all hover:shadow-md">
                <div className="flex items-center gap-3 pl-1">
                  <div className="p-2 bg-blue-50 rounded-xl">
                    <Users size={20} className="text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-800 text-sm">团队成员</h3>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">共 {members.length} 位核心成员</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <input
                      type="text"
                      placeholder="搜索成员姓名或职位..."
                      value={memberFilterSearch}
                      onChange={(e) => setMemberFilterSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-gray-50 border-none rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-500/20 transition-all shadow-inner"
                    />
                    <Users size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  </div>
                  {(project.manager_id === user?.id || user?.role === 'admin') && (
                    <button onClick={handleOpenMemberModal} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-bold shadow-lg shadow-blue-100 transition-all active:scale-95 whitespace-nowrap">
                      <Plus size={16} />添加成员
                    </button>
                  )}
                </div>
              </div>

              {filteredMembers.length > 0 ? (
                <DndContext sensors={dndSensors} collisionDetection={closestCenter} onDragEnd={handleMemberDragEnd}>
                  <SortableContext items={filteredMembers.map(m => m.id)} strategy={rectSortingStrategy}>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {filteredMembers.map(m => {
                        const memberTasks = tasks.filter(t => t.assignee_id === m.user_id);
                        const activeTasks = memberTasks.filter(t => t.status !== 'completed');

                        return (
                          <SortableMemberCard
                            key={m.id}
                            member={m}
                            memberTasks={memberTasks}
                            activeTasks={activeTasks}
                            canReorder={canReorderMembers}
                            onViewTasks={() => {
                              setActiveTab('tasks');
                              setTaskFilterStatus('all');
                              setTaskFilterAssignee(m.user_id);
                            }}
                            onRemove={() => handleRemoveMember(m.id)}
                            canRemove={m.role !== 'manager' && (project.manager_id === user?.id || user?.role === 'admin')}
                          />
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>
              ) : (
                <div className="text-center py-20 bg-gray-50 rounded-[3rem] border-2 border-dashed border-gray-200">
                  <Bot size={40} className="text-gray-200 mx-auto mb-4" />
                  <p className="text-gray-400 font-bold text-lg">未找到匹配的成员</p>
                  <button onClick={() => setMemberFilterSearch('')} className="mt-2 text-sm text-blue-600 font-bold hover:underline">
                    清除搜索
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 文档 */}
          {activeTab === 'documents' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-gray-800">项目文档</h3>
                <label className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer">
                  <Upload size={16} />上传文档
                  <input type="file" onChange={handleDocumentUpload} className="hidden" />
                </label>
              </div>
              {documents.length > 0 ? (
                <div className="space-y-3">
                  {documents.map(doc => (
                    <div key={doc.id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                      <FileText size={24} className="text-blue-500" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-800 truncate">{doc.name}</p>
                        <p className="text-xs text-gray-500">
                          {doc.uploader_name} · {doc.created_at?.split('T')[0]}
                          {doc.file_size && ` · ${(doc.file_size / 1024).toFixed(1)} KB`}
                        </p>
                      </div>
                      <a href={doc.file_url} target="_blank" className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg">
                        <Download size={16} />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-gray-400 py-12">暂无文档</p>
              )}
            </div>
          )}

          {/* 风险 */}
          {activeTab === 'risks' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-gray-800">风险管理</h3>
                <button onClick={() => { setRiskForm({ name: '', description: '', category: 'other', probability: 'medium', impact: 'medium', mitigation_plan: '' }); setShowRiskModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
                  <Plus size={16} />添加风险
                </button>
              </div>
              {risks.length > 0 ? (
                <div className="space-y-4">
                  {risks.map(risk => (
                    <div key={risk.id} className="p-5 bg-gray-50 rounded-xl">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold text-gray-800">{risk.name}</h4>
                          <p className="text-sm text-gray-500 mt-1">{risk.description || '暂无描述'}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-1 rounded text-xs ${RISK_LEVEL[risk.probability]?.color || 'bg-gray-100'}`}>
                            概率: {RISK_LEVEL[risk.probability]?.label || risk.probability}
                          </span>
                          <span className={`px-2 py-1 rounded text-xs ${RISK_LEVEL[risk.impact]?.color || 'bg-gray-100'}`}>
                            影响: {RISK_LEVEL[risk.impact]?.label || risk.impact}
                          </span>
                        </div>
                      </div>
                      {risk.mitigation_plan && (
                        <div className="mt-3 pt-3 border-t">
                          <p className="text-sm text-gray-500"><strong>应对措施:</strong> {risk.mitigation_plan}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-gray-400 py-12">暂无风险记录</p>
              )}
            </div>
          )}

          {/* 成本 */}
          {activeTab === 'costs' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="font-semibold text-gray-800">成本管理</h3>
                  <p className="text-sm text-gray-500">
                    计划: ¥{(costs.stats?.total_planned || 0).toLocaleString()} |
                    实际: ¥{(costs.stats?.total_actual || 0).toLocaleString()}
                  </p>
                </div>
                <button onClick={() => { setCostForm({ category: '', name: '', planned_amount: '', actual_amount: '', cost_date: '' }); setShowCostModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                  <Plus size={16} />添加成本
                </button>
              </div>
              {costs.costs?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-100">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">类别</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">名称</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">计划金额</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">实际金额</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">日期</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {costs.costs.map(c => (
                        <tr key={c.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm text-gray-600">{c.category}</td>
                          <td className="px-4 py-3 text-sm font-medium text-gray-800">{c.name}</td>
                          <td className="px-4 py-3 text-sm text-right">¥{(c.planned_amount || 0).toLocaleString()}</td>
                          <td className="px-4 py-3 text-sm text-right text-orange-600">¥{(c.actual_amount || 0).toLocaleString()}</td>
                          <td className="px-4 py-3 text-sm text-gray-500">{c.cost_date?.split('T')[0] || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-center text-gray-400 py-12">暂无成本记录</p>
              )}
            </div>
          )}

          {/* 变更管理 */}
          {activeTab === 'changes' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-gray-800">变更管理</h3>
                <div className="flex gap-2">
                  <button onClick={() => { setChangeForm({ type: 'other', title: '', description: '', reason: '', impact: '' }); setShowChangeModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                    <Plus size={16} />申请变更
                  </button>
                  {project.status !== 'completed' && (
                    <button onClick={() => { setAcceptanceForm({ status: 'completed', acceptance_date: new Date().toISOString().split('T')[0], acceptance_comment: '' }); setShowAcceptanceModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                      <ClipboardCheck size={16} />项目验收
                    </button>
                  )}
                </div>
              </div>
              {changes.length > 0 ? (
                <div className="space-y-4">
                  {changes.map(change => {
                    const changeStatus = CHANGE_STATUS[change.status] || CHANGE_STATUS.pending;
                    return (
                      <div key={change.id} className="p-5 bg-gray-50 rounded-xl">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded">{CHANGE_TYPES[change.type] || change.type}</span>
                              <span className={`text-xs px-2 py-0.5 rounded ${changeStatus.color}`}>{changeStatus.label}</span>
                            </div>
                            <h4 className="font-semibold text-gray-800">{change.title}</h4>
                            <p className="text-sm text-gray-500 mt-1">{change.description || '暂无描述'}</p>
                          </div>
                          {change.status === 'pending' && (project.manager_id === user?.id || user?.role === 'admin') && (
                            <div className="flex gap-2">
                              <button onClick={() => handleApproveChange(change.id, 'approved')} className="p-2 text-green-600 hover:bg-green-50 rounded-lg">
                                <Check size={16} />
                              </button>
                              <button onClick={() => handleApproveChange(change.id, 'rejected')} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                                <X size={16} />
                              </button>
                            </div>
                          )}
                        </div>
                        {change.reason && (
                          <div className="mt-3 pt-3 border-t text-sm">
                            <p className="text-gray-500"><strong>变更原因:</strong> {change.reason}</p>
                          </div>
                        )}
                        <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
                          <span>申请人: {change.applicant_name}</span>
                          <span>{new Date(change.created_at).toLocaleString('zh-CN')}</span>
                          {change.approver_name && <span>审批人: {change.approver_name}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-center text-gray-400 py-12">暂无变更记录</p>
              )}
            </div>
          )}

          {/* 绩效评估 */}
          {activeTab === 'performance' && (
            <div>
              <h3 className="font-semibold text-gray-800 mb-4">项目绩效评估</h3>
              {performance ? (
                <div className="space-y-6">
                  {/* 综合得分 */}
                  <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl p-6 text-white text-center">
                    <p className="text-sm text-white/80 mb-2">综合绩效得分</p>
                    <p className="text-6xl font-bold">{performance.overallScore}</p>
                    <p className="text-sm text-white/70 mt-2">
                      {performance.overallScore >= 80 ? '优秀' : performance.overallScore >= 60 ? '良好' : performance.overallScore >= 40 ? '一般' : '需改进'}
                    </p>
                  </div>

                  {/* 分项得分 */}
                  <div className="grid md:grid-cols-4 gap-4">
                    {Object.entries(performance.scores).map(([key, item]) => (
                      <div key={key} className="bg-gray-50 rounded-xl p-4 text-center">
                        <p className="text-sm text-gray-500 mb-1">{item.label}</p>
                        <p className={`text-3xl font-bold ${item.score >= 80 ? 'text-green-600' : item.score >= 60 ? 'text-blue-600' : item.score >= 40 ? 'text-yellow-600' : 'text-red-600'
                          }`}>{item.score}</p>
                        <p className="text-xs text-gray-400">权重 {item.weight}%</p>
                      </div>
                    ))}
                  </div>

                  {/* 任务统计 */}
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="bg-gray-50 rounded-xl p-5">
                      <h4 className="font-semibold text-gray-800 mb-4">任务完成情况</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-2xl font-bold text-gray-900">{performance.taskStats.completed}/{performance.taskStats.total}</p>
                          <p className="text-sm text-gray-500">已完成/总任务</p>
                        </div>
                        <div>
                          <p className="text-2xl font-bold text-green-600">{performance.taskStats.completionRate}%</p>
                          <p className="text-sm text-gray-500">完成率</p>
                        </div>
                        <div>
                          <p className="text-2xl font-bold text-blue-600">{performance.taskStats.onTime}</p>
                          <p className="text-sm text-gray-500">按时完成</p>
                        </div>
                        <div>
                          <p className="text-2xl font-bold text-red-600">{performance.taskStats.overdue}</p>
                          <p className="text-sm text-gray-500">已逾期</p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-gray-50 rounded-xl p-5">
                      <h4 className="font-semibold text-gray-800 mb-4">预算执行</h4>
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-gray-500">计划预算</span>
                          <span className="font-medium">¥{(performance.budget.planned || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">实际成本</span>
                          <span className="font-medium text-orange-600">¥{(performance.budget.actual || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">预算偏差</span>
                          <span className={`font-medium ${performance.budget.variance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {performance.budget.variance >= 0 ? '+' : ''}¥{(performance.budget.variance || 0).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 成员贡献 */}
                  <div className="bg-gray-50 rounded-xl p-5">
                    <h4 className="font-semibold text-gray-800 mb-4">成员贡献度</h4>
                    {performance.memberContributions?.length > 0 ? (
                      <div className="space-y-3">
                        {performance.memberContributions.map((member, idx) => (
                          <div key={member.user_id} className="flex items-center gap-4">
                            <span className="text-sm text-gray-400 w-6">{idx + 1}</span>
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center text-white text-sm">
                              {member.real_name?.[0] || 'U'}
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-medium text-gray-800">{member.real_name}</p>
                              <p className="text-xs text-gray-500">{member.completed_count}/{member.task_count} 任务完成</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-medium text-blue-600">{member.total_hours || 0}h</p>
                              <p className="text-xs text-gray-400">工时</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-gray-400 text-sm">暂无数据</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                </div>
              )}
            </div>
          )}

          {/* 讨论 */}
          {activeTab === 'comments' && (
            <div className="max-w-4xl mx-auto space-y-8 px-2 md:px-0">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-black text-gray-800 text-lg flex items-center gap-2">
                  <div className="p-2 bg-blue-50 rounded-xl">
                    <MessageSquare size={20} className="text-blue-600" />
                  </div>
                  协作交流区
                </h3>
                <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[10px] font-black uppercase tracking-widest border border-blue-100">
                  {comments.length} 条讨论
                </span>
              </div>

              {/* 发表评论 */}
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 ring-4 ring-gray-50/50">
                <div className="flex gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-lg font-black shadow-lg shadow-blue-200 flex-shrink-0">
                    {user?.real_name?.[0] || 'U'}
                  </div>
                  <div className="flex-1 space-y-4">
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="在这里输入您的想法、建议或项目疑问..."
                      className="w-full px-5 py-4 bg-gray-50 border-none rounded-2xl resize-none text-sm font-medium focus:ring-2 focus:ring-blue-500/20 shadow-inner min-h-[120px] transition-all placeholder:text-gray-300"
                    />
                    <div className="flex justify-between items-center gap-4">
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest hidden sm:block">点击发布同步到所有成员终端</p>
                      <button
                        onClick={handleAddComment}
                        disabled={!commentText.trim()}
                        className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-black shadow-xl shadow-blue-100 transition-all active:scale-95 translate-y-0 hover:-translate-y-1"
                      >
                        <Send size={16} />确认发布
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 评论列表 */}
              {comments.length > 0 ? (
                <div className="space-y-6 relative pb-10">
                  <div className="absolute left-[23px] top-6 bottom-6 w-0.5 bg-gradient-to-b from-blue-100 via-gray-100 to-transparent" />

                  {comments.map((comment, idx) => (
                    <div key={comment.id} className="relative flex gap-6 group">
                      <div className="relative z-10 w-12 h-12 rounded-2xl bg-white border-2 border-blue-50 flex items-center justify-center text-blue-600 text-lg font-black shadow-sm group-hover:scale-110 transition-all duration-300 group-hover:shadow-md">
                        {comment.user_name?.[0] || 'U'}
                      </div>
                      <div className="flex-1 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm transition-all duration-300 group-hover:shadow-lg group-hover:border-blue-100">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <p className="font-black text-gray-900 text-sm tracking-tight">{comment.user_name}</p>
                            <span className="w-1 h-1 bg-gray-300 rounded-full" />
                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">
                              {new Date(comment.created_at).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          {(comment.user_id === user?.id || user?.role === 'admin') && (
                            <button
                              onClick={() => handleDeleteComment(comment.id)}
                              className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                              title="删除此讨论"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                        <div className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                          {comment.content}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-center pt-4">
                    <span className="px-4 py-2 bg-gray-50 text-gray-400 text-[10px] font-black uppercase tracking-widest rounded-full border border-gray-100">
                      没有更多历史消息了
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-center py-24 bg-gray-50/50 rounded-[3rem] border-2 border-dashed border-gray-200">
                  <div className="w-24 h-24 bg-white rounded-[2rem] shadow-sm flex items-center justify-center mx-auto mb-8 transform hover:scale-110 transition-transform duration-500">
                    <MessageSquare size={40} className="text-gray-100" />
                  </div>
                  <p className="text-gray-400 font-black text-xl tracking-tight">暂无任何讨论记录</p>
                  <p className="text-gray-400 text-sm mt-2 font-bold uppercase tracking-widest">开启您的首条项目协作消息</p>
                </div>
              )}
            </div>
          )}

          {/* 活动 */}
          {activeTab === 'activities' && (
            <div className="max-w-3xl mx-auto space-y-8 px-2 md:px-0">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-black text-gray-800 text-lg flex items-center gap-2">
                  <div className="p-2 bg-indigo-50 rounded-xl">
                    <Activity size={20} className="text-indigo-600" />
                  </div>
                  项目审计动态
                </h3>
                <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest">
                  实时操作日志记录
                </span>
              </div>

              {activities.length > 0 ? (
                <div className="relative space-y-1 pb-10">
                  {/* 时间轴实线 */}
                  <div className="absolute left-[22px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-indigo-100 via-gray-100 to-transparent" />

                  {activities.map((act, idx) => (
                    <div key={act.id} className="relative flex gap-8 pl-1.5 py-4 group">
                      {/* 时间轴圆点 */}
                      <div
                        className={`absolute left-[17px] top-[26px] z-10 w-3 h-3 rounded-full border-2 border-white transition-all duration-300 group-hover:scale-150 ${idx === 0 ? 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.6)]' : 'bg-gray-300 group-hover:bg-indigo-400'}`}
                      />

                      <div className="flex-1 bg-white p-5 rounded-3xl border border-gray-100 shadow-sm transition-all duration-300 group-hover:shadow-xl group-hover:border-indigo-100 group-hover:-translate-y-1">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-xs font-black text-indigo-600 uppercase shadow-inner">
                              {act.user_name?.[0] || '?'}
                            </div>
                            <div>
                              <span className="font-black text-sm text-gray-900">{act.user_name}</span>
                              <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider mt-0.5">
                                {new Date(act.created_at).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100">
                            <Clock size={10} className="text-gray-400" />
                            <span className="text-[10px] text-gray-500 font-black">
                              {new Date(act.created_at).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 bg-gray-50 rounded-lg">
                            <Bot size={14} className="text-indigo-400" />
                          </div>
                          <p className="text-sm text-gray-700 font-bold leading-relaxed">
                            {act.action}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-24 bg-gray-50/50 rounded-[3rem] border-2 border-dashed border-gray-200">
                  <div className="w-24 h-24 bg-white rounded-[2rem] shadow-sm flex items-center justify-center mx-auto mb-8">
                    <Activity size={40} className="text-gray-100 opacity-20" />
                  </div>
                  <p className="text-gray-400 font-black text-lg">暂无审计动态</p>
                  <p className="text-gray-400 text-xs mt-2 uppercase tracking-widest">系统将自动记录所有核心操作</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 添加任务模态框 */}
      {showTaskModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold">添加任务</h3>
              <button onClick={() => setShowTaskModal(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">任务名称 *</label>
                <input type="text" value={taskForm.name} onChange={(e) => setTaskForm({ ...taskForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="输入任务名称" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">负责人</label>
                  <select value={taskForm.assignee_id} onChange={(e) => setTaskForm({ ...taskForm, assignee_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="">选择负责人</option>
                    {employees.map(e => <option key={e.id} value={e.id}>{e.real_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">优先级</label>
                  <select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="low">低</option>
                    <option value="medium">中</option>
                    <option value="high">高</option>
                    <option value="urgent">紧急</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">开始日期</label>
                  <input type="date" value={taskForm.start_date} onChange={(e) => setTaskForm({ ...taskForm, start_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">截止日期</label>
                  <input type="date" value={taskForm.end_date} onChange={(e) => setTaskForm({ ...taskForm, end_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">所属里程碑</label>
                <select value={taskForm.milestone_id} onChange={(e) => setTaskForm({ ...taskForm, milestone_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="">无</option>
                  {milestones.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">任务描述</label>
                <textarea value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={3} placeholder="描述任务内容..." />
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={() => setShowTaskModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleCreateTask} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">创建</button>
            </div>
          </div>
        </div>
      )}

      {/* 添加里程碑模态框 */}
      {showMilestoneModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold">添加里程碑</h3>
              <button onClick={() => setShowMilestoneModal(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">里程碑名称 *</label>
                <input type="text" value={milestoneForm.name} onChange={(e) => setMilestoneForm({ ...milestoneForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="输入里程碑名称" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">截止日期</label>
                <input type="date" value={milestoneForm.due_date} onChange={(e) => setMilestoneForm({ ...milestoneForm, due_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">交付物</label>
                <textarea value={milestoneForm.deliverables} onChange={(e) => setMilestoneForm({ ...milestoneForm, deliverables: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} placeholder="描述交付物..." />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">描述</label>
                <textarea value={milestoneForm.description} onChange={(e) => setMilestoneForm({ ...milestoneForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} />
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={() => setShowMilestoneModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleCreateMilestone} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">创建</button>
            </div>
          </div>
        </div>
      )}

      {/* 添加成员模态框 */}
      {showMemberModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold">添加成员</h3>
              <button onClick={() => setShowMemberModal(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">选择成员 *</label>
                <select value={memberForm.user_id} onChange={(e) => setMemberForm({ ...memberForm, user_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="">选择成员</option>
                  {employees.filter(e => !members.find(m => m.user_id === e.id)).map(e => (
                    <option key={e.id} value={e.id}>{e.real_name} - {e.position || '员工'}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">角色</label>
                <select value={memberForm.role} onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="member">项目成员</option>
                  <option value="leader">小组长</option>
                </select>
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={() => setShowMemberModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleAddMember} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">添加</button>
            </div>
          </div>
        </div>
      )}

      {/* 添加风险模态框 */}
      {showRiskModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold">添加风险</h3>
              <button onClick={() => setShowRiskModal(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">风险名称 *</label>
                <input type="text" value={riskForm.name} onChange={(e) => setRiskForm({ ...riskForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="输入风险名称" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">发生概率</label>
                  <select value={riskForm.probability} onChange={(e) => setRiskForm({ ...riskForm, probability: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="low">低</option>
                    <option value="medium">中</option>
                    <option value="high">高</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">影响程度</label>
                  <select value={riskForm.impact} onChange={(e) => setRiskForm({ ...riskForm, impact: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="low">低</option>
                    <option value="medium">中</option>
                    <option value="high">高</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">风险描述</label>
                <textarea value={riskForm.description} onChange={(e) => setRiskForm({ ...riskForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">应对措施</label>
                <textarea value={riskForm.mitigation_plan} onChange={(e) => setRiskForm({ ...riskForm, mitigation_plan: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} placeholder="描述应对措施..." />
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={() => setShowRiskModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleCreateRisk} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">添加</button>
            </div>
          </div>
        </div>
      )}

      {/* 添加成本模态框 */}
      {showCostModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold">添加成本</h3>
              <button onClick={() => setShowCostModal(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">成本类别 *</label>
                  <select value={costForm.category} onChange={(e) => setCostForm({ ...costForm, category: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="">选择类别</option>
                    <option value="人力成本">人力成本</option>
                    <option value="设备采购">设备采购</option>
                    <option value="外包服务">外包服务</option>
                    <option value="差旅费用">差旅费用</option>
                    <option value="办公费用">办公费用</option>
                    <option value="其他">其他</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">成本名称 *</label>
                  <input type="text" value={costForm.name} onChange={(e) => setCostForm({ ...costForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="成本名称" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">计划金额</label>
                  <input type="number" value={costForm.planned_amount} onChange={(e) => setCostForm({ ...costForm, planned_amount: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">实际金额</label>
                  <input type="number" value={costForm.actual_amount} onChange={(e) => setCostForm({ ...costForm, actual_amount: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="0.00" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">发生日期</label>
                <input type="date" value={costForm.cost_date} onChange={(e) => setCostForm({ ...costForm, cost_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={() => setShowCostModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleAddCost} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">添加</button>
            </div>
          </div>
        </div>
      )}

      {/* 变更申请模态框 */}
      {showChangeModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold">申请变更</h3>
              <button onClick={() => setShowChangeModal(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">变更类型 *</label>
                  <select value={changeForm.type} onChange={(e) => setChangeForm({ ...changeForm, type: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="scope">范围变更</option>
                    <option value="schedule">进度变更</option>
                    <option value="budget">预算变更</option>
                    <option value="resource">资源变更</option>
                    <option value="requirement">需求变更</option>
                    <option value="other">其他变更</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">变更标题 *</label>
                  <input type="text" value={changeForm.title} onChange={(e) => setChangeForm({ ...changeForm, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="输入变更标题" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">变更描述</label>
                <textarea value={changeForm.description} onChange={(e) => setChangeForm({ ...changeForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} placeholder="详细描述变更内容..." />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">变更原因</label>
                <textarea value={changeForm.reason} onChange={(e) => setChangeForm({ ...changeForm, reason: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} placeholder="说明变更原因..." />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">影响评估</label>
                <textarea value={changeForm.impact} onChange={(e) => setChangeForm({ ...changeForm, impact: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} placeholder="评估变更可能带来的影响..." />
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={() => setShowChangeModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleCreateChange} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">提交申请</button>
            </div>
          </div>
        </div>
      )}

      {/* 项目验收模态框 */}
      {showAcceptanceModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between bg-gradient-to-r from-green-500 to-teal-500">
              <h3 className="text-lg font-semibold text-white">项目验收</h3>
              <button onClick={() => setShowAcceptanceModal(false)} className="text-white/80 hover:text-white"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-green-50 rounded-xl p-4 text-center">
                <ClipboardCheck size={48} className="mx-auto text-green-500 mb-2" />
                <p className="text-gray-700">确认项目已完成并进行验收</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">验收日期</label>
                <input type="date" value={acceptanceForm.acceptance_date} onChange={(e) => setAcceptanceForm({ ...acceptanceForm, acceptance_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">验收说明</label>
                <textarea value={acceptanceForm.acceptance_comment} onChange={(e) => setAcceptanceForm({ ...acceptanceForm, acceptance_comment: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={3} placeholder="验收意见或备注..." />
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={() => setShowAcceptanceModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleAcceptance} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">确认验收</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
