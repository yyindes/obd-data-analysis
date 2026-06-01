/**
 * TaskDependencies - 任务依赖管理组件
 * 显示和管理任务的前置依赖
 */

import { useState, useEffect } from 'react';
import { Link, GitBranch, Plus, X, AlertCircle, CheckCircle, Clock, Play } from 'lucide-react';
import api from '../services/api';

const STATUS_ICONS = {
    pending: Clock,
    in_progress: Play,
    completed: CheckCircle,
    cancelled: X
};

const STATUS_COLORS = {
    pending: 'text-gray-500',
    in_progress: 'text-blue-500',
    completed: 'text-green-500',
    cancelled: 'text-red-500'
};

export default function TaskDependencies({ taskId, canEdit = false, className = '' }) {
    const [dependencies, setDependencies] = useState([]);
    const [dependents, setDependents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [availableTasks, setAvailableTasks] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [adding, setAdding] = useState(false);

    useEffect(() => {
        if (!taskId) return;
        loadDependencies();
    }, [taskId]);

    const loadDependencies = async () => {
        try {
            const res = await api.get(`/tasks/${taskId}/dependencies`);
            setDependencies(res.data?.data?.dependencies || []);
            setDependents(res.data?.data?.dependents || []);
        } catch (error) {
            console.error('Failed to load dependencies:', error);
        } finally {
            setLoading(false);
        }
    };

    const searchTasks = async (query) => {
        if (!query || query.length < 2) {
            setAvailableTasks([]);
            return;
        }
        try {
            const res = await api.get(`/api/tasks?search=${encodeURIComponent(query)}&limit=10`);
            const tasks = (res.data?.data || []).filter(t =>
                t.id !== taskId &&
                !dependencies.some(d => d.depends_on === t.id)
            );
            setAvailableTasks(tasks);
        } catch (error) {
            console.error('Search failed:', error);
        }
    };

    const handleAddDependency = async (dependsOnId) => {
        setAdding(true);
        try {
            await api.post(`/api/tasks/${taskId}/dependencies`, {
                depends_on: dependsOnId,
                dependency_type: 'finish_to_start'
            });
            await loadDependencies();
            setShowAddModal(false);
            setSearchQuery('');
            setAvailableTasks([]);
        } catch (error) {
            alert(error.response?.data?.error || '添加依赖失败');
        } finally {
            setAdding(false);
        }
    };

    const handleRemoveDependency = async (depId) => {
        if (!confirm('确定移除此依赖？')) return;
        try {
            await api.delete(`/api/tasks/dependencies/${depId}`);
            await loadDependencies();
        } catch (error) {
            alert('移除依赖失败');
        }
    };

    if (loading) {
        return (
            <div className={`animate-pulse ${className}`}>
                <div className="bg-gray-100 rounded-lg p-4">
                    <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
            </div>
        );
    }

    if (dependencies.length === 0 && dependents.length === 0 && !canEdit) {
        return null;
    }

    return (
        <div className={className}>
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                {/* Header */}
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <GitBranch className="w-4 h-4 text-gray-500" />
                        <span className="font-medium text-gray-700">任务依赖</span>
                    </div>
                    {canEdit && (
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
                        >
                            <Plus className="w-4 h-4" />
                            添加前置
                        </button>
                    )}
                </div>

                <div className="p-4 space-y-4">
                    {/* Dependencies (Tasks this depends on) */}
                    {dependencies.length > 0 && (
                        <div>
                            <div className="text-xs text-gray-500 mb-2">前置任务 (需先完成)</div>
                            <div className="space-y-2">
                                {dependencies.map(dep => {
                                    const StatusIcon = STATUS_ICONS[dep.depends_on_status] || Clock;
                                    return (
                                        <div key={dep.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg group">
                                            <StatusIcon className={`w-4 h-4 ${STATUS_COLORS[dep.depends_on_status]}`} />
                                            <Link
                                                to={`/tasks/${dep.depends_on}`}
                                                className="flex-1 text-sm text-gray-700 hover:text-blue-600 truncate"
                                            >
                                                {dep.depends_on_title}
                                            </Link>
                                            {dep.depends_on_status !== 'completed' && (
                                                <span className="text-xs text-orange-500 flex items-center gap-1">
                                                    <AlertCircle className="w-3 h-3" /> 未完成
                                                </span>
                                            )}
                                            {canEdit && (
                                                <button
                                                    onClick={() => handleRemoveDependency(dep.id)}
                                                    className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Dependents (Tasks that depend on this) */}
                    {dependents.length > 0 && (
                        <div>
                            <div className="text-xs text-gray-500 mb-2">后续任务 (等待本任务)</div>
                            <div className="space-y-2">
                                {dependents.map(dep => {
                                    const StatusIcon = STATUS_ICONS[dep.dependent_status] || Clock;
                                    return (
                                        <div key={dep.id} className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg">
                                            <StatusIcon className={`w-4 h-4 ${STATUS_COLORS[dep.dependent_status]}`} />
                                            <Link
                                                to={`/tasks/${dep.task_id}`}
                                                className="flex-1 text-sm text-gray-700 hover:text-blue-600 truncate"
                                            >
                                                {dep.dependent_title}
                                            </Link>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {dependencies.length === 0 && dependents.length === 0 && (
                        <div className="text-sm text-gray-400 text-center py-2">
                            暂无依赖关系
                        </div>
                    )}
                </div>

                {/* Add Dependency Modal */}
                {showAddModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
                            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                                <h3 className="font-semibold">添加前置任务</h3>
                                <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="p-4">
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        searchTasks(e.target.value);
                                    }}
                                    placeholder="搜索任务..."
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    autoFocus
                                />
                                <div className="mt-3 max-h-60 overflow-auto">
                                    {availableTasks.map(task => (
                                        <button
                                            key={task.id}
                                            onClick={() => handleAddDependency(task.id)}
                                            disabled={adding}
                                            className="w-full text-left p-2 hover:bg-gray-100 rounded-lg flex items-center gap-2"
                                        >
                                            <span className="flex-1 truncate text-sm">{task.title}</span>
                                            <span className="text-xs text-gray-400">{task.status}</span>
                                        </button>
                                    ))}
                                    {searchQuery.length >= 2 && availableTasks.length === 0 && (
                                        <div className="text-sm text-gray-400 text-center py-4">未找到任务</div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
