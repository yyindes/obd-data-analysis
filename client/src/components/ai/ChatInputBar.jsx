/**
 * ChatInputBar - AI 聊天输入框组件
 * 提取自 AIAssistant.jsx，包含快捷操作栏、输入框和键盘提示
 */
import { useRef, useEffect } from 'react';
import {
    Send, Square, Calendar, FileText, BookOpen, Sparkles, Lightbulb, Paperclip, X, Loader
} from 'lucide-react';
import axios from 'axios'; // Ensure axios is imported or use fetch

export default function ChatInputBar({
    input,
    setInput,
    isStreaming,
    loading,
    onSend,
    onStop,
    onShowPrompts,
    usePrompt
}) {
    const textareaRef = useRef(null);
    const fileInputRef = useRef(null);
    const [isUploading, setIsUploading] = React.useState(false);
    const [attachment, setAttachment] = React.useState(null); // { file_id, url, name }

    // 自动调整输入框高度
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 128) + 'px';
        }
    }, [input]);

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendWithAttachment();
        }
        if (e.key === 'Escape' && isStreaming) {
            onStop();
        }
    };

    // 文件上传处理
    const handleFileSelect = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsUploading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            // Call Agent API Upload
            // Assuming proxy is set up or using direct path
            const res = await axios.post('/api/agent/v1/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (res.data.success) {
                setAttachment({
                    file_id: res.data.file_id,
                    url: res.data.url,
                    name: file.name
                });
            }
        } catch (error) {
            console.error('Upload failed:', error);
            // toast.error('Upload failed');
        } finally {
            setIsUploading(false);
            // Clear input
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const clearAttachment = () => {
        setAttachment(null);
    };

    const handleSendWithAttachment = () => {
        if (attachment) {
            // Append attachment context to the input
            // The agent will see this and decide to use analyze_image tool
            const contextMsg = `\n\n[Context: User uploaded file "${attachment.name}" (ID: ${attachment.file_id}). If asked to analyze it, use the 'analyze_image' tool with this file_id.]`;

            // We need to modify the input sent to onSend, but onSend takes no args (uses parent state).
            // Wait, parent uses 'input' state. We can't modify 'input' state cleanly here inside onSend without changing UI.
            // Better: update 'input' state before sending? Or just pass arg if onSend supports it.
            // Looking at AIAssistant.jsx, handleSend(retryMessage) takes an arg.
            // So we can call onSend(input + contextMsg).
            onSend(input + contextMsg);
            setAttachment(null); // Clear after send
        } else {
            onSend();
        }
    };

    return (
        <div className="p-4 bg-white/80 backdrop-blur-sm border-t border-gray-200">
            {/* 快捷操作区 */}
            <div className="flex gap-2 mb-3 overflow-x-auto pb-1 scrollbar-hide">
                <button
                    onClick={() => usePrompt('查看我今天的工作安排')}
                    className="flex-shrink-0 px-3 py-1.5 bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 text-indigo-600 text-xs rounded-full border border-indigo-100 transition-all hover:shadow-sm"
                >
                    📅 今日安排
                </button>
                <button
                    onClick={() => usePrompt('帮我生成本周工作周报')}
                    className="flex-shrink-0 px-3 py-1.5 bg-gradient-to-r from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100 text-emerald-600 text-xs rounded-full border border-emerald-100 transition-all hover:shadow-sm"
                >
                    📝 生成周报
                </button>
                <button
                    onClick={() => usePrompt('分析最新周报的关键数据')}
                    className="flex-shrink-0 px-3 py-1.5 bg-gradient-to-r from-purple-50 to-violet-50 hover:from-purple-100 hover:to-violet-100 text-violet-600 text-xs rounded-full border border-violet-100 transition-all hover:shadow-sm"
                >
                    📊 周报分析
                </button>
                <button
                    onClick={() => usePrompt('查看待办任务清单')}
                    className="flex-shrink-0 px-3 py-1.5 bg-gradient-to-r from-orange-50 to-amber-50 hover:from-orange-100 hover:to-amber-100 text-amber-600 text-xs rounded-full border border-amber-100 transition-all hover:shadow-sm"
                >
                    ✅ 待办任务
                </button>
                <button
                    onClick={onShowPrompts}
                    className="flex-shrink-0 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-500 text-xs rounded-full border border-gray-200 transition-all hover:shadow-sm flex items-center gap-1"
                >
                    <Lightbulb size={12} />
                    更多模板
                </button>
            </div>

            {/* 输入框容器 */}
            <div className="relative group">
                <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-2xl opacity-0 group-focus-within:opacity-20 blur transition-opacity duration-300" />

                {/* 附件预览 */}
                {attachment && (
                    <div className="absolute bottom-full left-0 mb-2 p-2 bg-white rounded-lg shadow-lg border border-gray-100 flex items-center gap-2 z-10 animate-fade-in-up">
                        <div className="w-10 h-10 bg-gray-100 rounded flex items-center justify-center overflow-hidden">
                            {attachment.name.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                                <img src={attachment.url} alt="preview" className="w-full h-full object-cover" />
                            ) : (
                                <FileText size={20} className="text-gray-400" />
                            )}
                        </div>
                        <div className="text-xs text-gray-600 max-w-[150px] truncate">{attachment.name}</div>
                        <button onClick={clearAttachment} className="p-1 hover:bg-gray-100 rounded-full text-gray-400 hover:text-red-500">
                            <X size={14} />
                        </button>
                    </div>
                )}

                <div className="relative flex items-end gap-3 bg-white rounded-2xl border border-gray-200 group-focus-within:border-indigo-300 group-focus-within:shadow-lg group-focus-within:shadow-indigo-100 transition-all duration-200 p-2">
                    {/* 上传按钮 */}
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className="p-2.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
                        title="上传图片/文件"
                    >
                        {isUploading ? <Loader size={20} className="animate-spin text-indigo-500" /> : <Paperclip size={20} />}
                    </button>

                    <textarea
                        ref={textareaRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyPress}
                        placeholder="输入你的问题，我来帮你解答..."
                        rows={1}
                        disabled={isStreaming}
                        className="flex-1 resize-none px-3 py-2.5 bg-transparent border-0 focus:ring-0 focus:outline-none transition-all max-h-32 disabled:text-gray-400 text-sm text-gray-700 placeholder:text-gray-400"
                        style={{ minHeight: '44px' }}
                    />

                    {/* 按钮组 */}
                    <div className="flex items-center gap-2 pb-1">
                        {isStreaming ? (
                            <button
                                onClick={onStop}
                                className="w-10 h-10 bg-gradient-to-r from-red-500 to-rose-500 text-white rounded-xl hover:shadow-lg hover:shadow-red-200 flex items-center justify-center transition-all duration-200 active:scale-95"
                            >
                                <Square size={16} className="fill-current" />
                            </button>
                        ) : (
                            <button
                                onClick={handleSendWithAttachment}
                                disabled={!(input || '').trim() && !attachment || loading || isUploading}
                                className="w-10 h-10 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 text-white rounded-xl hover:shadow-lg hover:shadow-indigo-200 disabled:opacity-40 disabled:hover:shadow-none flex items-center justify-center transition-all duration-200 active:scale-95 disabled:active:scale-100"
                            >
                                <Send size={16} />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* 文件上传输入框 (隐藏) */}
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="hidden"
                accept="image/*,application/pdf"
            />

            {/* 底部提示与快捷操作 */}
            <div className="flex items-center justify-between mt-2">
                {/* 快捷操作按钮 */}
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                    <button onClick={() => usePrompt('查看我今天的工作安排')} className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg text-xs whitespace-nowrap transition-colors">
                        <Calendar size={12} />今日安排
                    </button>
                    <button onClick={() => usePrompt('帮我生成本周工作周报')} className="flex items-center gap-1 px-2.5 py-1 bg-green-50 hover:bg-green-100 text-green-600 rounded-lg text-xs whitespace-nowrap transition-colors">
                        <FileText size={12} />生成周报
                    </button>
                    <button onClick={() => usePrompt('深度分析最新周报')} className="flex items-center gap-1 px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded-lg text-xs whitespace-nowrap transition-colors">
                        <BookOpen size={12} />周报分析
                    </button>
                    <button onClick={onShowPrompts} className="flex items-center gap-1 px-2.5 py-1 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-lg text-xs whitespace-nowrap transition-colors">
                        <Sparkles size={12} />更多模板
                    </button>
                </div>
                {/* 键盘提示 */}
                <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-[10px] text-gray-400 flex items-center gap-1">
                        <kbd className="px-1.5 py-0.5 bg-gray-100 rounded text-[9px] font-mono">Enter</kbd> 发送
                    </span>
                    <span className="text-[10px] text-gray-400 flex items-center gap-1">
                        <kbd className="px-1.5 py-0.5 bg-gray-100 rounded text-[9px] font-mono">Shift+Enter</kbd> 换行
                    </span>
                    {isStreaming && (
                        <span className="text-[10px] text-red-400 flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-red-50 rounded text-[9px] font-mono">Esc</kbd> 停止
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}
