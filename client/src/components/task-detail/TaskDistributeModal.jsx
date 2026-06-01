
import { useState } from 'react';
import { X, Search, CheckCircle2, Circle, Users, Calendar, AlertCircle } from 'lucide-react';

export default function TaskDistributeModal({ isOpen, onClose, onDistribute, allUsers = [], isDistributing, currentUser }) {
    const [selectedUsers, setSelectedUsers] = useState([]);
    const [instruction, setInstruction] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [dueDate, setDueDate] = useState('');
    const [priority, setPriority] = useState('medium');

    if (!isOpen) return null;

    const filteredUsers = allUsers.filter(user => {
        // Base filter (search & status)
        const matchesSearch = (user.real_name?.includes(searchQuery) || user.username?.includes(searchQuery) || user.department_name?.includes(searchQuery))
            && user.status !== 'inactive';

        if (!matchesSearch) return false;

        // GM Special Logic: Only show Department Heads (Ministers)
        if (currentUser?.position === '总经理') {
            if (!user.position?.includes('部长')) return false;
        }

        return true;
    }).sort((a, b) => {
        // "部长" position priority sorting
        const isAMinister = a.position?.includes('部长');
        const isBMinister = b.position?.includes('部长');
        if (isAMinister && !isBMinister) return -1;
        if (!isAMinister && isBMinister) return 1;
        return 0;
    });

    const toggleUser = (userId) => {
        if (selectedUsers.includes(userId)) {
            setSelectedUsers(selectedUsers.filter(id => id !== userId));
        } else {
            setSelectedUsers([...selectedUsers, userId]);
        }
    };

    const handleConfirm = () => {
        if (selectedUsers.length === 0) return;
        onDistribute({
            assignee_ids: selectedUsers,
            instruction,
            due_date: dueDate || null,
            priority
        });
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in" onClick={onClose}>
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden animate-scale-in flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>

                {/* Header */}
                <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 flex justify-between items-center flex-shrink-0">
                    <div className="text-white">
                        <h3 className="font-bold text-lg flex items-center gap-2">
                            <Users size={20} />
                            任务分发
                        </h3>
                        <p className="text-white/70 text-xs mt-0.5">将任务批量下发给多个执行负责人</p>
                    </div>
                    <button onClick={onClose} className="p-1 text-white/70 hover:text-white transition-colors rounded-full hover:bg-white/10">
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                    {/* Left: User Selection */}
                    <div className="flex-1 flex flex-col border-r border-gray-100 min-h-0 bg-gray-50/50">
                        <div className="p-4 border-b border-gray-100 bg-white">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                    type="text"
                                    placeholder="搜索姓名、部门..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    className="w-full pl-9 pr-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-2 custom-scrollbar space-y-1">
                            {filteredUsers.map(user => {
                                const isSelected = selectedUsers.includes(user.id);
                                return (
                                    <button
                                        key={user.id}
                                        onClick={() => toggleUser(user.id)}
                                        className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${isSelected ? 'bg-blue-50 border border-blue-200 shadow-sm' : 'hover:bg-white border border-transparent hover:shadow-sm'
                                            }`}
                                    >
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shadow-sm transition-colors ${isSelected ? 'bg-blue-500 text-white' : 'bg-white text-gray-500 border border-gray-100'
                                            }`}>
                                            {user.avatar ? <img src={user.avatar} className="w-full h-full object-cover rounded-xl" /> : user.real_name?.[0]}
                                        </div>
                                        <div className="flex-1 text-left min-w-0">
                                            <div className="flex justify-between items-center">
                                                <p className={`font-bold text-sm truncate ${isSelected ? 'text-blue-700' : 'text-gray-700'}`}>
                                                    {user.real_name}
                                                </p>
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? 'bg-blue-200/50 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>
                                                    {user.department_name || '未分配'}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-400 truncate">{user.position || '员工'}</p>
                                        </div>
                                        <div className={`flex-shrink-0 ${isSelected ? 'text-blue-500' : 'text-gray-300'}`}>
                                            {isSelected ? <CheckCircle2 size={20} fill="currentColor" className="text-white" /> : <Circle size={20} />}
                                        </div>
                                    </button>
                                );
                            })}
                            {filteredUsers.length === 0 && (
                                <div className="text-center py-10 text-gray-400">
                                    <p className="text-sm">未找到匹配人员</p>
                                </div>
                            )}
                        </div>

                        <div className="p-3 bg-white border-t border-gray-100 flex justify-between items-center text-xs text-gray-500">
                            <span>已选择 {selectedUsers.length} 人</span>
                            {selectedUsers.length > 0 && (
                                <button onClick={() => setSelectedUsers([])} className="text-red-500 hover:underline">清空</button>
                            )}
                        </div>
                    </div>

                    {/* Right: Settings */}
                    <div className="w-full md:w-80 flex-shrink-0 bg-white flex flex-col p-6 overflow-y-auto custom-scrollbar">
                        <div className="space-y-6">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">分发说明 (可选)</label>
                                <textarea
                                    value={instruction}
                                    onChange={e => setInstruction(e.target.value)}
                                    placeholder="输入分发给执行人的具体要求或说明..."
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 min-h-[100px] resize-none"
                                />
                                <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1">
                                    <AlertCircle size={10} />
                                    如果不填写，将默认使用当前任务描述
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">截止日期</label>
                                <div className="relative">
                                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                    <input
                                        type="date"
                                        value={dueDate}
                                        onChange={e => setDueDate(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">优先级</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {['normal', 'high', 'urgent'].map(p => (
                                        <button
                                            key={p}
                                            onClick={() => setPriority(p)}
                                            className={`py-2 rounded-lg text-sm font-bold transition-all border ${priority === p
                                                ? p === 'urgent' ? 'bg-red-50 border-red-500 text-red-600' : p === 'high' ? 'bg-orange-50 border-orange-500 text-orange-600' : 'bg-blue-50 border-blue-500 text-blue-600'
                                                : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                                                }`}
                                        >
                                            {p === 'urgent' ? '紧急' : p === 'high' ? '重要' : '普通'}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="mt-auto pt-8">
                            <button
                                onClick={handleConfirm}
                                disabled={selectedUsers.length === 0 || isDistributing}
                                className={`w-full py-3 rounded-xl font-bold text-white shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2 transition-all ${selectedUsers.length === 0 || isDistributing
                                    ? 'bg-gray-300 cursor-not-allowed shadow-none'
                                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:scale-[1.02] active:scale-[0.98]'
                                    }`}
                            >
                                {isDistributing ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        正在分发...
                                    </>
                                ) : (
                                    <>
                                        <Users size={18} />
                                        确认分发 ({selectedUsers.length}人)
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
