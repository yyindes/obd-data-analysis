/**
 * WorkflowStatusCard - 任务详情页的工作流状态卡片
 * 显示与任务关联的所有工作流审批状态
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle, XCircle, AlertCircle, ChevronRight, FileText } from 'lucide-react';
import api from '../services/api';

const STATUS_CONFIG = {
    pending: { label: '审批中', color: 'text-yellow-600 bg-yellow-50', icon: Clock },
    approved: { label: '已通过', color: 'text-green-600 bg-green-50', icon: CheckCircle },
    rejected: { label: '已拒绝', color: 'text-red-600 bg-red-50', icon: XCircle },
    cancelled: { label: '已取消', color: 'text-gray-600 bg-gray-50', icon: XCircle }
};

export default function WorkflowStatusCard({ taskId }) {
    const [workflows, setWorkflows] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!taskId) return;

        const loadWorkflows = async () => {
            try {
                // 查询与该任务关联的工作流
                const res = await api.get(`/tasks/${taskId}/workflows`);
                setWorkflows(res.data?.data || []);
            } catch (error) {
                console.error('Failed to load task workflows:', error);
            } finally {
                setLoading(false);
            }
        };

        loadWorkflows();
    }, [taskId]);

    if (loading) {
        return (
            <div className="bg-white rounded-lg border border-gray-200 p-4 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                <div className="h-3 bg-gray-100 rounded w-2/3"></div>
            </div>
        );
    }

    if (workflows.length === 0) {
        return null; // 无关联工作流时不显示
    }

    return (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center gap-2">
                <FileText className="w-4 h-4 text-gray-500" />
                <span className="font-medium text-gray-700">关联审批</span>
                <span className="text-xs text-gray-500 ml-auto">{workflows.length} 条记录</span>
            </div>

            <div className="divide-y divide-gray-100">
                {workflows.map((wf) => {
                    const config = STATUS_CONFIG[wf.status] || STATUS_CONFIG.pending;
                    const StatusIcon = config.icon;

                    return (
                        <Link
                            key={wf.id}
                            to={`/workflow/requests/${wf.id}`}
                            className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors"
                        >
                            <div className={`p-1.5 rounded-full ${config.color}`}>
                                <StatusIcon className="w-4 h-4" />
                            </div>

                            <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-gray-900 truncate">
                                    {wf.title || wf.template_name}
                                </div>
                                <div className="text-xs text-gray-500">
                                    {wf.applicant_name} · {new Date(wf.created_at).toLocaleDateString('zh-CN')}
                                </div>
                            </div>

                            <div className={`text-xs px-2 py-0.5 rounded ${config.color}`}>
                                {config.label}
                            </div>

                            <ChevronRight className="w-4 h-4 text-gray-400" />
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
