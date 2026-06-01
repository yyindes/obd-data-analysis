import React, { useState, useMemo } from 'react';
import { Users, UserPlus, X, Check, Clock, ShieldAlert, ArrowRight, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { tasksAPI } from '../../services/api';
import toast from 'react-hot-toast';

export default function CollaboratorList({ task, collaborators, allUsers, onUpdate }) {
    const { user } = useAuth();
    const [isAdding, setIsAdding] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedUser, setSelectedUser] = useState(null);

    // Filter available users for adding (exclude creator, assignee, and existing collaborators)
    const availableUsers = useMemo(() => {
        if (!allUsers) return [];
        const existingIds = new Set([
            task?.creator_id,
            task?.assignee_id,
            ...collaborators.map(c => c.collaborator_id)
        ]);

        return allUsers.filter(u => !existingIds.has(u.id))
            .filter(u => {
                if (!searchTerm) return true;
                const searchLower = searchTerm.toLowerCase();
                return (u.real_name?.toLowerCase().includes(searchLower) ||
                    u.username?.toLowerCase().includes(searchLower) ||
                    u.department_name?.toLowerCase().includes(searchLower));
            });
    }, [allUsers, task, collaborators, searchTerm]);

    // Group available users by department
    const groupedUsers = useMemo(() => {
        const groups = {};
        availableUsers.forEach(u => {
            const dept = u.department_name || '其他';
            if (!groups[dept]) groups[dept] = [];
            groups[dept].push(u);
        });
        return groups;
    }, [availableUsers]);

    const handleAddCollaborator = async () => {
        if (!selectedUser) return;
        try {
            await tasksAPI.addCollaborator(task.id, selectedUser.id, '');
            setIsAdding(false);
            setSelectedUser(null);
            setSearchTerm('');
            onUpdate?.();
            toast.success('协作申请已提交');
        } catch (e) {
            toast.error(e.response?.data?.error || '添加失败');
        }
    };

    const handleRemoveCollaborator = async (collabId) => {
        if (!confirm('确定要移除/撤销此协作吗？')) return;
        try {
            await tasksAPI.removeCollaborator(task.id, collabId); // Ensure this method exists in API service or use generic delete
            onUpdate?.();
            toast.success('操作成功');
        } catch (e) {
            toast.error('操作失败');
        }
    };

    // Helper to determine status display
    const getStatusInfo = (collab) => {
        if (collab.status === 'approved') {
            return { color: 'green', text: '已加入', icon: Check };
        }
        if (collab.status === 'rejected') {
            return { color: 'red', text: '已拒绝', icon: ShieldAlert, details: `原因: ${collab.reason || '无'}` };
        }

        // Pending logic
        if (!collab.requester_dept_approved) {
            return { color: 'orange', text: '待我方审批', icon: Clock, details: '等待发起方部门主管审批' };
        }
        if (!collab.collaborator_dept_approved) {
            return { color: 'blue', text: '待对方审批', icon: Clock, details: '等待协作方部门主管审批' };
        }

        return { color: 'gray', text: '待审批', icon: Clock };
    };

    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
    const isCreator = task?.creator_id === user?.id;

    return (
        <div className="space-y-4">
            {/* Header / Add Button */}
            <div className="flex justify-between items-center">
                <h3 className="font-semibold text-gray-700 flex items-center gap-2">
                    <Users size={18} className="text-purple-600" />
                    协作成员 ({collaborators.length})
                </h3>
                {(isCreator || isAdmin) && (
                    <button
                        onClick={() => setIsAdding(true)}
                        className="text-xs flex items-center gap-1 px-2 py-1 bg-purple-50 text-purple-600 rounded-lg hover:bg-purple-100 transition-colors font-medium"
                    >
                        <UserPlus size={14} /> 邀请
                    </button>
                )}
            </div>

            {/* List */}
            <div className="space-y-3">
                {collaborators.length === 0 ? (
                    <div className="text-center py-8 bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
                        <Users size={32} className="mx-auto text-gray-300 mb-2" />
                        <p className="text-gray-400 text-xs">暂无协作者</p>
                    </div>
                ) : (
                    collaborators.map(c => {
                        const status = getStatusInfo(c);
                        const canRemove = isAdmin || isCreator || c.created_by === user?.id || c.collaborator_id === user?.id;

                        return (
                            <div key={c.id} className="bg-white border boundary-left border-gray-100 rounded-xl p-3 shadow-sm hover:shadow-md transition-all group relative overflow-hidden">
                                {/* Status Strip */}
                                <div className={`absolute left-0 top-0 bottom-0 w-1 bg-${status.color}-500`}></div>

                                <div className="flex justify-between items-start pl-2">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 text-gray-600 flex items-center justify-center font-bold text-sm border border-white shadow-sm">
                                            {c.collaborator_name?.charAt(0)}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-gray-800 text-sm">{c.collaborator_name}</span>
                                                <span className="text-[10px] text-gray-400 px-1.5 py-0.5 bg-gray-50 rounded border border-gray-100 truncate max-w-[100px]">
                                                    {c.department_name}
                                                </span>
                                            </div>

                                            {/* Status Badge & Flow */}
                                            <div className="flex items-center gap-2 mt-1">
                                                <div className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full font-medium
                                                    ${status.color === 'green' ? 'bg-green-50 text-green-700' :
                                                        status.color === 'red' ? 'bg-red-50 text-red-700' :
                                                            status.color === 'blue' ? 'bg-blue-50 text-blue-700' :
                                                                'bg-orange-50 text-orange-700'
                                                    }`} title={status.details}>
                                                    <status.icon size={10} />
                                                    {status.text}
                                                </div>

                                                {/* Visual Flow for Pending */}
                                                {(status.color === 'orange' || status.color === 'blue') && (
                                                    <div className="flex items-center gap-1 text-[10px] text-gray-300">
                                                        <span className={status.color === 'orange' ? "text-orange-400 font-bold" : (c.requester_dept_approved ? "text-green-400" : "")}>我方</span>
                                                        <ArrowRight size={8} />
                                                        <span className={status.color === 'blue' ? "text-blue-400 font-bold" : ""}>对方</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    {canRemove && (
                                        <button
                                            onClick={() => handleRemoveCollaborator(c.id)}
                                            className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                            title="移除/撤销"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Smart Add User Modal (Simplified as Overlay) */}
            {isAdding && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/20 backdrop-blur-[1px]">
                    <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className="p-3 border-b flex justify-between items-center bg-gray-50/50">
                            <h4 className="font-semibold text-gray-700 text-sm">邀请协作成员</h4>
                            <button onClick={() => setIsAdding(false)} className="p-1 hover:bg-gray-200 rounded-full text-gray-500"><X size={16} /></button>
                        </div>
                        <div className="p-3 border-b">
                            <input
                                autoFocus
                                type="text"
                                placeholder="搜索姓名、部门..."
                                className="w-full px-3 py-2 bg-gray-50 border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="max-h-[300px] overflow-y-auto p-2 space-y-3">
                            {Object.keys(groupedUsers).length === 0 ? (
                                <p className="text-center text-gray-400 text-xs py-8">未找到匹配用户</p>
                            ) : (
                                Object.entries(groupedUsers).map(([dept, users]) => (
                                    <div key={dept}>
                                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 mb-1">{dept}</div>
                                        <div className="space-y-1">
                                            {users.map(u => (
                                                <button
                                                    key={u.id}
                                                    onClick={() => setSelectedUser(u)}
                                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${selectedUser?.id === u.id ? 'bg-purple-50 text-purple-700 ring-1 ring-purple-500' : 'hover:bg-gray-50 text-gray-700'}`}
                                                >
                                                    <span className="flex items-center gap-2">
                                                        <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-500">{u.real_name?.charAt(0)}</span>
                                                        {u.real_name}
                                                    </span>
                                                    {selectedUser?.id === u.id && <Check size={14} />}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                        <div className="p-3 border-t bg-gray-50 flex justify-end gap-2">
                            <button onClick={() => setIsAdding(false)} className="px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-700">取消</button>
                            <button
                                onClick={handleAddCollaborator}
                                disabled={!selectedUser}
                                className="px-3 py-1.5 text-xs font-bold text-white bg-purple-600 rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
                            >
                                发送邀请
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
