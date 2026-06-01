import { useState } from 'react';
import { User, Users, Activity, UserPlus, X, CheckCircle2, Award } from 'lucide-react';
import WorkflowStatusCard from '../WorkflowStatusCard';
import TaskRecurrence from '../TaskRecurrence';
import { tasksAPI } from '../../services/api';
import toast from 'react-hot-toast';

export default function TaskSidebar({ task, collaborators, allUsers = [], onRefresh }) {
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
    const [inviting, setInviting] = useState(false);

    if (!task) return null;

    const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        return new Date(dateStr).toLocaleString('zh-CN', {
            year: 'numeric', month: '2-digit', day: '2-digit'
        });
    };

    const handleInvite = async (userId) => {
        if (!userId) return;
        try {
            setInviting(true);
            await tasksAPI.addCollaborator(task.id, { collaborator_id: userId, reason: '参与任务协作' });
            toast.success('邀请已发送，等待审批');
            setIsInviteModalOpen(false);
            if (onRefresh) onRefresh();
        } catch (error) {
            console.error('Invite error:', error);
            toast.error(error.response?.data?.error || '邀请失败');
        } finally {
            setInviting(false);
        }
    };

    // Filter out users who are already participants or collaborators
    const participantIds = [task.creator_id, task.assignee_id, ...collaborators.map(c => c.collaborator_id)];
    const availableUsers = allUsers.filter(u => !participantIds.includes(u.id));

    const approvedCollabs = collaborators.filter(c => c.status === 'approved');
    const pendingCollabs = collaborators.filter(c => c.status === 'pending');

    return (
        <div className="space-y-6 lg:h-full lg:overflow-y-auto lg:pr-1 custom-scrollbar pb-2">
            {/* Workflow Status Card */}
            <WorkflowStatusCard taskId={task.id} />

            {/* Task Recurrence */}
            <TaskRecurrence taskId={task.id} />

            {/* Assignee Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-300">
                <div className="flex items-center gap-2 mb-6">
                    <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><User size={18} /></div>
                    <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">执行负责人</h3>
                </div>
                <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-100/50">
                    <div className="w-12 h-12 bg-gradient-to-tr from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg ring-4 ring-blue-50">
                        {task.assignee_name?.[0] || '?'}
                    </div>
                    <div>
                        <p className="font-bold text-gray-900 text-lg leading-none mb-1">{task.assignee_name || '未指派'}</p>
                        <p className="text-xs text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full inline-block">负责跟进执行</p>
                    </div>
                </div>
            </div>

            {/* Acceptor Card */}
            {task.acceptor_id && (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-300">
                    <div className="flex items-center gap-2 mb-6">
                        <div className="p-1.5 bg-purple-50 text-purple-600 rounded-lg"><Award size={18} /></div>
                        <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">验收负责人</h3>
                    </div>
                    <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-100/50">
                        <div className="w-12 h-12 bg-gradient-to-tr from-purple-500 to-indigo-600 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg ring-4 ring-purple-50">
                            {task.acceptor_name?.[0] || '?'}
                        </div>
                        <div>
                            <p className="font-bold text-gray-900 text-lg leading-none mb-1">{task.acceptor_name || '未知'}</p>
                            <p className="text-xs text-purple-600 font-bold bg-purple-50 px-2 py-0.5 rounded-full inline-block">负责最终验收</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Collaborators Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-300">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg"><Users size={18} /></div>
                        <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">协作成员</h3>
                    </div>
                    <button
                        onClick={() => setIsInviteModalOpen(true)}
                        className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-colors"
                        title="添加成员"
                    >
                        <UserPlus size={16} />
                    </button>
                </div>

                <div className="space-y-3">
                    {approvedCollabs.map(collab => (
                        <div key={collab.id} className="flex items-center gap-3 p-2 group cursor-default">
                            <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold shadow-sm overflow-hidden">
                                {collab.avatar ? <img src={collab.avatar} className="w-full h-full object-cover" /> : collab.collaborator_name?.[0]}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm text-gray-700 font-bold truncate">{collab.collaborator_name}</p>
                                <p className="text-[10px] text-green-600 flex items-center gap-0.5"><CheckCircle2 size={10} /> 已加入</p>
                            </div>
                        </div>
                    ))}

                    {pendingCollabs.map(collab => (
                        <div key={collab.id} className="flex items-center gap-3 p-2 group cursor-default opacity-60">
                            <div className="w-10 h-10 bg-gray-100 text-gray-400 rounded-xl flex items-center justify-center font-bold shadow-sm">
                                {collab.collaborator_name?.[0]}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm text-gray-700 font-bold truncate">{collab.collaborator_name}</p>
                                <p className="text-[10px] text-orange-500 font-medium italic">待审批...</p>
                            </div>
                        </div>
                    ))}

                    {approvedCollabs.length === 0 && pendingCollabs.length === 0 && (
                        <div className="text-center py-6 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                            <p className="text-xs text-gray-400 italic">暂无协办成员</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Quick Info Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-300">
                <div className="flex items-center gap-2 mb-6">
                    <div className="p-1.5 bg-gray-100 text-gray-600 rounded-lg"><Activity size={18} /></div>
                    <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">统计信息</h3>
                </div>
                <div className="space-y-4">
                    <div className="flex justify-between items-center px-4 py-3 bg-gray-50 rounded-2xl border border-gray-100/50">
                        <span className="text-gray-500 font-bold text-[10px] uppercase tracking-widest">创建时间</span>
                        <span className="text-gray-900 font-bold text-xs">{formatDate(task.created_at).split(' ')[0]}</span>
                    </div>
                    <div className="flex justify-between items-center px-4 py-3 bg-gray-50 rounded-2xl border border-gray-100/50">
                        <span className="text-gray-500 font-bold text-[10px] uppercase tracking-widest">更新时间</span>
                        <span className="text-gray-900 font-bold text-xs">{formatDate(task.updated_at).split(' ')[0]}</span>
                    </div>
                    <div className="flex justify-between items-center px-4 py-3 bg-gray-50 rounded-2xl border border-gray-100/50">
                        <span className="text-gray-500 font-bold text-[10px] uppercase tracking-widest">截止日期</span>
                        <span className="text-gray-900 font-bold text-xs">{task.due_date ? formatDate(task.due_date).split(' ')[0] : '无'}</span>
                    </div>
                </div>
            </div>

            {/* Invite Modal */}
            {isInviteModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in" onClick={() => setIsInviteModalOpen(false)}>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-scale-in" onClick={e => e.stopPropagation()}>
                        <div className="px-6 py-4 bg-indigo-600 flex justify-between items-center">
                            <h3 className="font-bold text-white">邀请协作成员</h3>
                            <button onClick={() => setIsInviteModalOpen(false)} className="p-1 text-white/70 hover:text-white transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6">
                            <div className="space-y-4">
                                <p className="text-xs text-gray-500">邀请成员加入后，他们可以更新进度、上传附件并参与评论。</p>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase">选择人员</label>
                                    <div className="max-h-60 overflow-y-auto pr-1 space-y-2 custom-scrollbar">
                                        {availableUsers.map(u => (
                                            <button
                                                key={u.id}
                                                onClick={() => handleInvite(u.id)}
                                                disabled={inviting}
                                                className="w-full flex items-center gap-3 p-3 bg-gray-50 hover:bg-indigo-50 rounded-2xl border border-transparent hover:border-indigo-100 transition-all text-left group"
                                            >
                                                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center font-bold text-indigo-600 shadow-sm overflow-hidden">
                                                    {u.avatar ? <img src={u.avatar} className="w-full h-full object-cover" /> : u.real_name?.[0]}
                                                </div>
                                                <div className="flex-1">
                                                    <p className="text-sm font-bold text-gray-800">{u.real_name}</p>
                                                    <p className="text-[10px] text-gray-500">{u.department_name || '未分配部门'}</p>
                                                </div>
                                            </button>
                                        ))}
                                        {availableUsers.length === 0 && (
                                            <p className="text-center py-4 text-xs text-gray-400 italic">暂无可选人员</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
