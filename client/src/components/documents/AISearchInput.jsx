/**
 * AISearchInput - 智能搜索输入组件
 * 支持自然语言搜索和AI智能提示
 */

import { useState, useRef, useEffect } from 'react';
import { Search, Sparkles, Send, X, Loader2 } from 'lucide-react';
import { aiAPI } from '../../services/api';

const SUGGESTIONS = [
    '搜索关于机动车排放的文档',
    '查找最新的周报',
    '有哪些关于污染防治的资料',
    '新能源汽车相关数据'
];

const AISearchInput = ({
    onSearch,
    placeholder = "输入搜索内容或用自然语言描述...",
    className = "",
    defaultValue = ""
}) => {
    const [query, setQuery] = useState(defaultValue);
    const [isAIMode, setIsAIMode] = useState(false);
    const [aiLoading, setAILoading] = useState(false);
    const [aiResults, setAIResults] = useState(null);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        setQuery(defaultValue);
    }, [defaultValue]);

    // 普通搜索
    const handleNormalSearch = (e) => {
        e?.preventDefault();
        if (query.trim()) {
            onSearch?.(query.trim(), false);
        }
        setShowSuggestions(false);
    };

    // AI语义搜索
    const handleAISearch = async () => {
        if (!query.trim() || aiLoading) return;

        setAILoading(true);
        setAIResults(null);

        try {
            const res = await aiAPI.ragSearch(query, 10);
            if (res.data?.success) {
                setAIResults(res.data.data);
                onSearch?.(query.trim(), true, res.data.data);
            } else {
                // 回退到普通搜索
                handleNormalSearch();
            }
        } catch (error) {
            console.error('AI search error:', error);
            // 回退到普通搜索
            handleNormalSearch();
        } finally {
            setAILoading(false);
            setShowSuggestions(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            if (e.shiftKey || isAIMode) {
                e.preventDefault();
                handleAISearch();
            } else {
                handleNormalSearch(e);
            }
        }
    };

    const useSuggestion = (suggestion) => {
        setQuery(suggestion);
        setShowSuggestions(false);
        inputRef.current?.focus();
    };

    return (
        <div className={`relative ${className}`}>
            <form onSubmit={handleNormalSearch}>
                <div className="relative">
                    {/* 搜索图标 */}
                    <div className="absolute left-4 top-1/2 transform -translate-y-1/2">
                        {aiLoading ? (
                            <Loader2 className="w-5 h-5 text-purple-500 animate-spin" />
                        ) : isAIMode ? (
                            <Sparkles className="w-5 h-5 text-purple-500" />
                        ) : (
                            <Search className="w-5 h-5 text-gray-400" />
                        )}
                    </div>

                    {/* 输入框 */}
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                        onFocus={() => setShowSuggestions(true)}
                        placeholder={placeholder}
                        className={`w-full pl-12 pr-32 py-3 border-2 rounded-xl transition-all
              ${isAIMode
                                ? 'border-purple-300 focus:border-purple-500 focus:ring-2 focus:ring-purple-200'
                                : 'border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                            }`}
                    />

                    {/* 右侧按钮组 */}
                    <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center gap-1">
                        {query && (
                            <button
                                type="button"
                                onClick={() => { setQuery(''); setAIResults(null); }}
                                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}

                        {/* AI模式切换 */}
                        <button
                            type="button"
                            onClick={() => setIsAIMode(!isAIMode)}
                            className={`p-2 rounded-lg transition-all ${isAIMode
                                    ? 'bg-purple-100 text-purple-600'
                                    : 'text-gray-400 hover:text-purple-500 hover:bg-purple-50'
                                }`}
                            title={isAIMode ? '关闭AI语义搜索' : '开启AI语义搜索'}
                        >
                            <Sparkles className="w-4 h-4" />
                        </button>

                        {/* 搜索按钮 */}
                        <button
                            type="button"
                            onClick={isAIMode ? handleAISearch : handleNormalSearch}
                            disabled={!query.trim() || aiLoading}
                            className={`px-3 py-1.5 rounded-lg font-medium text-sm transition-all disabled:opacity-50
                ${isAIMode
                                    ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:shadow-lg'
                                    : 'bg-blue-500 text-white hover:bg-blue-600'
                                }`}
                        >
                            {isAIMode ? 'AI搜索' : '搜索'}
                        </button>
                    </div>
                </div>
            </form>

            {/* 搜索建议 */}
            {showSuggestions && !query && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-lg border border-gray-100 p-3 z-20">
                    <p className="text-xs text-gray-400 mb-2 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        试试用自然语言搜索
                    </p>
                    <div className="space-y-1">
                        {SUGGESTIONS.map((suggestion, idx) => (
                            <button
                                key={idx}
                                onClick={() => useSuggestion(suggestion)}
                                className="w-full text-left px-3 py-2 text-sm text-gray-600 hover:bg-purple-50 hover:text-purple-700 rounded-lg transition-colors"
                            >
                                {suggestion}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* AI模式提示 */}
            {isAIMode && (
                <p className="mt-2 text-xs text-purple-600 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    AI语义搜索模式：按 Enter 或点击"AI搜索"进行智能检索
                </p>
            )}

            {/* 点击外部关闭建议 */}
            {showSuggestions && (
                <div
                    className="fixed inset-0 z-10"
                    onClick={() => setShowSuggestions(false)}
                />
            )}
        </div>
    );
};

export default AISearchInput;
