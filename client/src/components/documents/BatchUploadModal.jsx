import { useState, useRef, useCallback } from 'react';
import { Upload, X, FileText, File, RefreshCw, CheckCircle, XCircle, Zap, Bot, ArrowRight } from 'lucide-react';
import { uploadAPI } from '../../services/api';
import toast from 'react-hot-toast';

/**
 * 批量上传弹窗组件
 * @param {Object} props
 * @param {boolean} props.show - 是否显示
 * @param {Array} props.categories - 分类列表
 * @param {function} props.getSortedCategories - 获取排序后的分类
 * @param {function} props.onClose - 关闭回调
 * @param {function} props.onSuccess - 上传成功回调
 */
export default function BatchUploadModal({
    show,
    categories = [],
    getSortedCategories,
    onClose,
    onSuccess
}) {
    const [files, setFiles] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [currentFile, setCurrentFile] = useState('');
    const [stage, setStage] = useState('upload'); // 'upload' | 'parse' | 'ai_analysis'
    const [category, setCategory] = useState('');
    const [results, setResults] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const inputRef = useRef(null);

    // AI 反馈文案
    const [aiMessage, setAiMessage] = useState('');

    if (!show) return null;

    const handleClose = () => {
        setFiles([]);
        setResults(null);
        setStage('upload');
        setCurrentFile('');
        setAiMessage('');
        onClose();
    };

    // 拖拽处理
    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const droppedFiles = Array.from(e.dataTransfer.files).filter(file => {
            // 简单的格式过滤
            return /\.(pdf|docx|doc|xlsx|xls|txt|md|csv|pptx|ppt|jpg|jpeg|png)$/i.test(file.name);
        });

        if (droppedFiles.length > 0) {
            setFiles(prev => [...prev, ...droppedFiles]);
            toast.success(`已添加 ${droppedFiles.length} 个文件`);
        } else {
            toast.error('不支持的文件格式');
        }
    };

    const handleUpload = async () => {
        if (files.length === 0) {
            toast.error('请选择文件');
            return;
        }
        try {
            setUploading(true);
            setProgress(0);
            setStage('upload');
            setCurrentFile('');
            setAiMessage('');

            if (files.length > 0) {
                setCurrentFile(files[0].name);
            }

            const res = await uploadAPI.uploadDocumentsBatch(files, category, (percent) => {
                setProgress(percent);
                if (files.length > 1) {
                    const fileIndex = Math.min(
                        Math.floor((percent / 100) * files.length),
                        files.length - 1
                    );
                    setCurrentFile(files[fileIndex].name);
                }

                // 模拟更加智能的阶段反馈
                if (percent < 30) setAiMessage('正在建立安全传输通道...');
                else if (percent < 60) setAiMessage('正在上传并将文件存入临时缓存...');
                else if (percent < 90) setAiMessage('正在验证文件完整性...');
                else if (percent === 100) {
                    setStage('ai_analysis');
                    setAiMessage('AI 正在接入核心大脑...');
                }
            });

            // 上传完成，进入后台分析阶段
            setProgress(100);
            setCurrentFile('');
            setResults(res.data);
            setStage('finish');
            setAiMessage('文档已送入神经网络，AI 正在后台深入阅读与构建知识图谱...');

            // 播放成功音效（可选）或是简单的震动反馈
            if (navigator.vibrate) navigator.vibrate(50);

            // 自动刷新父列表（但不关闭弹窗，让用户看到反馈）
            onSuccess?.({ silent: true });

        } catch (error) {
            toast.error(error.response?.data?.error || '上传失败');
            setAiMessage('上传过程中遇到了一些阻碍，请重试');
        } finally {
            setUploading(false);
        }
    };

    const sortedCategories = getSortedCategories ? getSortedCategories() : categories;

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-sm transition-all duration-300 p-4">
            <div className={`bg-white rounded-2xl shadow-2xl w-full max-w-4xl transform transition-all duration-300 flex flex-col max-h-[90vh] ${isDragging ? 'scale-[1.02]' : 'scale-100'}`}>
                {/* 顶部 */}
                <div className="flex items-center justify-between p-5 border-b border-gray-100 flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-blue-50 rounded-xl">
                            <Upload className="text-blue-600" size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-gray-800">批量上传文档</h3>
                            <p className="text-sm text-gray-500">支持多文件拖拽 • AI 自动解析</p>
                        </div>
                    </div>
                    <button onClick={handleClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                        <X size={20} className="text-gray-400 hover:text-gray-600" />
                    </button>
                </div>

                <div className="p-6 overflow-hidden flex-1 flex flex-col">
                    {!uploading && !results ? (
                        <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-0">
                            {/* Left Column: Actions */}
                            <div className="lg:w-1/2 flex flex-col gap-6">
                                {/* 分类选择 */}
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">存入知识库分类</label>
                                    <div className="relative">
                                        <select
                                            value={category}
                                            onChange={e => setCategory(e.target.value)}
                                            className="w-full pl-4 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none text-gray-700 font-medium cursor-pointer hover:bg-gray-100"
                                        >
                                            <option value="">📂 默认未分类</option>
                                            {sortedCategories.map(cat => (
                                                <option key={cat.id} value={cat.id}>
                                                    {'  '.repeat(cat.level || 0)}{cat.level > 0 ? '└─ ' : ''}{cat.icon} {cat.name}
                                                </option>
                                            ))}
                                        </select>
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                                        </div>
                                    </div>
                                </div>

                                {/* 拖拽文件选择区 */}
                                <div
                                    onDragOver={handleDragOver}
                                    onDragLeave={handleDragLeave}
                                    onDrop={handleDrop}
                                    className={`flex-1 relative border-2 border-dashed rounded-2xl p-6 text-center transition-all duration-300 cursor-pointer group flex flex-col items-center justify-center min-h-[200px]
                                        ${isDragging
                                            ? 'border-blue-500 bg-blue-50 scale-[0.98]'
                                            : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50/30'
                                        }`}
                                    onClick={() => inputRef.current?.click()}
                                >
                                    <input
                                        ref={inputRef}
                                        type="file"
                                        accept=".pdf,.docx,.doc,.xlsx,.xls,.txt,.md,.csv,.pptx,.ppt,.jpg,.jpeg,.png"
                                        multiple
                                        onChange={(e) => setFiles(prev => [...prev, ...Array.from(e.target.files || [])])}
                                        className="hidden"
                                    />

                                    <div className="mb-4 relative">
                                        <div className={`w-20 h-20 mx-auto bg-blue-100/80 rounded-full flex items-center justify-center transition-transform duration-300 ${isDragging ? 'scale-110 shadow-lg shadow-blue-200' : 'group-hover:scale-110'}`}>
                                            <Upload className={`w-10 h-10 ${isDragging ? 'text-blue-600' : 'text-blue-500'}`} />
                                        </div>
                                        {isDragging && (
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <div className="absolute w-24 h-24 bg-blue-400 rounded-full opacity-20 animate-ping"></div>
                                            </div>
                                        )}
                                    </div>

                                    <h4 className="text-lg font-bold text-gray-800 mb-2">
                                        {isDragging ? '松开即刻添加' : '点击或拖拽上传'}
                                    </h4>
                                    <p className="text-sm text-gray-500 max-w-[200px] mx-auto leading-relaxed">
                                        支持 PDF, Word, Excel, PPT, Image, TXT, MD
                                    </p>
                                </div>
                            </div>

                            {/* Right Column: File List */}
                            <div className="lg:w-1/2 bg-gray-50 rounded-2xl p-5 border border-gray-100 flex flex-col h-full">
                                <div className="flex justify-between items-center mb-4 flex-shrink-0">
                                    <h4 className="font-bold text-gray-700 flex items-center gap-2">
                                        <FileText size={18} className="text-gray-500" />
                                        待上传文件
                                    </h4>
                                    {files.length > 0 && (
                                        <button onClick={() => setFiles([])} className="text-xs text-red-500 hover:text-red-600 hover:underline font-medium">
                                            全部清空
                                        </button>
                                    )}
                                </div>

                                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-2.5 min-h-[300px]">
                                    {files.length === 0 ? (
                                        <div className="h-full flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 rounded-xl m-1">
                                            <Bot size={48} className="mb-3 text-gray-300" />
                                            <p className="text-sm">暂无已选文件</p>
                                        </div>
                                    ) : (
                                        files.map((file, idx) => (
                                            <div key={idx} className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-100 shadow-sm group hover:shadow-md transition-all hover:border-blue-100">
                                                <div className="flex items-center gap-3 overflow-hidden">
                                                    <div className="p-2 bg-blue-50 rounded-lg text-blue-600 flex-shrink-0">
                                                        <FileText size={18} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium text-gray-700 truncate">{file.name}</p>
                                                        <p className="text-xs text-gray-400">{(file.size / 1024).toFixed(1)} KB</p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); setFiles(files.filter((_, i) => i !== idx)); }}
                                                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                                >
                                                    <X size={18} />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                                <div className="mt-4 pt-3 border-t border-gray-200 text-right">
                                    <span className="text-sm text-gray-500">
                                        共 <span className="font-bold text-blue-600">{files.length}</span> 个文件
                                    </span>
                                </div>
                            </div>
                        </div>
                    ) : (
                        // Uploading or Results State - Centered Single Column
                        <div className="w-full max-w-xl mx-auto flex flex-col justify-center h-full">
                            {uploading && (
                                <div className="relative overflow-hidden p-8 bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl text-white shadow-2xl shadow-blue-200">
                                    <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>

                                    <div className="relative z-10 space-y-6">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                {stage === 'finish' ? <Bot size={24} className="animate-bounce" /> : <RefreshCw size={24} className="animate-spin" />}
                                                <span className="font-bold text-xl tracking-tight">
                                                    {stage === 'finish' ? 'AI 接管处理中' : '正在上传数据'}
                                                </span>
                                            </div>
                                            <span className="text-3xl font-bold font-mono text-blue-200">{progress}%</span>
                                        </div>

                                        <div className="w-full bg-blue-900/30 rounded-full h-3 overflow-hidden backdrop-blur-sm">
                                            <div
                                                className="h-full bg-white rounded-full transition-all duration-300 shadow-[0_0_15px_rgba(255,255,255,0.6)]"
                                                style={{ width: `${progress}%` }}
                                            />
                                        </div>

                                        <div className="bg-white/10 rounded-xl p-4 backdrop-blur-md border border-white/10 flex items-start gap-4 shadow-lg">
                                            <Zap size={20} className="mt-1 text-yellow-300 flex-shrink-0" />
                                            <div>
                                                <p className="font-medium leading-relaxed tracking-wide text-blue-50">{aiMessage}</p>
                                                {currentFile && (
                                                    <p className="text-xs text-blue-300 mt-2 font-mono bg-blue-900/40 inline-block px-2 py-1 rounded">
                                                        正在传输: {currentFile}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {results && !uploading && (
                                <div className="space-y-6 animate-fadeIn">
                                    <div className="p-8 bg-green-50 border border-green-100 rounded-3xl text-center shadow-sm">
                                        <div className="w-20 h-20 mx-auto bg-green-100 rounded-full flex items-center justify-center mb-6 shadow-sm">
                                            <Bot size={40} className="text-green-600" />
                                        </div>
                                        <h3 className="text-2xl font-bold text-gray-800 mb-3">已成功接收 {files.length} 个文档</h3>
                                        <p className="text-gray-600 mb-8 leading-relaxed">
                                            AI 引擎已在后台启动，将自动为您完成<br />
                                            <span className="text-green-700 font-bold bg-green-100 px-3 py-1 rounded-full mt-2 inline-block">✨ 内容清洗 • 🏷️ 智能打标 • 🧠 知识向量化</span>
                                        </p>

                                        <button
                                            onClick={handleClose}
                                            className="w-full py-4 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-2xl font-bold shadow-lg shadow-green-200 transition-all transform hover:-translate-y-1 flex items-center justify-center gap-2 text-lg"
                                        >
                                            <span>知道了，在后台处理吧</span>
                                            <ArrowRight size={20} />
                                        </button>
                                    </div>

                                    <div className="text-center">
                                        <button
                                            onClick={() => { setResults(null); setFiles([]); }}
                                            className="text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors py-2 px-4 rounded-lg hover:bg-gray-50"
                                        >
                                            继续上传更多
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* 底部按钮区 */}
                {!uploading && !results && (
                    <div className="flex justify-end gap-3 p-5 border-t border-gray-100 bg-gray-50/50 rounded-b-2xl flex-shrink-0">
                        <button
                            onClick={handleClose}
                            className="px-6 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium"
                        >
                            取消
                        </button>
                        <button
                            onClick={handleUpload}
                            disabled={files.length === 0}
                            className="px-8 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-blue-200 transition-all font-bold"
                        >
                            <Upload size={20} />
                            开始上传 {files.length > 0 && `(${files.length})`}
                        </button>
                    </div>
                )}
            </div>

            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #cbd5e1;
                    border-radius: 4px;
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fadeIn {
                    animation: fadeIn 0.4s ease-out forwards;
                }
            `}</style>
        </div>
    );
}
