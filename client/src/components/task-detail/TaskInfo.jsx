import { useState } from 'react';
import {
    AlignLeft, GitBranch, Paperclip, Upload, FileText, Download, Trash2, Trophy, Send, Plus, X, User
} from 'lucide-react';
import { Circle } from 'lucide-react';
import { STATUS_CONFIG } from '../../constants/task';
import TaskDependencies from '../TaskDependencies';

export default function TaskInfo({
    task,
    user,
    token,
    attachments,
    handleUpload,
    handleDeleteAttachment,
    submitResult,
    setSubmitResult,
    handleSubmit,
    isAssignee,
    onCreateSubtask, // New prop
    allUsers = [] // New prop
}) {
    const [isAddingSubtask, setIsAddingSubtask] = useState(false);
    const [newSubtask, setNewSubtask] = useState({ title: '', assignee_id: '', due_date: '' });

    if (!task) return null;

    const handleAddSubtask = async (e) => {
        e.preventDefault();
        if (!newSubtask.title.trim()) return;

        const success = await onCreateSubtask(newSubtask);
        if (success) {
            setNewSubtask({ title: '', assignee_id: '', due_date: '' });
            setIsAddingSubtask(false);
        }
    };

    const StatusIcon = STATUS_CONFIG[task.status]?.icon || Circle;

    return (
        <div className="space-y-6">
            {/* Card 1: Task Definition & References */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 space-y-8 animate-fade-in-up">
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><AlignLeft size={18} /></div>
                        <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">任务描述</h3>
                    </div>
                    <div className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap">
                        {task.description || <span className="text-gray-400 italic">暂无描述</span>}
                    </div>
                </div>

                {/* Dependencies */}
                <TaskDependencies taskId={task.id} className="pt-8 border-t border-gray-100" />

                <div className="pt-8 border-t border-gray-100">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><GitBranch size={18} /></div>
                            <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">子任务 {task.subtasks?.length > 0 ? `(${task.subtasks.length})` : ''}</h3>
                        </div>
                        <button
                            onClick={() => setIsAddingSubtask(!isAddingSubtask)}
                            className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 text-xs font-bold transition-all flex items-center gap-1"
                        >
                            {isAddingSubtask ? <X size={14} /> : <Plus size={14} />}
                            {isAddingSubtask ? '取消' : '添加子任务'}
                        </button>
                    </div>

                    {isAddingSubtask && (
                        <div className="mb-6 p-4 bg-gray-50 rounded-2xl border border-blue-100 animate-fade-in">
                            <form onSubmit={handleAddSubtask} className="space-y-4">
                                <input
                                    type="text"
                                    value={newSubtask.title}
                                    onChange={(e) => setNewSubtask({ ...newSubtask, title: e.target.value })}
                                    placeholder="输入子任务标题..."
                                    className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm font-medium"
                                    autoFocus
                                />
                                <div className="flex flex-wrap gap-3">
                                    <div className="flex-1 min-w-[150px]">
                                        <select
                                            value={newSubtask.assignee_id}
                                            onChange={(e) => setNewSubtask({ ...newSubtask, assignee_id: e.target.value })}
                                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs"
                                        >
                                            <option value="">选择负责人</option>
                                            {allUsers.map(u => (
                                                <option key={u.id} value={u.id}>{u.real_name || u.username}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="flex-1 min-w-[150px]">
                                        <input
                                            type="date"
                                            value={newSubtask.due_date}
                                            onChange={(e) => setNewSubtask({ ...newSubtask, due_date: e.target.value })}
                                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={!newSubtask.title.trim()}
                                        className="px-6 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 disabled:opacity-50 transition-all flex items-center gap-1.5"
                                    >
                                        <Send size={14} />
                                        添加
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {task.subtasks?.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {task.subtasks.map(sub => {
                                const SubStatusIcon = STATUS_CONFIG[sub.status]?.icon || Circle;
                                return (
                                    <div key={sub.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-white hover:border-blue-200 hover:shadow-sm transition-all border border-transparent group">
                                        <div className={`p-1.5 rounded-lg ${STATUS_CONFIG[sub.status]?.bg || 'bg-gray-100'} ${STATUS_CONFIG[sub.status]?.color || 'text-gray-400'}`}>
                                            <SubStatusIcon size={12} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm font-medium text-gray-700 truncate">{sub.title}</div>
                                            {sub.assignee_name && (
                                                <div className="flex items-center gap-1 text-[10px] text-gray-400 mt-0.5">
                                                    <User size={10} />
                                                    <span>{sub.assignee_name}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : !isAddingSubtask && (
                        <div className="text-center py-8 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                            <p className="text-gray-400 text-xs italic">暂无子任务，点击上方按钮添加</p>
                        </div>
                    )}
                </div>

                <div className="pt-8 border-t border-gray-100">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Paperclip size={18} /></div>
                            <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">任务附件</h3>
                        </div>
                        <label className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 cursor-pointer text-xs font-bold transition-all">
                            <Upload size={14} className="inline mr-1" />上传资料
                            <input type="file" className="hidden" onChange={handleUpload} />
                        </label>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {attachments.filter(a => a.stage_type === 'task' || !a.stage_type).length === 0 ? (
                            <div className="col-span-full text-center py-6 rounded-xl border border-dashed border-gray-200 bg-gray-50/50">
                                <p className="text-gray-400 text-xs">暂无任务附件</p>
                            </div>
                        ) : attachments.filter(a => a.stage_type === 'task' || !a.stage_type).map(a => {
                            const ext = a.file_name?.split('.').pop().toLowerCase() || '';
                            let iconColor = 'text-gray-400';
                            let iconBg = 'bg-gray-100';
                            if (['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(ext)) { iconColor = 'text-purple-500'; iconBg = 'bg-purple-100'; }
                            else if (['pdf'].includes(ext)) { iconColor = 'text-red-500'; iconBg = 'bg-red-100'; }
                            else if (['doc', 'docx'].includes(ext)) { iconColor = 'text-blue-500'; iconBg = 'bg-blue-100'; }
                            else if (['xls', 'xlsx', 'csv'].includes(ext)) { iconColor = 'text-green-500'; iconBg = 'bg-green-100'; }
                            else if (['ppt', 'pptx'].includes(ext)) { iconColor = 'text-orange-500'; iconBg = 'bg-orange-100'; }

                            return (
                                <div key={a.id} className="group flex items-center p-2.5 rounded-xl bg-gray-50/50 border border-gray-100 hover:bg-white hover:border-blue-200 hover:shadow-sm transition-all duration-200">
                                    <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center mr-3 flex-shrink-0`}>
                                        <FileText size={18} className={iconColor} />
                                    </div>
                                    <div className="flex-1 min-w-0 mr-2">
                                        <span className="text-sm font-medium text-gray-700 truncate block">{a.file_name}</span>
                                        <span className="text-[10px] text-gray-400 font-mono">{a.file_size ? (a.file_size / 1024).toFixed(1) + ' KB' : ''}</span>
                                    </div>
                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <a href={`/api/tasks/attachments/${a.id}/download?token=${token}`} download className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:bg-blue-100 hover:text-blue-600 transition-colors" title="下载">
                                            <Download size={14} />
                                        </a>
                                        {((task?.status !== 'submitted' && task?.status !== 'completed') && (user?.id === a.uploaded_by || user?.role === 'admin')) && (
                                            <button onClick={() => handleDeleteAttachment(a.id)} className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:bg-red-100 hover:text-red-500 transition-colors" title="删除">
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

            {/* Card 2: Execution Results & Deliverables */}
            <div className="flex-1 bg-white rounded-3xl shadow-sm border border-gray-100 p-8 space-y-8 animate-fade-in-up">
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <div className="p-1.5 bg-purple-50 text-purple-600 rounded-lg"><Trophy size={18} /></div>
                        <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">阶段成果</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {attachments.filter(a => a.stage_type === 'stage' || a.stage_type === 'final').length === 0 ? (
                            <div className="col-span-full text-center py-6 rounded-xl border border-dashed border-gray-200 bg-gray-50/50">
                                <p className="text-gray-400 text-xs">暂无阶段成果</p>
                            </div>
                        ) : attachments.filter(a => a.stage_type === 'stage' || a.stage_type === 'final').sort((a, b) => {
                            if (a.stage_type === 'final' && b.stage_type !== 'final') return -1;
                            if (a.stage_type !== 'final' && b.stage_type === 'final') return 1;
                            return (b.id || 0) - (a.id || 0);
                        }).map(a => {
                            const stageName = a.progress_content ? (a.progress_content.match(/^\[(.*?)\]/)?.[1] || '') : '';
                            const ext = a.file_name?.split('.').pop().toLowerCase() || '';
                            let iconColor = 'text-gray-400';
                            let iconBg = 'bg-gray-100';
                            if (['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(ext)) { iconColor = 'text-purple-500'; iconBg = 'bg-purple-100'; }
                            else if (['pdf'].includes(ext)) { iconColor = 'text-red-500'; iconBg = 'bg-red-100'; }
                            else if (['doc', 'docx'].includes(ext)) { iconColor = 'text-blue-500'; iconBg = 'bg-blue-100'; }
                            else if (['xls', 'xlsx', 'csv'].includes(ext)) { iconColor = 'text-green-500'; iconBg = 'bg-green-100'; }
                            else if (['ppt', 'pptx'].includes(ext)) { iconColor = 'text-orange-500'; iconBg = 'bg-orange-100'; }
                            else if (['zip', 'rar', '7z'].includes(ext)) { iconColor = 'text-yellow-600'; iconBg = 'bg-yellow-100'; }

                            return (
                                <div key={a.id} className="group flex items-center p-2.5 rounded-xl bg-purple-50/30 border border-purple-100/50 hover:bg-white hover:border-purple-200 hover:shadow-sm transition-all duration-200">
                                    <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center mr-3 flex-shrink-0`}>
                                        <FileText size={18} className={iconColor} />
                                    </div>
                                    <div className="flex-1 min-w-0 mr-2">
                                        <span className="text-sm font-medium text-gray-700 truncate block">{a.file_name}</span>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            {a.stage_type === 'final' ? (
                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-gradient-to-r from-yellow-500 to-amber-500 text-white text-[9px] rounded-md font-bold shadow-sm">🏆 最终成果</span>
                                            ) : stageName && (
                                                <span className="inline-flex items-center px-1.5 py-0.5 bg-purple-100 text-purple-600 text-[9px] rounded-md font-medium">{stageName}</span>
                                            )}
                                            <span className="text-[10px] text-gray-400 font-mono">{a.file_size ? (a.file_size / 1024).toFixed(1) + ' KB' : ''}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <a href={`/api/tasks/attachments/${a.id}/download?token=${token}`} download className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:bg-blue-100 hover:text-blue-600 transition-colors" title="下载">
                                            <Download size={14} />
                                        </a>
                                        {((task?.status !== 'submitted' && task?.status !== 'completed') && (user?.id === a.uploaded_by || user?.role === 'admin')) && (
                                            <button onClick={() => handleDeleteAttachment(a.id)} className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:bg-red-100 hover:text-red-500 transition-colors" title="删除">
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Manual submission form removed in favor of 100% progress auto-submission */}
            </div>
        </div>
    );
}
