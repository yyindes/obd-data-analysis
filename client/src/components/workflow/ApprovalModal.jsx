import { useState, useEffect } from 'react';
import { X, CheckCircle, XCircle, MessageSquare, Send, RotateCcw, UserPlus, Search } from 'lucide-react';
import { organizationAPI } from '../../services/api';

/**
 * ApprovalModal - Enterprise-grade approval/rejection/rollback dialog
 * Replaces native prompt() with rich UI
 */
export default function ApprovalModal({
    isOpen,
    onClose,
    onConfirm,
    action = 'approve', // 'approve' | 'reject' | 'rollback'
    title = '',
    defaultComment = '',
    requireNextApprover = false
}) {
    const [comment, setComment] = useState(defaultComment);
    const [submitting, setSubmitting] = useState(false);
    const [users, setUsers] = useState([]);
    const [selectedUserIds, setSelectedUserIds] = useState([]);
    const [userSearchTerm, setUserSearchTerm] = useState('');

    useEffect(() => {
        if (isOpen) {
            setComment(defaultComment);
            setSelectedUserIds([]);
            if (requireNextApprover && users.length === 0) {
                fetchUsers();
            }
        }
    }, [isOpen, defaultComment, requireNextApprover]);

    const fetchUsers = async () => {
        try {
            const res = await organizationAPI.getEmployees();
            setUsers(res.data || []);
        } catch (e) {
            console.error('Fetch users error:', e);
        }
    };

    if (!isOpen) return null;

    const isApprove = action === 'approve';
    const isRollback = action === 'rollback';

    const actionConfig = {
        approve: { icon: CheckCircle, title: '审批通过', gradient: 'from-green-500 to-emerald-500', shadow: 'shadow-green-200', btnText: '确认通过' },
        reject: { icon: XCircle, title: '审批拒绝', gradient: 'from-red-500 to-rose-500', shadow: 'shadow-red-200', btnText: '确认拒绝' },
        rollback: { icon: RotateCcw, title: '退回修改', gradient: 'from-orange-500 to-amber-500', shadow: 'shadow-orange-200', btnText: '确认退回' }
    };

    const config = actionConfig[action] || actionConfig.approve;
    const ActionIcon = config.icon;

    const handleSubmit = async () => {
        if (requireNextApprover && selectedUserIds.length === 0) {
            alert('请选择下一节点审批人');
            return;
        }

        setSubmitting(true);
        try {
            await onConfirm(comment, selectedUserIds);
            onClose();
        } catch (e) {
            // Error handled by parent
        } finally {
            setSubmitting(false);
        }
    };

    const presetReasons = action === 'reject'
        ? ['信息不完整，请补充', '超出审批权限', '预算不足', '不符合公司规定']
        : action === 'rollback'
            ? ['请补充更多细节', '需要修改申请内容', '请附上相关证明', '日期信息有误']
            : [];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className={`px-6 py-4 flex items-center justify-between bg-gradient-to-r ${config.gradient}`}>
                    <div className="flex items-center gap-3 text-white">
                        <ActionIcon size={24} />
                        <h3 className="font-bold text-lg">{config.title}</h3>
                    </div>
                    <button onClick={onClose} className="text-white/80 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4">
                    {title && (
                        <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                            <p className="text-xs text-gray-500 font-medium mb-1">申请标题</p>
                            <p className="text-gray-900 font-semibold">{title}</p>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                            <MessageSquare size={16} className="text-gray-400" />
                            {isApprove ? '审批意见 (可选)' : '拒绝原因 *'}
                        </label>
                        <textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder={isApprove ? '输入审批意见...' : '请说明拒绝原因...'}
                            className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all resize-none text-sm"
                            rows={3}
                            autoFocus
                        />
                    </div>

                    {/* Phase 7: Next Approver Selection */}
                    {isApprove && requireNextApprover && (
                        <div className="pt-2 border-t border-gray-100">
                            <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                                <UserPlus size={16} className="text-orange-500" />
                                指定下一节点审批人 *
                            </label>

                            <div className="relative mb-3">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="搜索姓名..."
                                    value={userSearchTerm}
                                    onChange={(e) => setUserSearchTerm(e.target.value)}
                                    className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-orange-500"
                                />
                            </div>

                            <div className="max-h-[160px] overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                                {users
                                    .filter(u => u.real_name.includes(userSearchTerm))
                                    .map(user => (
                                        <div
                                            key={user.id}
                                            onClick={() => setSelectedUserIds(prev =>
                                                prev.includes(user.id) ? prev.filter(id => id !== user.id) : [...prev, user.id]
                                            )}
                                            className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all border ${selectedUserIds.includes(user.id)
                                                    ? 'bg-orange-50 border-orange-200 shadow-sm'
                                                    : 'hover:bg-gray-50 border-transparent'
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${selectedUserIds.includes(user.id) ? 'bg-orange-500 text-white' : 'bg-gray-200 text-gray-500'
                                                    }`}>
                                                    {user.real_name.charAt(0)}
                                                </div>
                                                <div>
                                                    <div className="text-sm font-bold text-gray-900">{user.real_name}</div>
                                                    <div className="text-[10px] text-gray-400 font-medium">{user.department_name}</div>
                                                </div>
                                            </div>
                                            {selectedUserIds.includes(user.id) && (
                                                <CheckCircle size={16} className="text-orange-500" />
                                            )}
                                        </div>
                                    ))}
                                {users.length === 0 && <div className="text-center py-4 text-xs text-gray-400 italic">加载用户列表中...</div>}
                            </div>
                        </div>
                    )}

                    {/* Preset Reasons (Reject Only) */}
                    {!isApprove && (
                        <div className="flex flex-wrap gap-2">
                            {presetReasons.map((reason, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setComment(reason)}
                                    className="px-3 py-1.5 text-xs bg-gray-100 hover:bg-red-50 hover:text-red-600 text-gray-600 rounded-lg transition-colors border border-gray-200 hover:border-red-200"
                                >
                                    {reason}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                    <button
                        onClick={onClose}
                        disabled={submitting}
                        className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium text-sm"
                    >
                        取消
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={submitting || (!isApprove && !comment.trim())}
                        className={`px-5 py-2 text-white rounded-xl font-bold text-sm flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r ${config.gradient} hover:shadow-lg hover:${config.shadow}`}
                    >
                        {submitting ? (
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <Send size={16} />
                        )}
                        {config.btnText}
                    </button>
                </div>
            </div>
        </div>
    );
}
