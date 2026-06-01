import { Skeleton, CardSkeleton, ListSkeleton, TableSkeleton, LazyImage } from './LoadingUI';

/**
 * 页面加载器组件
 * 根据加载状态显示骨架屏或实际内容
 */
export function PageLoader({ loading, skeleton = 'default', children }) {
    if (!loading) return children;

    const skeletonMap = {
        // 默认骨架屏
        default: (
            <div className="space-y-6">
                <Skeleton variant="rectangular" height="3rem" width="200px" />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="bg-white rounded-xl p-6 shadow-sm">
                            <Skeleton variant="text" height="1rem" width="60%" className="mb-2" />
                            <Skeleton variant="text" height="2rem" width="40%" />
                        </div>
                    ))}
                </div>
                <TableSkeleton rows={5} cols={4} />
            </div>
        ),

        // Dashboard 骨架屏
        dashboard: (
            <div className="space-y-6">
                {/* 统计卡片 */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="bg-white rounded-xl p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <Skeleton variant="circular" width="3rem" height="3rem" />
                                <Skeleton variant="text" height="0.75rem" width="4rem" />
                            </div>
                            <Skeleton variant="text" height="2rem" width="50%" className="mb-2" />
                            <Skeleton variant="text" height="0.875rem" width="70%" />
                        </div>
                    ))}
                </div>
                {/* 图表区域 */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white rounded-xl p-6 shadow-sm">
                        <Skeleton variant="text" height="1.25rem" width="30%" className="mb-4" />
                        <Skeleton variant="rectangular" height="200px" />
                    </div>
                    <div className="bg-white rounded-xl p-6 shadow-sm">
                        <Skeleton variant="text" height="1.25rem" width="30%" className="mb-4" />
                        <Skeleton variant="rectangular" height="200px" />
                    </div>
                </div>
            </div>
        ),

        // 列表页骨架屏
        list: (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <Skeleton variant="text" height="2rem" width="150px" />
                    <Skeleton variant="rectangular" height="2.5rem" width="100px" rounded="lg" />
                </div>
                <div className="bg-white rounded-xl p-4 shadow-sm">
                    <div className="flex gap-4 mb-4">
                        <Skeleton variant="rectangular" height="2.5rem" width="200px" rounded="lg" />
                        <Skeleton variant="rectangular" height="2.5rem" width="120px" rounded="lg" />
                    </div>
                    <ListSkeleton count={8} showAvatar />
                </div>
            </div>
        ),

        // 卡片网格骨架屏
        cards: (
            <div className="space-y-6">
                <Skeleton variant="text" height="2rem" width="200px" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3, 4, 5, 6].map(i => (
                        <CardSkeleton key={i} showImage />
                    ))}
                </div>
            </div>
        ),

        // 详情页骨架屏
        detail: (
            <div className="space-y-6">
                <Skeleton variant="text" height="0.875rem" width="200px" />
                <Skeleton variant="text" height="2.5rem" width="70%" />
                <div className="flex gap-4">
                    <Skeleton variant="text" height="1rem" width="100px" />
                    <Skeleton variant="text" height="1rem" width="100px" />
                </div>
                <Skeleton variant="rectangular" height="300px" rounded="lg" />
                <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map(i => (
                        <Skeleton key={i} variant="text" height="1rem" width={i === 5 ? '60%' : '100%'} />
                    ))}
                </div>
            </div>
        ),

        // 表格骨架屏
        table: <TableSkeleton rows={10} cols={5} />
    };

    return skeletonMap[skeleton] || skeletonMap.default;
}

/**
 * 内容加载器 - 用于局部加载
 */
export function ContentLoader({ loading, height = '200px', children }) {
    if (!loading) return children;

    return (
        <div className="animate-pulse bg-slate-100 rounded-lg" style={{ height }} />
    );
}

export { Skeleton, CardSkeleton, ListSkeleton, TableSkeleton, LazyImage };
