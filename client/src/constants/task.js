import { Circle, Play, Send, CheckCircle, XCircle } from 'lucide-react';

export const ACTION_LABELS = {
    created: '创建任务',
    updated: '更新任务',
    status_changed: '变更状态',
    commented: '添加评论',
    attached: '上传附件',
    progress_node_added: '添加进度',
    submitted: '提交成果',
    reviewed: '验收任务',
    progress_updated: '更新进度',
    collaboration_requested: '申请协作',
    collaboration_approved: '审批协作',
    collaboration_rejected: '拒绝协作'
};

export const STATUS_CONFIG = {
    pending: { label: '待处理', color: 'bg-gray-100 text-gray-700', icon: Circle, bg: 'bg-gray-100' },
    in_progress: { label: '进行中', color: 'bg-blue-100 text-blue-700', icon: Play, bg: 'bg-blue-100' },
    submitted: { label: '待验收', color: 'bg-orange-100 text-orange-700', icon: Send, bg: 'bg-orange-100' },
    completed: { label: '已完成', color: 'bg-green-100 text-green-700', icon: CheckCircle, bg: 'bg-green-100' },
    cancelled: { label: '已取消', color: 'bg-red-100 text-red-700', icon: XCircle, bg: 'bg-red-100' }
};

export const PRIORITY_CONFIG = {
    low: { label: '低', color: 'text-gray-500', bg: 'bg-gray-100' },
    medium: { label: '中', color: 'text-blue-500', bg: 'bg-blue-100' },
    high: { label: '高', color: 'text-orange-500', bg: 'bg-orange-100' },
    urgent: { label: '紧急', color: 'text-red-500', bg: 'bg-red-100' }
};
