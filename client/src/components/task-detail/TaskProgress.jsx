import { Upload, X, ListChecks, AlertCircle } from 'lucide-react';

export default function TaskProgress({
    newProgress,
    setNewProgress,
    progressNodeInput,
    setProgressNodeInput,
    stageFiles,
    setStageFiles,
    progressNodes,
    handleUpdateProgress,
    formatDate,
    canUpdate = true,
    subtasks = []
}) {
    const hasSubtasks = subtasks.length > 0;
    const effectiveCanUpdate = canUpdate && !hasSubtasks;

    return (
        <div className="min-h-full flex flex-col gap-6 animate-fade-in-up">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 flex-1">
                <div className="flex justify-between items-center mb-6">
                    <div className="flex flex-col">
                        <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">任务进度</h3>
                        {hasSubtasks && (
                            <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full mt-1 inline-block w-fit">
                                🔄 进度由 {subtasks.length} 个子任务自动驱动
                            </span>
                        )}
                    </div>
                    <span className={`text-2xl font-bold ${hasSubtasks ? 'text-blue-500' : 'text-blue-600'}`}>{newProgress}%</span>
                </div>
                <div className={`h-6 bg-gray-100 rounded-full overflow-hidden mb-8 relative group ${hasSubtasks ? 'opacity-80' : ''}`}>
                    <div className={`absolute top-0 left-0 h-full transition-all duration-150 ${hasSubtasks ? 'bg-blue-400' : 'bg-blue-600'}`} style={{ width: `${newProgress}%` }} />
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={newProgress}
                        onChange={(e) => setNewProgress(parseInt(e.target.value))}
                        disabled={!effectiveCanUpdate}
                        className={`absolute inset-0 w-full h-full opacity-0 z-10 ${effectiveCanUpdate ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                        title={hasSubtasks ? "进度由子任务自动计算" : (canUpdate ? "拖动调整进度" : "无权修改进度")}
                    />
                    {!hasSubtasks && canUpdate && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-20">
                            <span className="text-xs font-bold text-gray-600 bg-white/80 px-2 py-0.5 rounded shadow-sm">拖动调整: {newProgress}%</span>
                        </div>
                    )}
                </div>

                {canUpdate ? (
                    <div className="space-y-4">
                        <div className="relative">
                            <textarea
                                value={progressNodeInput}
                                onChange={(e) => setProgressNodeInput(e.target.value)}
                                placeholder={hasSubtasks ? "填写当前阶段的统筹/协作记录..." : (newProgress === 100 ? "请详细描述您的最终工作成果... (将提交验收)" : "更新进度说明...")}
                                className={`w-full p-4 border rounded-xl resize-none h-32 text-sm transition-all outline-none ${newProgress === 100 ? 'bg-green-50 border-green-200 focus:bg-white focus:ring-2 focus:ring-green-500/20' : 'bg-gray-50 border-gray-200 focus:bg-white'}`}
                            />
                            {hasSubtasks && (
                                <div className="absolute top-2 right-2 flex items-center gap-1 text-[10px] text-gray-400 font-bold bg-white/80 px-2 py-1 rounded-lg border border-gray-100">
                                    <ListChecks size={12} />
                                    <span>统筹模式</span>
                                </div>
                            )}
                        </div>
                        <div className="flex gap-3">
                            <label className={`flex-1 flex items-center justify-center gap-2 px-4 bg-white border border-dashed rounded-xl cursor-pointer transition-all ${newProgress === 100 ? 'border-green-300 hover:bg-green-50/50' : 'border-gray-300 hover:bg-gray-50'}`}>
                                <Upload size={14} className={newProgress === 100 ? "text-green-500" : "text-gray-400"} />
                                <span className={`text-xs truncate ${newProgress === 100 ? 'text-green-600' : 'text-gray-500'}`}>{stageFiles.length > 0 ? `已选 ${stageFiles.length} 个文件` : (newProgress === 100 ? '上传最终成果文件' : '上传阶段成果')}</span>
                                <input type="file" multiple className="hidden" onChange={(e) => setStageFiles(Array.from(e.target.files || []))} />
                            </label>
                            <button
                                onClick={handleUpdateProgress}
                                className={`px-8 py-3 text-white rounded-xl text-sm font-bold shadow-md transition-all active:scale-95 ${newProgress === 100 ? 'bg-green-600 hover:bg-green-700 shadow-green-200' : 'bg-blue-600 hover:bg-blue-700'}`}
                            >
                                {hasSubtasks ? '提交统筹进度记录' : (newProgress === 100 ? '提交最终成果' : '更新进度')}
                            </button>
                        </div>
                        {hasSubtasks && (
                            <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100/50">
                                <AlertCircle size={14} />
                                <span className="text-[10px] font-bold">提示：当前任务通过子任务进度自动同步。提交进度说明不会改变百分比数值。</span>
                            </div>
                        )}
                        {stageFiles.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {stageFiles.map((f, idx) => (
                                    <span key={idx} className="inline-flex items-center px-2 py-1 bg-blue-50 text-blue-700 text-[10px] rounded-lg border border-blue-100">
                                        {f.name}
                                        <button onClick={() => setStageFiles(stageFiles.filter((_, i) => i !== idx))} className="ml-1.5"><X size={10} /></button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="bg-orange-50 border border-orange-100 p-4 rounded-2xl flex items-center gap-3">
                        <AlertCircle size={18} className="text-orange-500" />
                        <p className="text-xs text-orange-600 font-medium">您是该任务的协作者，仅负责人可更新任务进度。</p>
                    </div>
                )}

                <div className="mt-10 pt-10 border-t border-gray-100">
                    <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider mb-6 flex items-center gap-2">
                        <ListChecks size={18} className="text-blue-500" />
                        进度记录 ({progressNodes.length})
                    </h3>
                    <div className="space-y-4 relative ml-2">
                        <div className="absolute left-[19px] top-2 bottom-4 w-px bg-gray-100"></div>
                        {progressNodes.slice().reverse().map((node, idx) => {
                            const userName = node.created_by_name || 'Unknown';
                            const avatar = node.created_by_avatar;
                            const bgColor = ['bg-blue-100', 'bg-green-100', 'bg-purple-100', 'bg-orange-100', 'bg-pink-100'][userName.length % 5];
                            const textColor = ['text-blue-600', 'text-green-600', 'text-purple-600', 'text-orange-600', 'text-pink-600'][userName.length % 5];

                            return (
                                <div key={node.id} className="relative pl-10 pb-6 group">
                                    <div className={`absolute left-0 top-0 w-9 h-9 rounded-full border-2 border-white shadow-sm flex items-center justify-center z-10 ${bgColor} ${textColor} text-xs font-bold overflow-hidden`}>
                                        {avatar ? (
                                            <img src={avatar} alt={userName} className="w-full h-full object-cover" />
                                        ) : (
                                            userName.charAt(0)
                                        )}
                                    </div>

                                    <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100/50 hover:bg-gray-50 hover:border-gray-200 transition-colors">
                                        <div className="flex justify-between items-center mb-2">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-gray-800 text-sm">{userName}</span>
                                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">{node.progress}%</span>
                                            </div>
                                            <span className="text-[10px] text-gray-400 font-mono">{formatDate(node.created_at)}</span>
                                        </div>
                                        <p className="text-gray-700 text-sm leading-relaxed">{node.content}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
