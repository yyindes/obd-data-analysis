/**
 * TaskDetail.jsx - 任务详情独立页面
 * 支持 URL 直接访问和分享: /tasks/:id
 */

import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { tasksAPI, organizationAPI, workflowAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import toast from 'react-hot-toast';
import {
    CheckSquare, AlertCircle, Play, CheckCircle, Edit3, XCircle, Share2,
    FileText, Target, Award, MessageSquare, Activity
} from 'lucide-react';

import PageHeader from '../components/common/PageHeader';
import { STATUS_CONFIG, PRIORITY_CONFIG, ACTION_LABELS } from '../constants/task';

// Sub-components
import TaskSidebar from '../components/task-detail/TaskSidebar';
import TaskInfo from '../components/task-detail/TaskInfo';
import TaskEditForm from '../components/task-detail/TaskEditForm';
import TaskProgress from '../components/task-detail/TaskProgress';
import TaskReview from '../components/task-detail/TaskReview';
import TaskComments from '../components/task-detail/TaskComments';
import TaskLogs from '../components/task-detail/TaskLogs';
import TaskWatcher from '../components/TaskWatcher';
import TaskDistributeModal from '../components/task-detail/TaskDistributeModal';

export default function TaskDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user, token } = useAuth();
    const { confirm } = useConfirm();

    const [task, setTask] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('detail');

    // Sub-data
    const [comments, setComments] = useState([]);
    const [attachments, setAttachments] = useState([]);
    const [logs, setLogs] = useState([]);
    const [progressNodes, setProgressNodes] = useState([]);
    const [collaborators, setCollaborators] = useState([]);
    const [taskWorkflows, setTaskWorkflows] = useState([]);
    const [allUsers, setAllUsers] = useState([]);
    const [allTags, setAllTags] = useState([]);
    const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);

    // Distribute Mode
    const [isDistributeModalOpen, setIsDistributeModalOpen] = useState(false);
    const [isDistributing, setIsDistributing] = useState(false);

    // Edit mode states
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({ title: '', description: '', due_date: '', assignee_id: '', priority: 'medium' });
    const [savingEdit, setSavingEdit] = useState(false);

    // Input states
    const [newComment, setNewComment] = useState('');
    const [newProgress, setNewProgress] = useState(0);
    const [newProgressNode, setNewProgressNode] = useState('');
    const [progressNodeInput, setProgressNodeInput] = useState('');
    const [stageFiles, setStageFiles] = useState([]);
    const [submitResult, setSubmitResult] = useState('');
    const [reviewComment, setReviewComment] = useState('');
    const [reviewScore, setReviewScore] = useState(5);

    useEffect(() => {
        if (id) loadTaskData();
    }, [id]);

    const loadTaskData = async () => {
        try {
            setLoading(true);
            const [taskRes, commentsRes, attachmentsRes, logsRes, nodesRes, collabRes, workflowRes] = await Promise.all([
                tasksAPI.getOne(id),
                tasksAPI.getComments(id),
                tasksAPI.getAttachments(id),
                tasksAPI.getLogs(id),
                tasksAPI.getProgressNodes(id),
                tasksAPI.getCollaborators(id),
                tasksAPI.getWorkflow(id).catch(() => ({ data: { data: [] } }))
            ]);
            setTask(taskRes.data);
            setComments(commentsRes.data?.data || []);
            setAttachments(attachmentsRes.data?.data || []);
            setLogs(logsRes.data?.data || []);
            setProgressNodes(nodesRes.data?.data || []);
            setCollaborators(collabRes.data?.data || []);
            setTaskWorkflows(workflowRes.data?.data || []);
            setNewProgress(taskRes.data?.progress || 0);

            // Fetch all users for assignee dropdown
            try {
                const usersRes = await organizationAPI.getEmployees();
                setAllUsers(usersRes.data?.employees || usersRes.data?.data || []);
            } catch (e) {
                console.log('Users load failed:', e.message);
            }
            // Fetch all tags
            try {
                const tagsRes = await tasksAPI.getTags();
                setAllTags(tagsRes.data?.data || []);
            } catch (e) {
                console.log('Tags load failed:', e.message);
            }
        } catch (error) {
            console.error('Load task error:', error);
            toast.error('加载任务失败');
        } finally {
            setLoading(false);
        }
    };

    const handleAddComment = async (content) => {
        const text = typeof content === 'string' ? content : newComment;
        if (!text.trim()) return;
        try {
            await tasksAPI.addComment(id, text);
            setNewComment('');
            loadTaskData();
            toast.success('评论已添加');
        } catch (error) {
            toast.error('添加评论失败');
        }
    };

    const handleAddTag = async (tagId) => {
        try {
            await tasksAPI.addTagToTask(id, tagId);
            loadTaskData();
            toast.success('标签已添加');
            setIsTagMenuOpen(false);
        } catch (e) {
            toast.error('添加标签失败');
        }
    };

    const handleRemoveTag = async (tagId) => {
        try {
            await tasksAPI.removeTagFromTask(id, tagId);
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
        setActiveTab('detail');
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
            await tasksAPI.update(id, {
                title: editForm.title,
                description: editForm.description,
                due_date: editForm.due_date || null,
                assignee_id: editForm.assignee_id || null,
                priority: editForm.priority
            });
            toast.success('任务已更新');
            setIsEditing(false);
            loadTaskData();
        } catch (e) {
            console.error('Save edit error:', e);
            toast.error('保存失败: ' + (e.response?.data?.error || e.message));
        } finally {
            setSavingEdit(false);
        }
    };

    const handleDeleteAttachment = async (attachId) => {
        if (!await confirm({
            title: '删除附件',
            message: '确定要删除这个附件吗？',
            type: 'warning',
            confirmText: '删除'
        })) return;
        try {
            await tasksAPI.deleteAttachment(attachId);
            toast.success('附件已删除');
            loadTaskData();
        } catch (e) {
            console.error(e);
            toast.error('删除失败：' + (e.response?.data?.error || '未知错误'));
        }
    };

    const handleUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            await tasksAPI.uploadAttachment(id, file);
            loadTaskData();
            toast.success('附件已上传');
        } catch (error) {
            toast.error('上传失败');
        }
    };

    const handleUpdateProgress = async () => {
        if (!progressNodeInput.trim()) {
            toast.error(newProgress === 100 ? '请填写最终成果说明' : '请填写本次进度说明');
            return;
        }
        try {
            const res = await tasksAPI.updateProgress(id, newProgress, progressNodeInput, stageFiles);
            setProgressNodeInput('');
            setStageFiles([]);
            loadTaskData();
            toast.success(res.data?.submitted ? '🎉 最终成果已提交，等待验收' : '✅ 阶段成果已保存');
        } catch (error) {
            console.error('Update progress error:', error);
            toast.error(error.response?.data?.error || '更新进度失败');
        }
    };

    const handleAddProgressNode = async () => {
        if (!newProgressNode.trim()) return;
        try {
            await tasksAPI.addProgressNode(id, newProgressNode);
            setNewProgressNode('');
            loadTaskData();
            toast.success('进度节点已添加');
        } catch (error) {
            toast.error('添加进度节点失败');
        }
    };

    const handleSubmit = async () => {
        if (!submitResult.trim()) {
            toast.error('请填写成果描述');
            return;
        }
        try {
            await tasksAPI.submit(id, submitResult);
            setSubmitResult('');
            loadTaskData();
            toast.success('成果已提交');
        } catch (error) {
            toast.error('提交失败');
        }
    };

    const handleReview = async (approved) => {
        try {
            const activeWorkflow = taskWorkflows.find(wf => wf.status === 'pending');
            if (activeWorkflow) {
                const reviewData = { comment: reviewComment, score: reviewScore };
                if (approved) await workflowAPI.approve(activeWorkflow.id, reviewData);
                else await workflowAPI.reject(activeWorkflow.id, reviewData);
            } else {
                await tasksAPI.review(id, approved, reviewComment, reviewScore);
            }
            setReviewComment('');
            setReviewScore(5);
            loadTaskData();
            toast.success(approved ? '已通过验收' : '已驳回');
        } catch (error) {
            console.error('验收失败:', error);
            toast.error(error.response?.data?.error || '验收失败');
        }
    };

    const handleStatusChange = async (newStatus) => {
        try {
            await tasksAPI.updateStatus(id, newStatus);
            loadTaskData();
            toast.success('状态已更新');
        } catch (error) {
            toast.error('更新状态失败');
        }
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        return new Date(dateStr).toLocaleString('zh-CN', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit'
        });
    };

    const handleShare = () => {
        navigator.clipboard.writeText(window.location.href);
        toast.success('链接已复制');
    };

    const handleCreateSubtask = async (subtaskData) => {
        try {
            await tasksAPI.createSubtask(id, subtaskData);
            toast.success('子任务创建成功');
            loadTaskData();
            return true;
        } catch (e) {
            toast.error('创建子任务失败: ' + (e.response?.data?.error || e.message));
            return false;
        }
    };

    const handleDistribute = async (data) => {
        try {
            setIsDistributing(true);
            await tasksAPI.batchDistribute(id, data);
            toast.success(`成功分发给 ${data.assignee_ids.length} 位负责人`);
            setIsDistributeModalOpen(false);
            loadTaskData();
        } catch (error) {
            console.error('Distribute error:', error);
            toast.error(error.response?.data?.error || '分发失败');
        } finally {
            setIsDistributing(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
            </div>
        );
    }

    if (!task) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
                <AlertCircle size={48} className="text-gray-400 mb-4" />
                <p className="text-gray-500 mb-4">任务不存在或已被删除</p>
                <Link to="/tasks" className="text-blue-500 hover:underline">返回任务列表</Link>
            </div>
        );
    }

    const isAssignee = task.assignee_id === user?.id;
    const isCreator = task.creator_id === user?.id;
    const canReview = (isCreator || (user?.id && task.acceptor_id === user.id) || ['admin', 'superadmin'].includes(user?.role)) && task.status === 'submitted';

    const tabs = [
        { id: 'detail', label: '详情', icon: FileText },
        { id: 'progress', label: '进度', icon: Target, count: progressNodes.length },
        { id: 'review', label: '验收', icon: Award, highlight: task.status === 'submitted' || task.status === 'completed' },
        { id: 'comments', label: '评论', icon: MessageSquare, count: comments.length },
        { id: 'logs', label: '日志', icon: Activity, count: logs.length }
    ];

    return (
        <div className="flex flex-col h-full lg:h-[calc(100vh-128px)] gap-6 overflow-y-auto lg:overflow-hidden custom-scrollbar">
            <PageHeader
                title={task.title}
                icon={<CheckSquare size={20} />}
                gradient="from-purple-600 via-pink-600 to-red-600"
                stats={[
                    { label: '状态', value: STATUS_CONFIG[task.status]?.label, color: STATUS_CONFIG[task.status]?.color },
                    { label: '优先级', value: PRIORITY_CONFIG[task.priority]?.label },
                    { label: '进度', value: `${task.progress || 0}%` },
                    { label: '创建者', value: task.creator_name }
                ]}
                actions={
                    <div className="flex items-center gap-2">
                        <TaskWatcher taskId={id} variant="ghost" />
                        {canEdit() && (
                            <button
                                onClick={() => isEditing ? handleCancelEdit() : handleEnterEditMode()}
                                className={`p-2 rounded-xl transition-all ${isEditing ? 'bg-red-400/30 text-white hover:bg-red-400/50' : 'bg-white/10 text-white hover:bg-white/20'}`}
                                title={isEditing ? "取消编辑" : "编辑任务"}
                            >
                                {isEditing ? <XCircle size={18} /> : <Edit3 size={18} />}
                            </button>
                        )}
                        <button onClick={handleShare} className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl backdrop-blur-sm transition-all" title="分享">
                            <Share2 size={18} />
                        </button>
                        {isAssignee && task.status === 'pending' && (
                            <button
                                onClick={() => handleStatusChange('in_progress')}
                                className="px-4 py-2 bg-white text-blue-600 rounded-xl hover:bg-blue-50 transition-all font-bold flex items-center gap-2 shadow-sm"
                            >
                                <Play size={16} /> 开始
                            </button>
                        )}
                        {(canEdit() || ['admin', 'superadmin', 'manager'].includes(user?.role)) && (
                            <button
                                onClick={() => setIsDistributeModalOpen(true)}
                                className="p-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl shadow-lg shadow-blue-500/30 transition-all flex items-center gap-2"
                                title="分发任务"
                            >
                                <Share2 size={18} />
                                <span className="hidden sm:inline font-bold text-sm">分发</span>
                            </button>
                        )}
                    </div>
                }
            />

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 lg:min-h-0 lg:overflow-hidden">
                {/* Main Content Area */}
                <div className="lg:col-span-2 flex flex-col bg-transparent lg:h-full min-h-0">
                    {/* Tabs Header */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-3 mb-4 flex items-center justify-between flex-shrink-0">
                        <div className="flex bg-gray-100 p-1 rounded-xl">
                            {tabs.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-4 py-2 text-sm font-bold rounded-lg transition-all duration-200 flex items-center gap-2 ${activeTab === tab.id
                                        ? 'bg-white text-blue-600 shadow-sm'
                                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
                                        }`}
                                >
                                    <tab.icon size={16} />
                                    {tab.label}
                                    {tab.count > 0 && (
                                        <span className={`px-1.5 py-0.5 text-[10px] rounded-full ${activeTab === tab.id ? 'bg-blue-50 text-blue-600' : 'bg-gray-300 text-gray-500'}`}>
                                            {tab.count}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 pb-2">
                        {activeTab === 'detail' && (
                            isEditing ? (
                                <TaskEditForm
                                    editForm={editForm}
                                    setEditForm={setEditForm}
                                    handleCancelEdit={handleCancelEdit}
                                    handleSaveEdit={handleSaveEdit}
                                />
                            ) : (
                                <TaskInfo
                                    task={task}
                                    user={user}
                                    token={token}
                                    attachments={attachments}
                                    handleUpload={handleUpload}
                                    handleDeleteAttachment={handleDeleteAttachment}
                                    submitResult={submitResult}
                                    setSubmitResult={setSubmitResult}
                                    handleSubmit={handleSubmit}
                                    isAssignee={isAssignee}
                                    onCreateSubtask={handleCreateSubtask}
                                    allUsers={allUsers}
                                />
                            )
                        )}

                        {activeTab === 'progress' && (
                            <TaskProgress
                                newProgress={newProgress}
                                setNewProgress={setNewProgress}
                                progressNodeInput={progressNodeInput}
                                setProgressNodeInput={setProgressNodeInput}
                                stageFiles={stageFiles}
                                setStageFiles={setStageFiles}
                                progressNodes={progressNodes}
                                handleUpdateProgress={handleUpdateProgress}
                                formatDate={formatDate}
                                canUpdate={isAssignee || isCreator || user?.role === 'admin' || user?.role === 'superadmin'}
                                subtasks={task.subtasks || []}
                            />
                        )}

                        {activeTab === 'review' && (
                            <TaskReview
                                task={task}
                                taskWorkflows={taskWorkflows}
                                handleReview={handleReview}
                                reviewComment={reviewComment}
                                setReviewComment={setReviewComment}
                                reviewScore={reviewScore}
                                setReviewScore={setReviewScore}
                                canReview={canReview}
                                formatDate={formatDate}
                            />
                        )}

                        {activeTab === 'comments' && (
                            <TaskComments
                                taskId={id}
                                comments={comments}
                                handleAddComment={handleAddComment}
                                formatDate={formatDate}
                                user={user}
                            />
                        )}

                        {activeTab === 'logs' && (
                            <TaskLogs
                                logs={logs}
                                formatDate={formatDate}
                            />
                        )}
                    </div>
                </div>

                {/* Sidebar */}
                <TaskSidebar
                    task={task}
                    collaborators={collaborators}
                    allUsers={allUsers}
                    onRefresh={loadTaskData}
                />
            </div>

            <TaskDistributeModal
                isOpen={isDistributeModalOpen}
                onClose={() => setIsDistributeModalOpen(false)}
                onDistribute={handleDistribute}
                allUsers={allUsers}
                isDistributing={isDistributing}
                currentUser={user}
            />
        </div>
    );
}
