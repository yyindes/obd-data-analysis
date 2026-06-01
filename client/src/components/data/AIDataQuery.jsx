/**
 * AIDataQuery - 自然语言数据查询组件
 * 支持用自然语言查询系统数据
 */

import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, BarChart3, TrendingUp, Users, FileText, CheckSquare, Calendar, Loader2, RefreshCw } from 'lucide-react';
import { aiAPI } from '../../services/api';
import ReactMarkdown from 'react-markdown';

// 预设查询示例
const QUERY_EXAMPLES = [
    { icon: BarChart3, text: '本月任务完成率是多少', category: '任务' },
    { icon: Users, text: '各部门员工数量统计', category: '人事' },
    { icon: FileText, text: '知识库文档数量和分类分布', category: '文档' },
    { icon: Calendar, text: '本周有多少个日程安排', category: '日程' },
    { icon: TrendingUp, text: '最近的审批申请趋势', category: '审批' },
    { icon: CheckSquare, text: '我有多少待办任务', category: '任务' }
];

const AIDataQuery = ({ className = "" }) => {
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [history, setHistory] = useState([]);
    const resultRef = useRef(null);

    useEffect(() => {
        if (result && resultRef.current) {
            resultRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [result]);

    // 执行查询
    const executeQuery = async (queryText = query) => {
        if (!queryText.trim() || loading) return;

        setLoading(true);
        setResult(null);

        try {
            const response = await aiAPI.chat(
                `你是一个数据分析助手。请基于OA系统的数据回答以下问题。如果需要具体数据，请调用相关工具。

用户问题：${queryText}

请用简洁的格式回答，可以使用markdown表格或列表展示数据。`,
                history.slice(-4)
            );

            if (!response.ok) {
                throw new Error('AI服务不可用');
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let content = '';
            let toolResult = null;

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                const lines = chunk.split('\n');

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));
                            if (data.content) {
                                content += data.content;
                                setResult(prev => ({
                                    query: queryText,
                                    content: content,
                                    toolCall: toolResult
                                }));
                            }
                            if (data.toolCall) {
                                toolResult = data.toolCall;
                            }
                        } catch (e) { }
                    }
                }
            }

            // 保存到历史
            setHistory(prev => [
                ...prev.slice(-8),
                { role: 'user', content: queryText },
                { role: 'assistant', content }
            ]);

            setQuery('');
        } catch (error) {
            console.error('Query error:', error);
            setResult({
                query: queryText,
                content: '抱歉，查询失败。请稍后重试。',
                error: true
            });
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        executeQuery();
    };

    const useExample = (example) => {
        setQuery(example.text);
        executeQuery(example.text);
    };

    return (
        <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden ${className}`}>
            {/* 头部 */}
            <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-5 py-4">
                <div className="flex items-center gap-3 text-white">
                    <div className="p-2.5 bg-white/20 rounded-xl">
                        <Bot className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="font-bold text-lg">AI数据助手</h3>
                        <p className="text-sm text-white/80">用自然语言查询系统数据</p>
                    </div>
                </div>
            </div>

            <div className="p-5 space-y-4">
                {/* 查询输入 */}
                <form onSubmit={handleSubmit}>
                    <div className="relative">
                        <Sparkles className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-purple-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="输入你想查询的数据，例如：本月完成了多少任务"
                            className="w-full pl-12 pr-24 py-3.5 border-2 border-gray-200 rounded-xl focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all"
                            disabled={loading}
                        />
                        <button
                            type="submit"
                            disabled={!query.trim() || loading}
                            className="absolute right-2 top-1/2 transform -translate-y-1/2 px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-lg font-medium text-sm hover:shadow-lg disabled:opacity-50 transition-all flex items-center gap-2"
                        >
                            {loading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <Send className="w-4 h-4" />
                            )}
                            查询
                        </button>
                    </div>
                </form>

                {/* 快捷查询 */}
                {!result && (
                    <div>
                        <p className="text-sm text-gray-500 mb-3 flex items-center gap-1">
                            <Sparkles className="w-4 h-4" />
                            常用查询
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                            {QUERY_EXAMPLES.map((example, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => useExample(example)}
                                    disabled={loading}
                                    className="flex items-center gap-3 px-4 py-3 bg-gray-50 hover:bg-purple-50 rounded-xl text-left transition-colors group disabled:opacity-50"
                                >
                                    <div className="p-2 bg-white rounded-lg shadow-sm group-hover:bg-purple-100 transition-colors">
                                        <example.icon className="w-4 h-4 text-gray-500 group-hover:text-purple-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-700 group-hover:text-purple-700">{example.text}</p>
                                        <p className="text-xs text-gray-400">{example.category}</p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* 查询结果 */}
                {result && (
                    <div ref={resultRef} className="space-y-3">
                        {/* 用户问题 */}
                        <div className="flex justify-end">
                            <div className="bg-purple-600 text-white px-4 py-2.5 rounded-2xl rounded-br-md max-w-[80%]">
                                <p className="text-sm">{result.query}</p>
                            </div>
                        </div>

                        {/* AI回答 */}
                        <div className="flex justify-start">
                            <div className={`px-4 py-3 rounded-2xl rounded-bl-md max-w-[90%] ${result.error ? 'bg-red-50 border border-red-200' : 'bg-gray-100'
                                }`}>
                                {loading && !result.content ? (
                                    <div className="flex items-center gap-2 text-gray-500">
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span className="text-sm">正在分析数据...</span>
                                    </div>
                                ) : (
                                    <div className="prose prose-sm max-w-none">
                                        <ReactMarkdown
                                            components={{
                                                p: ({ children }) => <p className="mb-2 last:mb-0 text-gray-700">{children}</p>,
                                                ul: ({ children }) => <ul className="list-disc list-inside mb-2 text-gray-700">{children}</ul>,
                                                ol: ({ children }) => <ol className="list-decimal list-inside mb-2 text-gray-700">{children}</ol>,
                                                li: ({ children }) => <li className="mb-1">{children}</li>,
                                                table: ({ children }) => <table className="border-collapse border border-gray-300 my-2 text-sm">{children}</table>,
                                                th: ({ children }) => <th className="border border-gray-300 px-3 py-1.5 bg-gray-50 font-medium">{children}</th>,
                                                td: ({ children }) => <td className="border border-gray-300 px-3 py-1.5">{children}</td>,
                                                strong: ({ children }) => <strong className="font-semibold text-purple-700">{children}</strong>,
                                                code: ({ children }) => <code className="bg-gray-200 px-1 rounded text-xs">{children}</code>
                                            }}
                                        >
                                            {result.content || '分析中...'}
                                        </ReactMarkdown>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* 工具调用信息 */}
                        {result.toolCall && (
                            <div className="text-xs text-gray-400 flex items-center gap-1 pl-2">
                                <BarChart3 className="w-3 h-3" />
                                已调用工具: {result.toolCall.tool}
                            </div>
                        )}

                        {/* 继续查询 */}
                        <div className="flex justify-center pt-2">
                            <button
                                onClick={() => setResult(null)}
                                className="flex items-center gap-2 px-4 py-2 text-sm text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                            >
                                <RefreshCw className="w-4 h-4" />
                                新的查询
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AIDataQuery;
