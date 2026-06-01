/**
 * 搜索高亮工具函数
 */

/**
 * 高亮文本中的匹配关键词
 * @param {string} text - 原始文本
 * @param {string} keyword - 搜索关键词
 * @param {string} highlightClass - 高亮样式类名
 * @returns {JSX.Element[]} - 高亮后的 React 元素数组
 */
export function highlightText(text, keyword, highlightClass = 'bg-yellow-200 text-yellow-900 px-0.5 rounded') {
    if (!text || !keyword) return text;

    const regex = new RegExp(`(${escapeRegExp(keyword)})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, index) => {
        if (part.toLowerCase() === keyword.toLowerCase()) {
            return <mark key={index} className={highlightClass}>{part}</mark>;
        }
        return part;
    });
}

/**
 * 转义正则表达式特殊字符
 */
function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 搜索历史管理
 */
const SEARCH_HISTORY_KEY = 'oa_search_history';
const MAX_HISTORY_ITEMS = 10;

export function getSearchHistory(module = 'default') {
    try {
        const history = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '{}');
        return history[module] || [];
    } catch {
        return [];
    }
}

export function addSearchHistory(keyword, module = 'default') {
    if (!keyword || keyword.trim().length < 2) return;

    try {
        const history = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '{}');
        const moduleHistory = history[module] || [];

        // 移除重复项
        const filtered = moduleHistory.filter(item => item.keyword !== keyword.trim());

        // 添加新搜索到开头
        filtered.unshift({
            keyword: keyword.trim(),
            timestamp: Date.now()
        });

        // 限制数量
        history[module] = filtered.slice(0, MAX_HISTORY_ITEMS);

        localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(history));
    } catch (e) {
        console.error('Failed to save search history:', e);
    }
}

export function clearSearchHistory(module = 'default') {
    try {
        const history = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '{}');
        delete history[module];
        localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(history));
    } catch (e) {
        console.error('Failed to clear search history:', e);
    }
}

/**
 * 搜索历史下拉组件
 */
export function SearchHistoryDropdown({
    module = 'default',
    onSelect,
    show = false,
    onClear
}) {
    const history = getSearchHistory(module);

    if (!show || history.length === 0) return null;

    return (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg z-50 py-1">
            <div className="flex items-center justify-between px-3 py-1 text-xs text-gray-500 border-b">
                <span>搜索历史</span>
                <button onClick={onClear} className="hover:text-red-500">清除</button>
            </div>
            {history.map((item, index) => (
                <button
                    key={index}
                    onClick={() => onSelect(item.keyword)}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                >
                    <span className="text-gray-400">🔍</span>
                    {item.keyword}
                </button>
            ))}
        </div>
    );
}

export default {
    highlightText,
    getSearchHistory,
    addSearchHistory,
    clearSearchHistory,
    SearchHistoryDropdown
};
