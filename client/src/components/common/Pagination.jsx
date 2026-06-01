import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

/**
 * 通用分页组件
 * @param {number} page - 当前页码 (1-indexed)
 * @param {number} totalPages - 总页数
 * @param {number} total - 总记录数
 * @param {number} limit - 每页数量
 * @param {function} onPageChange - 页码变化回调
 * @param {function} onLimitChange - 每页数量变化回调（可选）
 * @param {string} className - 额外样式类
 */
export default function Pagination({
    page = 1,
    totalPages = 1,
    total = 0,
    limit = 20,
    onPageChange,
    onLimitChange,
    showTotal = true,
    showSizeChanger = false,
    className = ''
}) {
    const limitOptions = [10, 20, 50, 100];

    // 生成页码数组
    const getPageNumbers = () => {
        const pages = [];
        const showPages = 5; // 最多显示5个页码

        if (totalPages <= showPages) {
            for (let i = 1; i <= totalPages; i++) {
                pages.push(i);
            }
        } else {
            // 始终显示第一页
            pages.push(1);

            let start = Math.max(2, page - 1);
            let end = Math.min(totalPages - 1, page + 1);

            // 调整保持显示数量
            if (page <= 3) {
                end = Math.min(showPages - 1, totalPages - 1);
            } else if (page >= totalPages - 2) {
                start = Math.max(2, totalPages - showPages + 2);
            }

            if (start > 2) {
                pages.push('...');
            }

            for (let i = start; i <= end; i++) {
                pages.push(i);
            }

            if (end < totalPages - 1) {
                pages.push('...');
            }

            // 始终显示最后一页
            if (totalPages > 1) {
                pages.push(totalPages);
            }
        }

        return pages;
    };

    if (totalPages <= 1 && !showTotal) return null;

    return (
        <div className={`flex items-center justify-between gap-4 py-4 px-2 ${className}`}>
            {/* 左侧：总数信息 */}
            {showTotal && (
                <div className="text-sm text-slate-500">
                    共 <span className="font-bold text-slate-700">{total}</span> 条记录
                </div>
            )}

            {/* 中间：页码导航 */}
            <div className="flex items-center gap-1">
                {/* 首页 */}
                <button
                    onClick={() => onPageChange?.(1)}
                    disabled={page === 1}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
                    title="首页"
                >
                    <ChevronsLeft size={18} />
                </button>

                {/* 上一页 */}
                <button
                    onClick={() => onPageChange?.(page - 1)}
                    disabled={page === 1}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
                    title="上一页"
                >
                    <ChevronLeft size={18} />
                </button>

                {/* 页码 */}
                <div className="flex items-center gap-1 mx-1">
                    {getPageNumbers().map((p, idx) => (
                        p === '...' ? (
                            <span key={`ellipsis-${idx}`} className="px-2 text-slate-400">...</span>
                        ) : (
                            <button
                                key={p}
                                onClick={() => onPageChange?.(p)}
                                className={`min-w-[32px] h-8 px-2 text-sm font-medium rounded transition-all ${p === page
                                        ? 'bg-blue-600 text-white'
                                        : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                {p}
                            </button>
                        )
                    ))}
                </div>

                {/* 下一页 */}
                <button
                    onClick={() => onPageChange?.(page + 1)}
                    disabled={page === totalPages}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
                    title="下一页"
                >
                    <ChevronRight size={18} />
                </button>

                {/* 末页 */}
                <button
                    onClick={() => onPageChange?.(totalPages)}
                    disabled={page === totalPages}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
                    title="末页"
                >
                    <ChevronsRight size={18} />
                </button>
            </div>

            {/* 右侧：每页数量选择 */}
            {showSizeChanger && (
                <div className="flex items-center gap-2 text-sm text-slate-500">
                    <span>每页</span>
                    <select
                        value={limit}
                        onChange={(e) => onLimitChange?.(parseInt(e.target.value))}
                        className="px-2 py-1 border border-slate-200 rounded text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                        {limitOptions.map(opt => (
                            <option key={opt} value={opt}>{opt}</option>
                        ))}
                    </select>
                    <span>条</span>
                </div>
            )}
        </div>
    );
}

/**
 * 简洁分页组件（只有上下页）
 */
export function SimplePagination({ page, totalPages, onPageChange, className = '' }) {
    if (totalPages <= 1) return null;

    return (
        <div className={`flex items-center justify-center gap-4 py-4 ${className}`}>
            <button
                onClick={() => onPageChange?.(page - 1)}
                disabled={page === 1}
                className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-slate-600 hover:text-blue-600 disabled:opacity-40 disabled:cursor-not-allowed"
            >
                <ChevronLeft size={16} /> 上一页
            </button>
            <span className="text-sm text-slate-500">
                {page} / {totalPages}
            </span>
            <button
                onClick={() => onPageChange?.(page + 1)}
                disabled={page === totalPages}
                className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-slate-600 hover:text-blue-600 disabled:opacity-40 disabled:cursor-not-allowed"
            >
                下一页 <ChevronRight size={16} />
            </button>
        </div>
    );
}
