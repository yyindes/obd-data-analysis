import { MessageSquare } from 'lucide-react';
import MentionInput from '../MentionInput';

export default function TaskComments({
    taskId,
    comments,
    handleAddComment,
    formatDate,
    user
}) {
    return (
        <div className="min-h-full flex flex-col animate-fade-in-up h-full">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 flex-1 flex flex-col h-full min-h-0">
                <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider mb-6 flex items-center gap-2 flex-shrink-0">
                    <MessageSquare size={18} className="text-blue-500" />
                    评论列表 ({comments.length})
                </h3>

                <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 mb-4 space-y-6">
                    {comments.length === 0 ? (
                        <div className="text-center py-12">
                            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3">
                                <MessageSquare size={24} className="text-gray-300" />
                            </div>
                            <p className="text-gray-400 text-sm">暂无评论</p>
                        </div>
                    ) : comments.map(comment => (
                        <div key={comment.id} className="group flex gap-4">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-sm ring-2 ring-white flex-shrink-0 mt-1">
                                {comment.user_name?.[0]}
                            </div>
                            <div className="flex-1 max-w-[calc(100%-3rem)]">
                                <div className="bg-gray-50 rounded-2xl rounded-tl-none p-4 group-hover:bg-gray-100 transition-colors">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-xs font-bold text-gray-700">{comment.user_name}</span>
                                        <span className="text-[10px] text-gray-400">{formatDate(comment.created_at)}</span>
                                    </div>
                                    <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap break-words">{comment.content}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="flex-shrink-0 pt-4 border-t border-gray-100 bg-white">
                    <div className="flex gap-3 items-start">
                        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 text-xs font-bold mt-1">
                            {user?.real_name?.[0]}
                        </div>
                        <div className="flex-1 relative">
                            <MentionInput
                                taskId={taskId}
                                placeholder="发表评论 (输入 @ 提及他人)..."
                                onSubmit={handleAddComment}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
