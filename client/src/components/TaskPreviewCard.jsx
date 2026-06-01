/**
 * TaskPreviewCard - 简版任务预览卡片
 * 用于在工作流审批页显示关联的任务信息
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Circle, Play, Send, XCircle, AlertCircle, Calendar, User, ArrowRight } from 'lucide-react';
import { tasksAPI } from '../services/api';

const STATUS_CONFIG = {
    pending: { label: '待处理', color: 'bg-gray-100 text-gray-700', icon: Circle },
    in_progress: { label: '进行中', color: 'bg-blue-100 text-blue-700', icon: Play },
    submitted: { label: '待验收', color: 'bg-orange-100 text-orange-700', icon: Send },
    completed: { label: '已完成', color: 'bg-green-100 text-green-700', icon: CheckCircle },
    cancelled: { label: '已取消', color: 'bg-red-100 text-red-700', icon: XCircle }
};

const PRIORITY_CONFIG = {
    high: { label: '高', color: 'text-orange-500 bg-orange-50' },
    urgent: { label: '紧急', color: 'text-red-500 bg-red-50' }
};

export default function TaskPreviewCard({ taskId }) {
    const [task, setTask] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!taskId) return;
        loadTask();
    }, [taskId]);

    const loadTask = async () => {
        try {
            const res = await tasksAPI.getOne(taskId);
            setTask(res.data);
        } catch (error) {
            console.error('Failed to load task preview:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div className="h-24 bg-gray-50 animate-pulse rounded-lg border border-gray-200" />;
    if (!task) return null;

    const StatusIcon = STATUS_CONFIG[task.status]?.icon || Circle;
    const statusConfig = STATUS_CONFIG[task.status] || STATUS_CONFIG.pending;
    const priorityConfig = PRIORITY_CONFIG[task.priority];

    return (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-sm transition-shadow">
            <div className="p-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className={`p-1 rounded-full ${statusConfig.color.split(' ')[0]}`}>
                        <StatusIcon className={`w-4 h-4 ${statusConfig.color.split(' ')[1]}`} />
                    </div>
                    <span className="text-sm font-medium text-gray-700">关联任务</span>
                </div>
                <Link
                    to={`/tasks/${taskId}`}
                    target="_blank"
                    className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1"
                >
                    查看详情 <ArrowRight className="w-3 h-3" />
                </Link>
            </div>

            <div className="p-4">
                <div className="flex items-start justify-between gap-4 mb-2">
                    <Link to={`/tasks/${taskId}`} target="_blank" className="font-medium text-gray-900 hover:text-blue-600 line-clamp-1">
                        {task.title}
                    </Link>
                    {priorityConfig && (
                        <span className={`text-xs px-2 py-0.5 rounded ${priorityConfig.color} whitespace-nowrap`}>
                            {priorityConfig.label}
                        </span>
                    )}
                </div>

                <p className="text-sm text-gray-500 line-clamp-2 mb-3">
                    {task.description || '无描述'}
                </p>

                <div className="flex items-center gap-4 text-xs text-gray-500">
                    <div className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        <span>{task.assignee_name || '未分配'}</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{task.due_date ? new Date(task.due_date).toLocaleDateString() : '无截止日期'}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
