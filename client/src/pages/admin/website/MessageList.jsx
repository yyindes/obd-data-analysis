import { useState, useEffect } from 'react';
import { Mail, Phone, Building, Building2, Calendar, CheckCircle, Trash2, Eye, Loader2, MessageSquare, Search, User, Clock, Inbox } from 'lucide-react';
import { websiteAPI } from '../../../services/api';
import toast from 'react-hot-toast';

export default function MessageList() {
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all'); // all, unread, read
    const [selectedMessage, setSelectedMessage] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchMessages();
    }, []);

    const fetchMessages = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getAdminMessages();
            setMessages(res.data);
            if (res.data.length > 0 && !selectedMessage) {
                // Optionally select first message? No, let user choose.
            }
        } catch (error) {
            toast.error('获取留言列表失败');
        } finally {
            setLoading(false);
        }
    };

    const handleStatusUpdate = async (id, newStatus) => {
        try {
            await websiteAPI.updateMessageStatus(id, newStatus);
            setMessages(messages.map(m => m.id === id ? { ...m, status: newStatus } : m));
            if (selectedMessage && selectedMessage.id === id) {
                setSelectedMessage({ ...selectedMessage, status: newStatus });
            }
            if (newStatus === 'read') {
                // toast.success('已标记为已读'); // Optional: reduce noise
            }
        } catch (error) {
            toast.error('更新状态失败');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('确定要删除这条留言吗？此操作不可恢复。')) return;
        try {
            await websiteAPI.deleteMessage(id);
            setMessages(messages.filter(m => m.id !== id));
            if (selectedMessage && selectedMessage.id === id) {
                setSelectedMessage(null);
            }
            toast.success('删除成功');
        } catch (error) {
            toast.error('删除失败');
        }
    };

    const filteredMessages = messages.filter(m => {
        const matchesFilter = filter === 'all' ? true : m.status === filter;
        const matchesSearch = (m.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.company?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.phone?.includes(searchTerm));
        return matchesFilter && matchesSearch;
    });

    const unreadCount = messages.filter(m => m.status === 'unread').length;

    return (
        <div className="p-6 h-[calc(100vh-64px)] max-w-[1600px] mx-auto flex flex-col">
            {/* Header Area */}
            <div className="flex justify-between items-end mb-6 shrink-0">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 mb-1 flex items-center gap-3">
                        留言管理
                        {unreadCount > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-red-600 text-xs font-bold border border-red-100">
                                {unreadCount} 条未读
                            </span>
                        )}
                    </h1>
                    <p className="text-slate-500 text-sm">管理官网收到的合作咨询与留言信息</p>
                </div>

                <div className="flex gap-3">
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={16} />
                        <input
                            type="text"
                            placeholder="搜索姓名、公司或电话..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
                        />
                    </div>
                    <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                        {['all', 'unread', 'read'].map((f) => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${filter === f
                                    ? 'bg-white text-blue-600 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
                                    }`}
                            >
                                {f === 'all' ? '全部' : f === 'unread' ? '未读' : '已读'}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex gap-6 flex-1 overflow-hidden">
                {/* List Column */}
                <div className="w-[400px] bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden shrink-0">
                    {loading ? (
                        <div className="flex justify-center items-center h-full">
                            <Loader2 className="animate-spin text-blue-600" size={32} />
                        </div>
                    ) : filteredMessages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-slate-400 p-8 text-center">
                            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                                <Inbox size={32} className="text-slate-300" />
                            </div>
                            <p className="font-medium">没有找到相关留言</p>
                            <p className="text-xs mt-1 text-slate-400">尝试调整筛选条件或等待新留言</p>
                        </div>
                    ) : (
                        <div className="overflow-y-auto flex-1 custom-scrollbar">
                            <div className="p-2 space-y-1">
                                {filteredMessages.map(msg => (
                                    <div
                                        key={msg.id}
                                        onClick={() => {
                                            setSelectedMessage(msg);
                                            if (msg.status === 'unread') handleStatusUpdate(msg.id, 'read');
                                        }}
                                        className={`group p-4 rounded-xl cursor-pointer transition-all border ${selectedMessage?.id === msg.id
                                            ? 'bg-blue-50/50 border-blue-200 shadow-sm'
                                            : 'border-transparent hover:bg-slate-50 hover:border-slate-100'
                                            }`}
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="flex items-center gap-2 overflow-hidden">
                                                {msg.status === 'unread' && (
                                                    <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0 animate-pulse" />
                                                )}
                                                <h3 className={`font-bold truncate ${msg.status === 'unread' ? 'text-slate-900' : 'text-slate-700'}`}>
                                                    {msg.name}
                                                </h3>
                                            </div>
                                            <span className="text-xs text-slate-400 shrink-0 font-mono">
                                                {new Date(msg.created_at).toLocaleDateString()}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2">
                                            <Building className="w-3 h-3" />
                                            <span className="truncate">{msg.company || '个人用户'}</span>
                                        </div>

                                        <p className={`text-sm line-clamp-2 ${msg.status === 'unread' ? 'text-slate-600' : 'text-slate-400'}`}>
                                            {msg.content}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Detail Column */}
                <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col relative">
                    {selectedMessage ? (
                        <>
                            {/* Detail Header */}
                            <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-start bg-slate-50/30">
                                <div className="flex gap-5">
                                    <div className={`w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold shadow-sm ${selectedMessage.status === 'unread'
                                        ? 'bg-blue-100 text-blue-600'
                                        : 'bg-slate-100 text-slate-500'
                                        }`}>
                                        {selectedMessage.name[0]}
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-bold text-slate-900 mb-1 flex items-center gap-3">
                                            {selectedMessage.name}
                                            <span className={`px-2 py-0.5 rounded text-xs font-medium border ${selectedMessage.status === 'unread'
                                                ? 'bg-blue-50 text-blue-600 border-blue-100'
                                                : 'bg-slate-50 text-slate-500 border-slate-100'
                                                }`}>
                                                {selectedMessage.status === 'unread' ? '未读' : '已读'}
                                            </span>
                                        </h2>
                                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-500">
                                            <div className="flex items-center gap-1.5">
                                                <Building2 size={14} className="text-slate-400" />
                                                {selectedMessage.company || '未提供公司信息'}
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <Phone size={14} className="text-slate-400" />
                                                <span className="font-mono text-slate-600 select-all">{selectedMessage.phone}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <Clock size={14} className="text-slate-400" />
                                                {new Date(selectedMessage.created_at).toLocaleString()}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <button
                                    onClick={() => handleDelete(selectedMessage.id)}
                                    className="group p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                    title="删除此留言"
                                >
                                    <Trash2 size={20} className="group-hover:scale-110 transition-transform" />
                                </button>
                            </div>

                            {/* Detail Content */}
                            <div className="flex-1 overflow-y-auto p-8 bg-white">
                                <div className="max-w-3xl">
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 block flex items-center gap-2">
                                        <MessageSquare size={12} />
                                        留言内容
                                    </label>
                                    <div className="prose prose-slate max-w-none">
                                        <p className="text-lg text-slate-800 leading-relaxed whitespace-pre-wrap">
                                            {selectedMessage.content}
                                        </p>
                                    </div>

                                    {/* Action Footer (Optional, for future Reply feature) */}
                                    <div className="mt-12 pt-8 border-t border-slate-100 text-slate-400 text-sm flex gap-2 items-center">
                                        <Mail size={14} />
                                        <span>如需回复用户，请直接拨打上方联系电话。</span>
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-slate-400 bg-slate-50/50">
                            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-6">
                                <MessageSquare size={32} className="text-slate-300" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-700 mb-2">查看留言详情</h3>
                            <p className="text-slate-500 max-w-xs text-center leading-relaxed">
                                点击左侧列表中的留言，即可在此处查看完整的详细内容和联系方式
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
