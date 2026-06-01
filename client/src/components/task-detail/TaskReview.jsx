import { Link } from 'react-router-dom';
import { Award, GitBranch, ChevronRight, Star, ThumbsUp, ThumbsDown } from 'lucide-react';
import { STATUS_CONFIG } from '../../constants/task';

export default function TaskReview({
    task,
    taskWorkflows,
    handleReview,
    reviewComment,
    setReviewComment,
    reviewScore,
    setReviewScore,
    canReview,
    formatDate
}) {
    return (
        <div className="min-h-full flex flex-col gap-6 animate-fade-in-up">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 flex-1">
                {/* Review Status Card */}
                <div className="flex items-center gap-3 mb-8">
                    <div className={`p-2 ${task.status === 'completed' ? 'bg-green-50' : task.status === 'submitted' ? 'bg-orange-50' : 'bg-gray-50'} rounded-xl`}>
                        <Award size={20} className={task.status === 'completed' ? 'text-green-600' : task.status === 'submitted' ? 'text-orange-600' : 'text-gray-400'} />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-800">验收状态</h3>
                        <span className={`text-sm ${STATUS_CONFIG[task.status]?.color} px-2 py-0.5 rounded-lg`}>
                            {STATUS_CONFIG[task.status]?.label}
                        </span>
                    </div>
                </div>

                {/* Workflow Approval Status */}
                {taskWorkflows.length > 0 ? (
                    <div className="mb-8 p-5 bg-gradient-to-br from-indigo-50/50 to-purple-50/50 rounded-2xl border border-indigo-100">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <GitBranch size={16} className="text-indigo-600" />
                                <span className="text-xs font-bold text-indigo-600 uppercase">工作流审批</span>
                            </div>
                            <Link
                                to={`/workflow/${taskWorkflows[0].id}`}
                                className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                            >
                                查看详情 <ChevronRight size={14} />
                            </Link>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className={`px-3 py-1 rounded-lg text-sm font-bold ${taskWorkflows[0].status === 'approved' ? 'bg-green-100 text-green-700' :
                                taskWorkflows[0].status === 'rejected' ? 'bg-red-100 text-red-700' :
                                    'bg-blue-100 text-blue-700'
                                }`}>
                                {taskWorkflows[0].status === 'pending' ? '审批中' :
                                    taskWorkflows[0].status === 'approved' ? '已通过' :
                                        taskWorkflows[0].status === 'rejected' ? '已驳回' : '未知状态'}
                            </div>
                            <span className="text-xs text-gray-500">
                                {formatDate(taskWorkflows[0].created_at)} 提交
                            </span>
                        </div>
                    </div>
                ) : (
                    <div className="mb-8 p-5 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-center">
                        <span className="text-xs text-gray-400">无关联的系统审批流</span>
                    </div>
                )}

                {/* Manual Review Form */}
                {canReview ? (
                    <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100">
                        <h4 className="font-bold text-gray-800 text-sm mb-4">验收反馈</h4>
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-gray-400 mb-2 block">评分</label>
                                <div className="flex gap-2">
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button
                                            key={star}
                                            onClick={() => setReviewScore(star)}
                                            className={`transition-all ${star <= reviewScore ? 'text-yellow-400 scale-110' : 'text-gray-300 hover:text-yellow-200'}`}
                                        >
                                            <Star size={24} fill="currentColor" />
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-400 mb-2 block">评语</label>
                                <textarea
                                    value={reviewComment}
                                    onChange={(e) => setReviewComment(e.target.value)}
                                    placeholder="请输入验收评语..."
                                    className="w-full p-3 bg-white border border-gray-200 rounded-xl resize-none h-24 text-sm focus:ring-2 focus:ring-blue-100 outline-none"
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={() => handleReview(false)}
                                    className="flex-1 py-2.5 bg-white border border-red-100 text-red-600 rounded-xl font-bold hover:bg-red-50 transition-all flex items-center justify-center gap-2"
                                >
                                    <ThumbsDown size={16} /> 驳回重做
                                </button>
                                <button
                                    onClick={() => handleReview(true)}
                                    className="flex-[2] py-2.5 bg-green-500 text-white rounded-xl font-bold hover:bg-green-600 transition-all shadow-md active:scale-95 flex items-center justify-center gap-2"
                                >
                                    <ThumbsUp size={16} /> 通过验收
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    task.review_result && (
                        <div className="bg-green-50/50 rounded-2xl p-6 border border-green-100">
                            <h4 className="font-bold text-green-800 text-sm mb-3">验收结果</h4>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="flex">
                                    {[...Array(5)].map((_, i) => (
                                        <Star key={i} size={14} className={i < task.review_score ? "text-yellow-400 fill-current" : "text-gray-300"} />
                                    ))}
                                </div>
                                <span className="text-xs text-green-600 font-bold">{task.review_score}分</span>
                            </div>
                            <p className="text-sm text-gray-600 italic">"{task.review_comment}"</p>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}
