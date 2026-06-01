/**
 * 骨架屏组件集合 - 页面加载占位符
 */

// 基础骨架元素
export function SkeletonBox({ className = '' }) {
    return (
        <div className={`animate-pulse bg-gray-200 rounded ${className}`} />
    );
}

// 文本行骨架
export function SkeletonText({ lines = 3, className = '' }) {
    return (
        <div className={`space-y-2 ${className}`}>
            {Array.from({ length: lines }).map((_, i) => (
                <div
                    key={i}
                    className="h-4 bg-gray-200 rounded animate-pulse"
                    style={{ width: i === lines - 1 ? '60%' : '100%' }}
                />
            ))}
        </div>
    );
}

// 表格行骨架
export function SkeletonTableRow({ columns = 5 }) {
    return (
        <tr className="border-b">
            {Array.from({ length: columns }).map((_, i) => (
                <td key={i} className="px-4 py-3">
                    <div className="h-4 bg-gray-200 rounded animate-pulse" />
                </td>
            ))}
        </tr>
    );
}

// 卡片骨架
export function SkeletonCard({ className = '' }) {
    return (
        <div className={`bg-white rounded-xl border p-4 ${className}`}>
            <div className="flex items-start gap-3">
                <div className="w-12 h-12 bg-gray-200 rounded-lg animate-pulse" />
                <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded animate-pulse w-3/4" />
                    <div className="h-3 bg-gray-200 rounded animate-pulse w-1/2" />
                </div>
            </div>
        </div>
    );
}

// 列表骨架
export function SkeletonList({ count = 5, type = 'card' }) {
    return (
        <div className="space-y-3">
            {Array.from({ length: count }).map((_, i) => (
                type === 'card' ? (
                    <SkeletonCard key={i} />
                ) : (
                    <div key={i} className="flex items-center gap-3 p-3 bg-white rounded-lg border">
                        <div className="w-10 h-10 bg-gray-200 rounded animate-pulse" />
                        <div className="flex-1 space-y-2">
                            <div className="h-4 bg-gray-200 rounded animate-pulse w-2/3" />
                            <div className="h-3 bg-gray-200 rounded animate-pulse w-1/3" />
                        </div>
                    </div>
                )
            ))}
        </div>
    );
}

// 表格骨架
export function SkeletonTable({ rows = 5, columns = 5 }) {
    return (
        <div className="bg-white rounded-xl border overflow-hidden">
            <div className="bg-gray-50 border-b">
                <div className="flex px-4 py-3">
                    {Array.from({ length: columns }).map((_, i) => (
                        <div key={i} className="flex-1 px-2">
                            <div className="h-4 bg-gray-200 rounded animate-pulse" />
                        </div>
                    ))}
                </div>
            </div>
            <table className="w-full">
                <tbody>
                    {Array.from({ length: rows }).map((_, i) => (
                        <SkeletonTableRow key={i} columns={columns} />
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// 页面级骨架
export function PageSkeleton({ title = true, stats = 4, list = 5 }) {
    return (
        <div className="space-y-6">
            {/* 标题区域 */}
            {title && (
                <div className="bg-gradient-to-r from-gray-200 to-gray-300 rounded-2xl p-6 animate-pulse">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-white/30 rounded-xl" />
                        <div className="space-y-2">
                            <div className="h-6 bg-white/40 rounded w-32" />
                            <div className="h-4 bg-white/30 rounded w-48" />
                        </div>
                    </div>
                </div>
            )}

            {/* 统计卡片 */}
            {stats > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {Array.from({ length: stats }).map((_, i) => (
                        <div key={i} className="bg-white rounded-xl border p-4">
                            <div className="h-8 bg-gray-200 rounded animate-pulse w-1/3 mb-2" />
                            <div className="h-4 bg-gray-200 rounded animate-pulse w-2/3" />
                        </div>
                    ))}
                </div>
            )}

            {/* 列表区域 */}
            <SkeletonList count={list} />
        </div>
    );
}

export default {
    SkeletonBox,
    SkeletonText,
    SkeletonTableRow,
    SkeletonCard,
    SkeletonList,
    SkeletonTable,
    PageSkeleton
};
