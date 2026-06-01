import React, { useState, useEffect, useRef } from 'react';
import { tasksAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { X, Calendar, Clock, Paperclip, MessageCircle, Send, Plus, Trash2, CheckCircle, AlertCircle, ChevronRight, User, Users, Tag, Flag, Edit2, Save, TrendingUp, ListChecks, History, UserPlus, FileText, Upload, Layers, Download, XCircle, GitBranch } from 'lucide-react';
import { organizationAPI } from '../../services/api';
import RichTextEditor from '../RichTextEditor';
import CollaboratorList from './CollaboratorList';

const actionLabels = {
    created: '创建任务',
    updated: '更新任务',
    assigned: '分配任务',
    status_changed: '更新状态',
    commented: '添加评论',
    attached: '上传附件',
    submitted: '提交成果',
    reviewed: '验收任务',
    progress_updated: '更新进度',
    progress_node_added: '添加进度节点',
    collaboration_requested: '申请协作',
    collaboration_approved: '审批协作',
    collaboration_rejected: '拒绝协作',
    priority_changed: '修改优先级',
    due_date_changed: '修改截止日期',
    tag_added: '添加标签',
    tag_removed: '移除标签',
    attachment_uploaded: '上传附件',
    attachment_deleted: '删除附件',
    description_updated: '更新描述',
    title_updated: '更新标题',
    collaborator_added: '添加协作人',
    collaborator_removed: '移除协作人'
};

// 标签名称本地化
const tagNameMap = {
    'Bug': '缺陷',
    'Feature': '功能',
    'Urgent': '紧急',
    'Enhancement': '优化',
    'Documentation': '文档'
};

export default function TaskDetailDrawer({ taskId, onClose, onUpdate }) {
    const { user, token } = useAuth();
    const [task, setTask] = useState(null);
    const [comments, setComments] = useState([]);
    const [attachments, setAttachments] = useState([]);
    const [logs, setLogs] = useState([]);
    const [activeTab, setActiveTab] = useState('progress'); // Default to progress tab
    const [newComment, setNewComment] = useState('');
    const [progress, setProgress] = useState(0);
    const [result, setResult] = useState('');
    const [loading, setLoading] = useState(true);
    const [collaborators, setCollaborators] = useState([]);
    const [allUsers, setAllUsers] = useState([]);
    const [allTags, setAllTags] = useState([]);
    const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);
    const [newSubtask, setNewSubtask] = useState({ title: '', assignee_id: '', due_date: '' });
    const [addingSubtask, setAddingSubtask] = useState(false);
    const [isAddingSubtask, setIsAddingSubtask] = useState(false);
    // 进度节点状态
    const [progressNodes, setProgressNodes] = useState([]);
    const [newProgressNode, setNewProgressNode] = useState('');
    const [addingProgressNode, setAddingProgressNode] = useState(false);
    const [progressNodeInput, setProgressNodeInput] = useState('');
    const [stageFiles, setStageFiles] = useState([]);
    // 编辑模式状态
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({ title: '', description: '', due_date: '', assignee_id: '', priority: 'medium' });
    const [savingEdit, setSavingEdit] = useState(false);

    useEffect(() => {
        if (taskId) loadTaskData();
    }, [taskId]);

    const loadTaskData = async () => {
        try {
            setLoading(true);
            const [taskRes, commentsRes, attachmentsRes, logsRes, progressNodesRes] = await Promise.all([
                tasksAPI.getOne(taskId),
                tasksAPI.getComments(taskId).catch(() => ({ data: { data: [] } })),
                tasksAPI.getAttachments(taskId).catch(() => ({ data: { data: [] } })),
                tasksAPI.getLogs(taskId).catch(() => ({ data: { data: [] } })),
                tasksAPI.getProgressNodes(taskId).catch(() => ({ data: { data: [] } }))
            ]);
            setTask(taskRes.data);
            setProgress(taskRes.data?.progress || 0);
            setComments(commentsRes.data?.data || []);
            setAttachments(attachmentsRes.data?.data || []);
            setLogs(logsRes.data?.data || []);
            setProgressNodes(progressNodesRes.data?.data || []);

            try {
                const [collabRes, usersRes] = await Promise.all([
                    tasksAPI.getCollaborators(taskId),
                    organizationAPI.getEmployees()
                ]);
                setCollaborators(collabRes.data?.data || []);
                setAllUsers(usersRes.data?.employees || usersRes.data?.data || []);
            } catch (e) {
                console.log('Collaborators load failed:', e.message);
            }
        } catch (e) {
            console.error('Load task error:', e);
            toast.error('加载任务详情失败');
        } finally {
            setLoading(false);
        }
        try {
            const tagsRes = await tasksAPI.getTags();
            setAllTags(tagsRes.data?.data || []);
        } catch (e) {
            console.error('Failed to load tags', e);
        }
    };

    const handleAddTag = async (tagId) => {
        try {
            await tasksAPI.addTagToTask(taskId, tagId);
            loadTaskData();
            toast.success('标签已添加');
            setIsTagMenuOpen(false);
        } catch (e) {
            toast.error('添加标签失败');
        }
    };

    const handleRemoveTag = async (tagId) => {
        try {
            await tasksAPI.removeTagFromTask(taskId, tagId);
            loadTaskData();
            toast.success('标签已移除');
        } catch (e) {
            toast.error('移除标签失败');
        }
    };

    const canEdit = () => {
        if (!task || !user) return false;
        return task.creator_id === user.id || task.assignee_id === user.id;
    };

    const handleEnterEditMode = () => {
        setEditForm({
            title: task.title || '',
            description: task.description || '',
            due_date: task.due_date ? task.due_date.split('T')[0] : '',
            assignee_id: task.assignee_id || '',
            priority: task.priority || 'medium'
        });
        setIsEditing(true);
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
        setEditForm({ title: '', description: '', due_date: '', assignee_id: '', priority: 'medium' });
    };

    const handleSaveEdit = async () => {
        if (!editForm.title.trim()) {
            toast.error('任务标题不能为空');
            return;
        }
        try {
            setSavingEdit(true);
            await tasksAPI.update(taskId, {
                title: editForm.title,
                description: editForm.description,
                due_date: editForm.due_date || null,
                assignee_id: editForm.assignee_id || null,
                priority: editForm.priority
            });
            toast.success('任务已更新');
            setIsEditing(false);
            loadTaskData();
            onUpdate?.();
        } catch (e) {
            console.error('Save edit error:', e);
            toast.error('保存失败: ' + (e.response?.data?.error || e.message));
        } finally {
            setSavingEdit(false);
        }
    };

    const handleAddComment = async () => {
        if (!newComment.trim()) return;
        try {
            await tasksAPI.addComment(taskId, newComment);
            setNewComment('');
            loadTaskData();
            toast.success('评论已添加');
        } catch (e) {
            toast.error('添加评论失败');
        }
    };

    const handleUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            await tasksAPI.uploadAttachment(taskId, file);
            loadTaskData();
            toast.success('附件上传成功');
        } catch (e) {
            toast.error('上传失败');
        }
    };

    const handleDeleteAttachment = async (attachId) => {
        if (!window.confirm('确定要删除这个附件吗？')) return;
        try {
            await tasksAPI.deleteAttachment(attachId);
            toast.success('附件已删除');
            loadTaskData();
            if (onUpdate) onUpdate();
        } catch (e) {
            console.error(e);
            toast.error('删除失败：' + (e.response?.data?.error || '未知错误'));
        }
    };

    // 进度更新 + 成果提交统一入口（100%时自动触发提交流程）
    const handleUpdateProgress = async () => {
        if (!progressNodeInput.trim()) {
            toast.error(progress === 100 ? '请填写最终成果说明' : '请填写本次进度说明');
            return;
        }
        try {
            const res = await tasksAPI.updateProgress(taskId, progress, progressNodeInput, stageFiles);
            setProgressNodeInput('');
            setStageFiles([]);
            loadTaskData();
            onUpdate?.();
            toast.success(res.data?.submitted ? '🎉 最终成果已提交，等待验收' : '✅ 阶段成果已保存');
        } catch (e) {
            console.error('Update progress error:', e);
            toast.error(e.response?.data?.error || '操作失败');
        }
    };

    const handleSubmit = async () => {
        if (!result.trim()) {
            toast.error('请填写任务成果描述');
            return;
        }
        try {
            await tasksAPI.submit(taskId, result);
            loadTaskData();
            onUpdate?.();
            toast.success('成果已提交，等待验收');
        } catch (e) {
            toast.error('提交失败');
        }
    };

    const handleCreateSubtask = async (e) => {
        e.preventDefault();
        if (!newSubtask.title.trim()) return;
        try {
            setAddingSubtask(true);
            await tasksAPI.createSubtask(taskId, newSubtask);
            setNewSubtask({ title: '', assignee_id: '', due_date: '' });
            setIsAddingSubtask(false);
            toast.success('子任务创建成功');
            loadTaskData();
            onUpdate?.();
        } catch (e) {
            toast.error('创建失败: ' + (e.response?.data?.error || e.message));
        } finally {
            setAddingSubtask(false);
        }
    };

    const handleReview = async (approved) => {
        try {
            const comment = approved ? '' : prompt('请输入驳回原因：');
            if (!approved && comment === null) return;
            await tasksAPI.review(taskId, approved, comment);
            loadTaskData();
            onUpdate?.();
            toast.success(approved ? '验收通过' : '已驳回');
        } catch (e) {
            toast.error('验收操作失败');
        }
    };

    const formatTime = (d) => new Date(d).toLocaleString('zh-CN');

    const handleAddProgressNode = async () => {
        if (!newProgressNode.trim()) return;
        try {
            setAddingProgressNode(true);
            await tasksAPI.addProgressNode(taskId, newProgressNode);
            setNewProgressNode('');
            loadTaskData();
            toast.success('进度节点已添加');
        } catch (e) {
            toast.error('添加失败');
        } finally {
            setAddingProgressNode(false);
        }
    };

    if (!taskId) return null;

    // ======== 右侧Tab配置 ========
    const rightTabs = [
        { id: 'progress', label: '进度', icon: TrendingUp },
        { id: 'comments', label: '评论', icon: MessageCircle, count: comments.length },
        { id: 'collaborators', label: '协作', icon: Users, count: collaborators.length },
        { id: 'logs', label: '日志', icon: History, count: logs.length }
    ];

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-2 lg:p-4">
            <div className="w-full max-w-6xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col h-[80vh] animate-fade-in">
                {/* Header */}
                <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-4 flex items-start justify-between flex-shrink-0">
                    {task && (
                        <div className="flex-1 min-w-0 pr-8">
                            <div className="flex items-center gap-3 mb-2">
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${task.status === 'completed' ? 'bg-green-400/20 text-green-100' :
                                    task.status === 'in_progress' ? 'bg-white/20 text-white' :
                                        task.status === 'submitted' ? 'bg-blue-400/20 text-blue-100' :
                                            'bg-white/10 text-white/80'
                                    }`}>
                                    {task.status === 'completed' ? '已完成' : task.status === 'in_progress' ? '进行中' : task.status === 'submitted' ? '待验收' : '待开始'}
                                </span>
                                {task.task_code && <span className="text-xs text-white/60 font-mono">{task.task_code}</span>}
                            </div>
                            <h2 className="text-xl font-bold text-white leading-tight">{task.title}</h2>
                        </div>
                    )}
                    <div className="flex items-center gap-2">
                        {canEdit() && (
                            <button
                                onClick={() => isEditing ? handleCancelEdit() : handleEnterEditMode()}
                                className={`p-2 rounded-full transition-all ${isEditing ? 'bg-red-400/30 text-white hover:bg-red-400/50' : 'bg-white/20 text-white hover:bg-white/30'}`}
                                title={isEditing ? "取消编辑" : "编辑任务"}
                            >
                                {isEditing ? <X size={20} /> : <Edit2 size={18} />}
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="p-2 bg-white/20 text-white hover:bg-white/30 rounded-full transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-4 border-purple-500 border-t-transparent"></div>
                    </div>
                ) : task ? (
                    <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                        {/* ===== 左栏：工作区（描述 + 附件）===== */}
                        <div className="lg:w-1/2 overflow-y-auto h-full lg:border-r border-gray-100">
                            <div className="p-4 lg:p-6 space-y-6">
                                {/* 1. 任务详情卡片 */}
                                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                                    <div className="bg-gray-50/50 px-4 py-3 border-b border-gray-100 flex items-center gap-2">
                                        <div className="p-1.5 bg-blue-100 text-blue-600 rounded-lg">
                                            <FileText size={16} />
                                        </div>
                                        <h3 className="text-sm font-bold text-gray-800">任务详情</h3>
                                    </div>

                                    <div className="p-4 lg:p-6">
                                        {isEditing ? (
                                            /* 编辑表单 */
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">任务标题</label>
                                                    <input
                                                        type="text"
                                                        value={editForm.title}
                                                        onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                                                        placeholder="请输入任务标题"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">任务描述</label>
                                                    <textarea
                                                        value={editForm.description}
                                                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                                        rows={15}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                                                        placeholder="请输入任务描述..."
                                                    />
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">截止日期</label>
                                                        <input
                                                            type="date"
                                                            value={editForm.due_date}
                                                            onChange={(e) => setEditForm({ ...editForm, due_date: e.target.value })}
                                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">优先级</label>
                                                        <select
                                                            value={editForm.priority}
                                                            onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                                                        >
                                                            <option value="low">低</option>
                                                            <option value="medium">中</option>
                                                            <option value="high">高</option>
                                                            <option value="urgent">紧急</option>
                                                        </select>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">负责人</label>
                                                    <select
                                                        value={editForm.assignee_id}
                                                        onChange={(e) => setEditForm({ ...editForm, assignee_id: e.target.value })}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                                                    >
                                                        <option value="">-- 未分配 --</option>
                                                        {allUsers.map(u => (
                                                            <option key={u.id} value={u.id}>{u.display_name || u.name}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={handleSaveEdit}
                                                        disabled={savingEdit}
                                                        className="flex-1 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                                                    >
                                                        <Save size={16} />
                                                        {savingEdit ? '保存中...' : '保存修改'}
                                                    </button>
                                                    <button
                                                        onClick={handleCancelEdit}
                                                        className="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                                                    >
                                                        取消
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            /* 查看模式 */
                                            <div className="space-y-6">
                                                {/* 任务描述 */}
                                                <div>
                                                    <div className="flex items-center gap-2 text-xs font-medium text-gray-500 mb-2">
                                                        <FileText size={14} />
                                                        <span>任务描述</span>
                                                    </div>
                                                    <div className={`leading-relaxed ${!task.description ? 'text-gray-400 italic text-sm' : 'text-gray-700'}`}>
                                                        {task.description ? (
                                                            <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: task.description }} />
                                                        ) : (
                                                            <p>暂无任务描述</p>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* 元数据条 */}
                                                <div className="flex flex-wrap gap-2">
                                                    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${task.priority === 'urgent' ? 'bg-gradient-to-r from-red-500 to-pink-500 text-white' :
                                                        task.priority === 'high' ? 'bg-gradient-to-r from-orange-400 to-amber-400 text-white' :
                                                            task.priority === 'medium' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                                                'bg-gray-100 text-gray-600 border border-gray-200'
                                                        }`}>
                                                        <Flag size={12} />
                                                        {task.priority === 'urgent' ? '🔥 紧急' : task.priority === 'high' ? '高优先' : task.priority === 'medium' ? '中' : '低'}
                                                    </div>

                                                    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border ${task.due_date && new Date(task.due_date) < new Date() && task.status !== 'completed'
                                                        ? 'bg-red-50 text-red-700 border-red-200'
                                                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                        }`}>
                                                        <Calendar size={12} />
                                                        {task.due_date ? new Date(task.due_date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }) : '无截止日期'}
                                                    </div>

                                                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-purple-50 text-purple-700 border border-purple-200">
                                                        {task.assignee_id ? (
                                                            <>
                                                                <div className="w-5 h-5 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center text-[10px] font-bold">
                                                                    {task.assignee_name?.charAt(0) || 'U'}
                                                                </div>
                                                                <span>{task.assignee_name}</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <User size={12} className="text-gray-400" />
                                                                <span className="text-gray-400">未分配</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* 子任务 section */}
                                        <div className="mt-6 pt-6 border-t border-gray-100">
                                            <div className="flex items-center justify-between mb-4">
                                                <div className="flex items-center gap-2">
                                                    <GitBranch size={14} className="text-gray-500" />
                                                    <span className="text-xs font-semibold text-gray-700">子任务</span>
                                                    <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full text-[10px] font-medium">
                                                        {task.subtasks?.length || 0}
                                                    </span>
                                                </div>
                                                <button
                                                    onClick={() => setIsAddingSubtask(!isAddingSubtask)}
                                                    className="p-1 hover:bg-purple-100 text-purple-600 rounded transition-colors"
                                                    title="添加子任务"
                                                >
                                                    {isAddingSubtask ? <X size={14} /> : <Plus size={14} />}
                                                </button>
                                            </div>

                                            {isAddingSubtask && (
                                                <div className="mb-4 p-3 bg-purple-50/50 rounded-xl border border-purple-100 animate-fade-in">
                                                    <form onSubmit={handleCreateSubtask} className="space-y-3">
                                                        <input
                                                            type="text"
                                                            value={newSubtask.title}
                                                            onChange={(e) => setNewSubtask({ ...newSubtask, title: e.target.value })}
                                                            placeholder="输入子任务标题..."
                                                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 text-xs outline-none"
                                                            autoFocus
                                                        />
                                                        <div className="flex gap-2">
                                                            <select
                                                                value={newSubtask.assignee_id}
                                                                onChange={(e) => setNewSubtask({ ...newSubtask, assignee_id: e.target.value })}
                                                                className="flex-1 px-2 py-1.5 bg-white border border-gray-200 rounded text-[10px]"
                                                            >
                                                                <option value="">负责人</option>
                                                                {allUsers.map(u => (
                                                                    <option key={u.id} value={u.id}>{u.real_name || u.username}</option>
                                                                ))}
                                                            </select>
                                                            <input
                                                                type="date"
                                                                value={newSubtask.due_date}
                                                                onChange={(e) => setNewSubtask({ ...newSubtask, due_date: e.target.value })}
                                                                className="flex-1 px-2 py-1.5 bg-white border border-gray-200 rounded text-[10px]"
                                                            />
                                                            <button
                                                                type="submit"
                                                                disabled={!newSubtask.title.trim() || addingSubtask}
                                                                className="px-3 bg-purple-600 text-white rounded text-[10px] font-bold hover:bg-purple-700 disabled:opacity-50"
                                                            >
                                                                添加
                                                            </button>
                                                        </div>
                                                    </form>
                                                </div>
                                            )}

                                            <div className="space-y-2">
                                                {(!task.subtasks || task.subtasks.length === 0) ? (
                                                    <p className="text-gray-400 text-center py-2 text-[10px] italic">暂无子任务</p>
                                                ) : (
                                                    task.subtasks.map(sub => (
                                                        <div key={sub.id} className="flex items-center gap-2 p-2 bg-white border border-gray-100 rounded-lg hover:border-purple-200 transition-colors">
                                                            <div className={`p-1 rounded ${STATUS_CONFIG[sub.status]?.bg || 'bg-gray-100'} ${STATUS_CONFIG[sub.status]?.color || 'text-gray-400'}`}>
                                                                <Circle size={10} />
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <div className="text-xs text-gray-700 truncate">{sub.title}</div>
                                                                {sub.assignee_name && (
                                                                    <div className="text-[9px] text-gray-400">{sub.assignee_name}</div>
                                                                )}
                                                            </div>
                                                            <div className="text-[10px] font-bold text-purple-600">{sub.progress}%</div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>

                                        {/* 任务附件 - 始终显示在任务详情下方 */}
                                        <div className="mt-6 pt-6 border-t border-gray-100">
                                            <div className="flex items-center gap-2 mb-3">
                                                <Paperclip size={14} className="text-gray-500" />
                                                <span className="text-xs font-semibold text-gray-700">任务附件</span>
                                                <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full text-[10px] font-medium">
                                                    {attachments.filter(a => a.stage_type === 'task' || !a.stage_type).length}
                                                </span>
                                            </div>
                                            <div className="space-y-3">
                                                {attachments.filter(a => a.stage_type === 'task' || !a.stage_type).length === 0 ? (
                                                    <p className="text-gray-400 text-center py-4 text-xs bg-gray-50 rounded-lg border border-dashed border-gray-200">
                                                        暂无任务附件
                                                    </p>
                                                ) : attachments.filter(a => a.stage_type === 'task' || !a.stage_type).map(a => {
                                                    const ext = a.file_name.split('.').pop().toLowerCase();
                                                    let iconColor = 'text-gray-400';
                                                    let iconBg = 'bg-gray-50';
                                                    if (['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(ext)) { iconColor = 'text-purple-500'; iconBg = 'bg-purple-50'; }
                                                    else if (['pdf'].includes(ext)) { iconColor = 'text-red-500'; iconBg = 'bg-red-50'; }
                                                    else if (['doc', 'docx'].includes(ext)) { iconColor = 'text-blue-500'; iconBg = 'bg-blue-50'; }
                                                    else if (['xls', 'xlsx', 'csv'].includes(ext)) { iconColor = 'text-green-500'; iconBg = 'bg-green-50'; }
                                                    else if (['ppt', 'pptx'].includes(ext)) { iconColor = 'text-orange-500'; iconBg = 'bg-orange-50'; }
                                                    else if (['zip', 'rar', '7z'].includes(ext)) { iconColor = 'text-yellow-600'; iconBg = 'bg-yellow-50'; }

                                                    return (
                                                        <div key={a.id} className="group flex items-center p-3 rounded-xl border border-gray-100 bg-white hover:border-purple-200 hover:shadow-sm hover:bg-purple-50/10 transition-all duration-200">
                                                            {/* Icon Box */}
                                                            <div className={`w-10 h-10 rounded-lg ${iconBg} flex items-center justify-center mr-3 flex-shrink-0`}>
                                                                <FileText size={20} className={iconColor} />
                                                            </div>

                                                            {/* Content */}
                                                            <div className="flex-1 min-w-0 mr-3">
                                                                <div className="flex items-center justify-between mb-1">
                                                                    <span className="text-sm font-medium text-gray-700 truncate" title={a.file_name}>
                                                                        {a.file_name}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-[10px] text-gray-400">
                                                                        {a.file_size ? (a.file_size / 1024).toFixed(1) + ' KB' : ''}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {/* Actions */}
                                                            <a
                                                                href={`/api/tasks/attachments/${a.id}/download?token=${token}`}
                                                                download
                                                                className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:bg-purple-100 hover:text-purple-600 transition-colors opacity-0 group-hover:opacity-100"
                                                                title="下载文件"
                                                            >
                                                                <Download size={16} />
                                                            </a>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* 2. 成果信息卡片 */}
                                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                                    <div className="bg-gray-50/50 px-4 py-3 border-b border-gray-100 flex items-center gap-2">
                                        <div className="p-1.5 bg-purple-100 text-purple-600 rounded-lg">
                                            <Layers size={16} />
                                        </div>
                                        <h3 className="text-sm font-bold text-gray-800">成果信息</h3>
                                    </div>
                                    <div className="p-4 lg:p-6">
                                        <div className="flex items-center gap-2 mb-4">
                                            <Paperclip size={14} className="text-gray-500" />
                                            <span className="text-xs font-semibold text-gray-700">阶段附件</span>
                                            <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full text-[10px] font-medium">
                                                {attachments.filter(a => a.stage_type === 'stage' || a.stage_type === 'final').length}
                                            </span>
                                        </div>
                                        <div className="space-y-3">
                                            {attachments.filter(a => a.stage_type === 'stage' || a.stage_type === 'final').length === 0 ? (
                                                <p className="text-gray-400 text-center py-4 text-xs bg-gray-50 rounded-lg border border-dashed border-gray-200">
                                                    暂无阶段成果附件
                                                </p>
                                            ) : attachments
                                                .filter(a => a.stage_type === 'stage' || a.stage_type === 'final')
                                                .sort((a, b) => {
                                                    // Final results first, then by ID desc (newest first assuming ID increments)
                                                    if (a.stage_type === 'final' && b.stage_type !== 'final') return -1;
                                                    if (a.stage_type !== 'final' && b.stage_type === 'final') return 1;
                                                    return b.id - a.id;
                                                })
                                                .map(a => {
                                                    const stageName = a.progress_content ? (a.progress_content.match(/^\[(.*?)\]/)?.[1] || '') : '';
                                                    const ext = a.file_name.split('.').pop().toLowerCase();
                                                    let iconColor = 'text-gray-400';
                                                    let iconBg = 'bg-gray-50';
                                                    if (['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(ext)) { iconColor = 'text-purple-500'; iconBg = 'bg-purple-50'; }
                                                    else if (['pdf'].includes(ext)) { iconColor = 'text-red-500'; iconBg = 'bg-red-50'; }
                                                    else if (['doc', 'docx'].includes(ext)) { iconColor = 'text-blue-500'; iconBg = 'bg-blue-50'; }
                                                    else if (['xls', 'xlsx', 'csv'].includes(ext)) { iconColor = 'text-green-500'; iconBg = 'bg-green-50'; }
                                                    else if (['ppt', 'pptx'].includes(ext)) { iconColor = 'text-orange-500'; iconBg = 'bg-orange-50'; }
                                                    else if (['zip', 'rar', '7z'].includes(ext)) { iconColor = 'text-yellow-600'; iconBg = 'bg-yellow-50'; }

                                                    return (
                                                        <div key={a.id} className="group flex items-center p-3 rounded-xl border border-gray-100 bg-white hover:border-purple-200 hover:shadow-sm hover:bg-purple-50/10 transition-all duration-200">
                                                            {/* Icon Box */}
                                                            <div className={`w-10 h-10 rounded-lg ${iconBg} flex items-center justify-center mr-3 flex-shrink-0`}>
                                                                <FileText size={20} className={iconColor} />
                                                            </div>

                                                            {/* Content */}
                                                            <div className="flex-1 min-w-0 mr-3">
                                                                <div className="flex items-center justify-between mb-1">
                                                                    <span className="text-sm font-medium text-gray-700 truncate" title={a.file_name}>
                                                                        {a.file_name}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-2">
                                                                    {a.stage_type === 'final' ? (
                                                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-gradient-to-r from-yellow-500 to-amber-500 text-white text-[10px] rounded leading-none font-bold shadow-sm">
                                                                            <span>🏆</span>
                                                                            <span>最终成果</span>
                                                                        </span>
                                                                    ) : (
                                                                        stageName && (
                                                                            <span className="inline-flex items-center px-1.5 py-0.5 bg-gray-100 text-gray-500 text-[10px] rounded leading-none border border-gray-200">
                                                                                {stageName}
                                                                            </span>
                                                                        )
                                                                    )}
                                                                    <span className="text-[10px] text-gray-400">
                                                                        {a.file_size ? (a.file_size / 1024).toFixed(1) + ' KB' : ''}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {/* Actions */}
                                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                <a
                                                                    href={`/api/tasks/attachments/${a.id}/download?token=${token}`}
                                                                    download
                                                                    className="w-7 h-7 flex items-center justify-center rounded-full text-gray-400 hover:bg-purple-100 hover:text-purple-600 transition-colors"
                                                                    title="下载文件"
                                                                >
                                                                    <Download size={14} />
                                                                </a>
                                                                {/* 只有未提交状态下，或者是上传者本人/管理员才能删除 */}
                                                                {((task?.status !== 'submitted' && task?.status !== 'completed') && (user?.id === a.uploaded_by || user?.role === 'admin')) && (
                                                                    <button
                                                                        onClick={() => handleDeleteAttachment(a.id)}
                                                                        className="w-7 h-7 flex items-center justify-center rounded-full text-gray-400 hover:bg-red-100 hover:text-red-500 transition-colors"
                                                                        title="删除附件"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                    </div>
                                </div>
                            </div>




                        </div>

                        {/* ===== 右栏：活动中心（进度 + 评论 + 协作 + 日志）===== */}
                        <div className="lg:w-1/2 overflow-hidden flex flex-col bg-gray-50/50">
                            {/* 验收操作区 (Pinned Top) - 仅提交状态显示 */}
                            {task?.status === 'submitted' && (
                                <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-100 p-4 shrink-0">
                                    <div className="flex items-start gap-3">
                                        <div className="p-2 bg-amber-100 text-amber-600 rounded-lg shrink-0">
                                            <AlertCircle size={20} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h3 className="text-sm font-bold text-gray-800 mb-1">任务待验收</h3>
                                            <div className="text-xs text-gray-600 mb-3 leading-relaxed line-clamp-2">
                                                {task.result ? '执行者已提交最终成果，请审核。' : '任务已提交，等待您的验收。'}
                                            </div>

                                            {/* Only Creator can review */}
                                            {task?.creator_id === user?.id ? (
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => handleReview(true)}
                                                        className="flex-1 py-2 bg-green-500 text-white text-xs font-medium rounded-lg hover:bg-green-600 transition-colors shadow-sm flex items-center justify-center gap-1"
                                                    >
                                                        <CheckCircle size={14} />
                                                        通过
                                                    </button>
                                                    <button
                                                        onClick={() => handleReview(false)}
                                                        className="flex-1 py-2 bg-white text-red-500 text-xs font-medium rounded-lg border border-red-200 hover:bg-red-50 transition-colors flex items-center justify-center gap-1"
                                                    >
                                                        <XCircle size={14} />
                                                        驳回
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="text-xs text-amber-600 font-medium bg-amber-100/50 px-2 py-1.5 rounded inline-block">
                                                    等待发起人验收
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                            {/* Tab 切换 */}
                            <div className="flex bg-white border-b border-gray-100 px-2 py-2 gap-1 flex-shrink-0">
                                {rightTabs.map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`flex-1 py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 text-sm font-medium transition-all ${activeTab === tab.id
                                            ? 'bg-purple-100 text-purple-700'
                                            : 'text-gray-500 hover:bg-gray-100'
                                            }`}
                                    >
                                        <tab.icon size={14} />
                                        <span className="hidden sm:inline">{tab.label}</span>
                                        {tab.count > 0 && (
                                            <span className={`text-[10px] px-1.5 rounded ${activeTab === tab.id ? 'bg-purple-200' : 'bg-gray-200'}`}>
                                                {tab.count}
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>

                            {/* Tab 内容区 */}
                            <div className="flex-1 overflow-y-auto p-4">
                                {/* 进度 Tab */}
                                {activeTab === 'progress' && (
                                    <div className="space-y-4">
                                        {/* 进度控制卡片 - 可点击式 */}
                                        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
                                            <div className="flex justify-between items-center mb-4">
                                                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                                    <TrendingUp size={16} className="text-purple-500" />
                                                    任务进度
                                                </h3>
                                                <span className="text-2xl font-bold text-purple-600">{progress}%</span>
                                            </div>

                                            {/* 已提交/已完成状态：只读 */}
                                            {(task?.status === 'submitted' || task?.status === 'completed') ? (
                                                <div>
                                                    <div className="h-4 bg-gray-100 rounded-full overflow-hidden mb-3">
                                                        <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full" style={{ width: `${progress}%` }} />
                                                    </div>
                                                    <div className={`text-center py-2.5 rounded-lg text-sm font-medium ${task?.status === 'completed' ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'
                                                        }`}>
                                                        {task?.status === 'completed' ? '✅ 任务已完成' : '⏳ 等待验收中'}
                                                    </div>
                                                </div>
                                            ) : (
                                                /* 进行中：可编辑 */
                                                <>
                                                    <div className="relative mb-6">
                                                        {/* 进度条轨道 - 可点击 */}
                                                        <div
                                                            className="h-4 bg-gray-100 rounded-full overflow-hidden cursor-pointer relative group"
                                                            onClick={(e) => {
                                                                const rect = e.currentTarget.getBoundingClientRect();
                                                                const clickX = e.clientX - rect.left;
                                                                const percentage = Math.round((clickX / rect.width) * 100 / 5) * 5;
                                                                setProgress(Math.max(0, Math.min(100, percentage)));
                                                            }}
                                                        >
                                                            {/* 已完成进度 */}
                                                            <div
                                                                className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full transition-all duration-300"
                                                                style={{ width: `${progress}%` }}
                                                            />
                                                            {/* Hover 提示 */}
                                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors rounded-full" />
                                                        </div>

                                                        {/* 阶段刻度标记 */}
                                                        <div className="absolute -bottom-5 left-0 right-0 flex justify-between text-[10px] text-gray-400">
                                                            {[0, 25, 50, 75, 100].map((stage) => (
                                                                <button
                                                                    key={stage}
                                                                    onClick={() => setProgress(stage)}
                                                                    className={`relative flex flex-col items-center cursor-pointer group/stage transition-all ${progress === stage ? 'text-purple-600 font-bold' : 'hover:text-purple-500'
                                                                        }`}
                                                                    style={{ left: stage === 0 ? '0%' : stage === 100 ? '0%' : 'auto' }}
                                                                >
                                                                    {/* 刻度点 */}
                                                                    <div
                                                                        className={`absolute -top-[25px] w-2.5 h-2.5 rounded-full border-2 border-white shadow-sm transition-all ${progress >= stage
                                                                            ? 'bg-gradient-to-r from-purple-500 to-pink-500'
                                                                            : 'bg-gray-300 group-hover/stage:bg-purple-300'
                                                                            }`}
                                                                    />
                                                                    <span className="mt-1">{stage}%</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    {/* 快捷进度按钮 */}
                                                    {/* 快捷进度按钮已移除 */}

                                                    <textarea
                                                        value={progressNodeInput}
                                                        onChange={(e) => setProgressNodeInput(e.target.value)}
                                                        placeholder={progress === 100
                                                            ? '📝 填写最终成果说明（提交后将进入验收流程）'
                                                            : `📝 更新说明: 进度从 ${task?.progress || 0}% → ${progress}%`}
                                                        rows={2}
                                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 resize-none"
                                                    />

                                                    {/* 阶段附件上传 */}
                                                    {/* 操作区：上传 + 提交 (一行显示) */}
                                                    <div className="mt-3">
                                                        <div className="flex gap-2 h-10">
                                                            <label className="flex-1 flex items-center justify-center gap-2 px-3 bg-white border border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 hover:border-purple-300 transition-colors h-full">
                                                                <Upload size={14} className="text-gray-400" />
                                                                <span className="text-xs text-gray-500 truncate">
                                                                    {stageFiles.length > 0
                                                                        ? `已选 ${stageFiles.length} 个文件`
                                                                        : progress === 100 ? '上传最终成果 (可选)' : '上传阶段附件 (可选)'}
                                                                </span>
                                                                <input
                                                                    type="file"
                                                                    multiple
                                                                    className="hidden"
                                                                    onChange={(e) => setStageFiles(Array.from(e.target.files || []))}
                                                                />
                                                            </label>

                                                            <button
                                                                onClick={handleUpdateProgress}
                                                                disabled={!progressNodeInput.trim()}
                                                                className={`px-6 h-full text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed ${progress === 100
                                                                    ? 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700'
                                                                    : 'bg-purple-600 hover:bg-purple-700'
                                                                    }`}
                                                            >
                                                                <Save size={14} className="mr-1.5" />
                                                                {progress === 100 ? '提交成果' : '保存进度'}
                                                            </button>
                                                        </div>

                                                        {/* 已选文件预览 */}
                                                        {stageFiles.length > 0 && (
                                                            <div className="mt-2 flex flex-wrap gap-1 mb-2">
                                                                {stageFiles.map((f, idx) => (
                                                                    <span key={idx} className="inline-flex items-center px-2 py-0.5 bg-purple-50 text-purple-700 text-[10px] rounded-full">
                                                                        {f.name.length > 15 ? f.name.substring(0, 12) + '...' : f.name}
                                                                        <button onClick={() => setStageFiles(stageFiles.filter((_, i) => i !== idx))} className="ml-1 hover:text-red-500">
                                                                            <X size={10} />
                                                                        </button>
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        {/* 进度时间轴 */}
                                        <div>
                                            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                                                <ListChecks size={14} className="text-purple-500" />
                                                进度记录
                                            </h4>
                                            <div className="relative ml-2 space-y-3">
                                                <div className="absolute left-0 top-2 bottom-2 w-0.5 bg-gradient-to-b from-purple-400 to-gray-200 rounded-full"></div>
                                                {(progressNodes || []).length === 0 ? (
                                                    <p className="pl-6 text-gray-400 text-sm italic">暂无进度记录</p>
                                                ) : (
                                                    (progressNodes || []).slice().reverse().map((node, idx) => (
                                                        <div key={node.id} className="relative pl-6">
                                                            <div className={`absolute left-0 top-1.5 -translate-x-1/2 ${idx === 0 ? 'w-3 h-3 bg-purple-500 ring-2 ring-purple-100' : 'w-2 h-2 bg-gray-300'} rounded-full`}></div>
                                                            <div className="bg-white p-3 rounded-lg border border-gray-100 shadow-sm">
                                                                <span className="text-[10px] text-gray-400">
                                                                    {new Date(node.created_at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                                </span>
                                                                <p className="text-gray-700 text-sm mt-1">{node.content}</p>
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* 评论 Tab */}
                                {activeTab === 'comments' && (
                                    <div className="space-y-4">
                                        <div className="space-y-3 max-h-[400px] overflow-y-auto">
                                            {comments.length === 0 ? (
                                                <div className="text-center py-8 text-gray-400">
                                                    <MessageCircle size={32} className="mx-auto mb-2 opacity-50" />
                                                    <p className="text-sm">暂无评论</p>
                                                </div>
                                            ) : comments.map(c => (
                                                <div key={c.id} className="flex gap-2">
                                                    <img src={c.avatar || `https://ui-avatars.com/api/?name=${c.user_name}&background=random`} alt="" className="w-8 h-8 rounded-full mt-1" />
                                                    <div className="flex-1">
                                                        <div className="flex items-baseline justify-between mb-1">
                                                            <span className="font-medium text-gray-800 text-sm">{c.user_name}</span>
                                                            <span className="text-xs text-gray-400">{formatTime(c.created_at)}</span>
                                                        </div>
                                                        <div className="bg-white p-3 rounded-lg border border-gray-100 text-sm text-gray-700">
                                                            {c.content}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="relative">
                                            <input
                                                type="text"
                                                value={newComment}
                                                onChange={(e) => setNewComment(e.target.value)}
                                                placeholder="写下您的评论..."
                                                className="w-full pl-4 pr-12 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm"
                                                onKeyPress={(e) => e.key === 'Enter' && handleAddComment()}
                                            />
                                            <button
                                                onClick={handleAddComment}
                                                disabled={!newComment.trim()}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:bg-gray-300 transition-colors"
                                            >
                                                <Send size={14} />
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* 协作 Tab */}
                                {activeTab === 'collaborators' && (
                                    <CollaboratorList
                                        task={task}
                                        collaborators={collaborators}
                                        allUsers={allUsers}
                                        onUpdate={loadTaskData}
                                    />
                                )}

                                {/* 日志 Tab */}
                                {activeTab === 'logs' && (
                                    <div className="space-y-3">
                                        {logs.length === 0 ? (
                                            <p className="text-gray-400 text-sm italic text-center py-4">暂无操作记录</p>
                                        ) : logs.map((l, i) => (
                                            <div key={l.id} className="flex items-start gap-3">
                                                <div className={`mt-1.5 w-2 h-2 rounded-full ${i === 0 ? 'bg-purple-500' : 'bg-gray-300'}`}></div>
                                                <div className="flex-1">
                                                    <div className="text-sm">
                                                        <span className="font-medium text-gray-800">{l.user_name}</span>
                                                        <span className="text-gray-500 mx-1">{actionLabels[l.action] || l.action}</span>
                                                        {l.new_value && <span className="font-medium text-gray-900 bg-gray-100 px-1.5 rounded">{l.new_value}</span>}
                                                    </div>
                                                    <span className="text-[10px] text-gray-400">{formatTime(l.created_at)}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex items-center justify-center text-gray-400">任务不存在</div>
                )
                }
            </div >
        </div >
    );
}
