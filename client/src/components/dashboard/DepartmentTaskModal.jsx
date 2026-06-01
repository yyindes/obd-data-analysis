import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, AlertCircle, CheckCircle, User, Filter, Search, ArrowRight } from 'lucide-react';
import { tasksAPI } from '../../services/api';
import { useNavigate } from 'react-router-dom';

export default function DepartmentTaskModal({
    isOpen,
    onClose,
    departmentId,
    initialFilter = {} // { userId, userName, type: 'active' | 'overdue' | 'all' }
}) {
    const navigate = useNavigate();
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filterType, setFilterType] = useState(initialFilter.type || 'all');
    const [search, setSearch] = useState('');

    useEffect(() => {
        if (isOpen && departmentId) {
            loadDetails();
        }
    }, [isOpen, departmentId, initialFilter.userId, filterType]);

    const loadDetails = async () => {
        try {
            setLoading(true);
            const params = {
                limit: 100, // Reasonable limit for detailed view
                involved_user: initialFilter.userId // Use the new API filter
            };

            // If no specific user selected, maybe we show all department tasks?
            // But for "Drill Down", we usually focus on a user.
            // If userId is null, we might want "All Department Tasks".
            // Current core.js update handles "involved_user". 
            // To contextually filter by department, we should also pass department_id IF involved_user is null.
            if (!initialFilter.userId) {
                params.department_id = departmentId;
            }

            // Filter by status based on type
            if (filterType === 'active') {
                params.status = 'todo,pending,in_progress';
            } else if (filterType === 'overdue') {
                // API doesn't have "overdue" status, it's a logic check.
                // We fetch active tasks and filter client-side or use a backend flag if available.
                // For now, let's fetch active and filter locally.
                params.status = 'todo,pending,in_progress';
            } else if (filterType === 'completed') {
                params.status = 'completed';
            }

            const res = await tasksAPI.getAll(params);
            let data = res.data.data || [];

            // Client-side overdue filtering if needed
            if (filterType === 'overdue') {
                const now = new Date();
                data = data.filter(t => t.due_date && new Date(t.due_date) < now);
            }

            setTasks(data);
        } catch (error) {
            console.error('Failed to load tasks:', error);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const getStatusColor = (status) => {
        switch (status) {
            case 'completed': return 'bg-green-100 text-green-700';
            case 'in_progress': return 'bg-blue-100 text-blue-700';
            case 'pending': return 'bg-orange-100 text-orange-700';
            case 'cancelled': return 'bg-gray-100 text-gray-500';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    const getStatusLabel = (status) => {
        const map = {
            'todo': '待办',
            'pending': '待处理',
            'in_progress': '进行中',
            'completed': '已完成',
            'cancelled': '已取消'
        };
        return map[status] || status;
    };

    const filteredTasks = tasks.filter(t =>
        t.title.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">

                {/* Header */}
                <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            {initialFilter.userName ? `${initialFilter.userName} 的工作明细` : '部门工作明细'}
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">
                            {filterType === 'active' ? '进行中任务' : filterType === 'overdue' ? '逾期任务' : '全部任务'} · {tasks.length} 项
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                        <X size={20} className="text-gray-500" />
                    </button>
                </div>

                {/* Toolbar */}
                <div className="p-4 border-b border-gray-100 flex flex-wrap gap-4 items-center justify-between">
                    <div className="flex gap-2">
                        <button
                            onClick={() => setFilterType('all')}
                            className={`px-3 py-1.5 text-sm rounded-lg border ${filterType === 'all' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}
                        >
                            全部
                        </button>
                        <button
                            onClick={() => setFilterType('active')}
                            className={`px-3 py-1.5 text-sm rounded-lg border ${filterType === 'active' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200 hover:bg-blue-50'}`}
                        >
                            进行中
                        </button>
                        <button
                            onClick={() => setFilterType('overdue')}
                            className={`px-3 py-1.5 text-sm rounded-lg border ${filterType === 'overdue' ? 'bg-red-600 text-white border-red-600' : 'bg-white text-gray-600 border-gray-200 hover:bg-red-50'}`}
                        >
                            逾期
                        </button>
                    </div>

                    <div className="relative w-64">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="搜索任务标题..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-0">
                    {loading ? (
                        <div className="flex items-center justify-center h-64">
                            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : filteredTasks.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                                <Calendar size={32} className="text-gray-300" />
                            </div>
                            <p>暂无符合条件的任务</p>
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-gray-50 sticky top-0 z-10">
                                <tr>
                                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">任务标题</th>
                                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">截止日期</th>
                                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">优先级</th>
                                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">状态</th>
                                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">操作</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredTasks.map((task) => (
                                    <tr key={task.id} className="hover:bg-blue-50/30 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col">
                                                <span className="font-medium text-gray-900 group-hover:text-blue-700 transition-colors">{task.title}</span>
                                                <div className="flex items-center gap-2 mt-1">
                                                    {task.project_name && (
                                                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded">
                                                            {task.project_name}
                                                        </span>
                                                    )}
                                                    {/* Show if collaborated */}
                                                    {task.assignee_id !== initialFilter.userId && initialFilter.userId && (
                                                        <span className="text-[10px] px-1.5 py-0.5 bg-purple-100 text-purple-600 rounded flex items-center gap-1">
                                                            <User size={10} /> 协作
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2 text-sm text-gray-600">
                                                <Calendar size={14} className={new Date(task.due_date) < new Date() && task.status !== 'completed' ? 'text-red-500' : 'text-gray-400'} />
                                                <span className={new Date(task.due_date) < new Date() && task.status !== 'completed' ? 'text-red-600 font-medium' : ''}>
                                                    {task.due_date ? new Date(task.due_date).toLocaleDateString() : '无截止日期'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 text-xs rounded-md border ${task.priority === 'urgent' ? 'bg-red-50 text-red-600 border-red-100' :
                                                    task.priority === 'high' ? 'bg-orange-50 text-orange-600 border-orange-100' :
                                                        task.priority === 'medium' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                                            'bg-green-50 text-green-600 border-green-100'
                                                }`}>
                                                {task.priority === 'urgent' ? '紧急' : task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${getStatusColor(task.status)}`}>
                                                {getStatusLabel(task.status)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <button
                                                onClick={() => navigate(`/tasks/${task.id}`)}
                                                className="text-blue-600 hover:text-blue-800 text-sm font-medium flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                详情 <ArrowRight size={14} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
