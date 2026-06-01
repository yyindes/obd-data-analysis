import { Activity } from 'lucide-react';
import { ACTION_LABELS } from '../../constants/task';

export default function TaskLogs({ logs, formatDate }) {
    return (
        <div className="h-full flex flex-col animate-fade-in-up">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex-1 flex flex-col h-full min-h-0">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider flex items-center gap-2">
                        <Activity size={16} className="text-blue-500" />
                        操作日志
                    </h3>
                    <span className="text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded-full">{logs.length} 条记录</span>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 -mr-2">
                    <div className="relative space-y-0 pl-2">
                        {/* Timeline vertical line */}
                        <div className="absolute left-[19px] top-2 bottom-4 w-px bg-gray-100"></div>

                        {logs.map((log, idx) => {
                            // Simple hash for avatar color if no avatar
                            const userName = log.user_name || 'Unknown';
                            const avatar = log.avatar;
                            const bgColor = ['bg-blue-100', 'bg-green-100', 'bg-purple-100', 'bg-orange-100', 'bg-pink-100'][userName.length % 5];
                            const textColor = ['text-blue-600', 'text-green-600', 'text-purple-600', 'text-orange-600', 'text-pink-600'][userName.length % 5];

                            const getLogContent = (log) => {
                                switch (log.action) {
                                    case 'progress_updated':
                                        return `更新进度: ${log.old_value || '0%'} ➔ ${log.new_value}`;
                                    case 'submitted':
                                        return `提交了任务成果: ${log.new_value || ''}`;
                                    case 'reviewed':
                                        return `验收任务: ${log.new_value}`;
                                    case 'commented':
                                        return `发表评论: ${log.new_value}`;
                                    case 'status_updated':
                                        return `更新状态: ${log.old_value} ➔ ${log.new_value}`;
                                    case 'progress_node_added':
                                        return `更新进展: ${log.new_value}`;
                                    case 'collaborator_added':
                                    case 'collaboration_requested':
                                        return `申请添加协作者: ${log.new_value}`;
                                    case 'collaboration_approved':
                                        return `协作申请已通过`;
                                    case 'collaboration_rejected':
                                        return `协作申请被拒绝: ${log.new_value}`;
                                    case 'attached':
                                        return `上传了附件: ${log.new_value}`;
                                    case 'attachment_deleted':
                                        return `删除了附件: ${log.old_value}`;
                                    default:
                                        return log.action || '未知操作';
                                }
                            };

                            return (
                                <div key={log.id} className="relative pl-10 pb-6 group">
                                    {/* Timeline dot/Avatar */}
                                    <div className={`absolute left-0 top-0 w-9 h-9 rounded-full border-2 border-white shadow-sm flex items-center justify-center z-10 ${bgColor} ${textColor} text-xs font-bold overflow-hidden`}>
                                        {avatar ? (
                                            <img src={avatar} alt={userName} className="w-full h-full object-cover" />
                                        ) : (
                                            userName.charAt(0)
                                        )}
                                    </div>

                                    <div className="bg-gray-50/50 rounded-xl p-3 border border-gray-100/50 hover:bg-gray-50 hover:border-gray-200 transition-colors">
                                        <div className="flex justify-between items-start mb-1">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-gray-800 text-sm">{userName}</span>
                                                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-white border border-gray-200 text-gray-500 shadow-sm">
                                                    {ACTION_LABELS[log.action] || log.action}
                                                </span>
                                            </div>
                                            <span className="text-xs text-gray-400 whitespace-nowrap ml-2 font-mono">
                                                {formatDate(log.created_at)}
                                            </span>
                                        </div>

                                        <div className="text-sm text-gray-600 mt-1.5 leading-relaxed bg-white/60 p-2 rounded-lg border border-dashed border-gray-200">
                                            {getLogContent(log)}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {logs.length === 0 && (
                        <div className="text-center py-16 flex flex-col items-center justify-center">
                            <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mb-3">
                                <Activity className="w-6 h-6 text-gray-300" />
                            </div>
                            <p className="text-gray-400 text-sm">暂无操作日志</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
