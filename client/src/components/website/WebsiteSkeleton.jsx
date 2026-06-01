/**
 * 官网通用骨架屏组件
 * 提供各类页面加载时的骨架占位
 */

// 新闻卡片骨架
export function NewsCardSkeleton() {
    return (
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-100 flex flex-col md:flex-row h-auto md:h-48 animate-pulse">
            <div className="w-full md:w-72 h-48 md:h-full shrink-0 bg-slate-100"></div>
            <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                    <div className="h-6 bg-slate-100 rounded w-3/4 mb-3"></div>
                    <div className="h-4 bg-slate-100 rounded w-full mb-2"></div>
                    <div className="h-4 bg-slate-100 rounded w-2/3"></div>
                </div>
                <div className="flex items-center justify-between mt-4">
                    <div className="flex gap-4">
                        <div className="h-4 bg-slate-100 rounded w-20"></div>
                        <div className="h-4 bg-slate-100 rounded w-12"></div>
                    </div>
                    <div className="w-8 h-8 bg-slate-100 rounded-full"></div>
                </div>
            </div>
        </div>
    );
}

// 新闻列表骨架
export function NewsListSkeleton({ count = 6 }) {
    return (
        <div className="flex flex-col space-y-6">
            {Array.from({ length: count }).map((_, i) => (
                <NewsCardSkeleton key={i} />
            ))}
        </div>
    );
}

// 公示条目骨架
export function DisclosureItemSkeleton() {
    return (
        <div className="flex flex-col md:flex-row md:items-center justify-between p-6 bg-white rounded-2xl border border-slate-100 animate-pulse">
            <div className="flex items-start gap-4 mb-4 md:mb-0 max-w-3xl">
                <div className="w-12 h-12 bg-slate-100 rounded-xl shrink-0"></div>
                <div className="flex-1">
                    <div className="h-5 bg-slate-100 rounded w-3/4 mb-3"></div>
                    <div className="flex gap-3">
                        <div className="h-4 bg-slate-100 rounded w-16"></div>
                        <div className="h-4 bg-slate-100 rounded w-12"></div>
                    </div>
                </div>
            </div>
            <div className="h-4 bg-slate-100 rounded w-24"></div>
        </div>
    );
}

// 公示列表骨架
export function DisclosureListSkeleton({ count = 8 }) {
    return (
        <div className="space-y-4">
            {Array.from({ length: count }).map((_, i) => (
                <DisclosureItemSkeleton key={i} />
            ))}
        </div>
    );
}

// 网格卡片骨架
export function GridCardSkeleton() {
    return (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 animate-pulse">
            <div className="h-48 bg-slate-100 rounded-xl mb-4"></div>
            <div className="h-5 bg-slate-100 rounded w-3/4 mb-3"></div>
            <div className="h-4 bg-slate-100 rounded w-full mb-2"></div>
            <div className="h-4 bg-slate-100 rounded w-1/2"></div>
        </div>
    );
}

// 网格列表骨架
export function GridSkeleton({ count = 6, cols = 3 }) {
    const colClass = {
        2: 'grid-cols-1 md:grid-cols-2',
        3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
        4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
    }[cols] || 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

    return (
        <div className={`grid ${colClass} gap-8`}>
            {Array.from({ length: count }).map((_, i) => (
                <GridCardSkeleton key={i} />
            ))}
        </div>
    );
}

// 页面头部骨架
export function PageHeaderSkeleton() {
    return (
        <div className="relative bg-slate-200 h-[320px] flex items-center animate-pulse">
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 w-full pt-16">
                <div className="h-4 bg-slate-300 rounded w-32 mb-6"></div>
                <div className="h-12 bg-slate-300 rounded w-64 mb-6"></div>
                <div className="h-6 bg-slate-300 rounded w-96"></div>
            </div>
        </div>
    );
}

// 文章详情骨架
export function ArticleDetailSkeleton() {
    return (
        <div className="max-w-3xl mx-auto px-8 py-12 animate-pulse">
            <div className="h-10 bg-slate-100 rounded w-3/4 mb-6"></div>
            <div className="flex gap-6 mb-8 pb-8 border-b border-slate-200">
                <div className="h-4 bg-slate-100 rounded w-24"></div>
                <div className="h-4 bg-slate-100 rounded w-16"></div>
            </div>
            <div className="space-y-4">
                {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-4 bg-slate-100 rounded" style={{ width: `${80 + Math.random() * 20}%` }}></div>
                ))}
            </div>
        </div>
    );
}

// 首页Banner骨架
export function HomeBannerSkeleton() {
    return (
        <div className="relative h-[50vw] min-h-[400px] max-h-[100vh] bg-slate-200 animate-pulse flex items-center">
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 w-full">
                <div className="max-w-3xl pl-4 md:pl-0 space-y-6">
                    <div className="w-32 h-8 bg-slate-300 rounded-full"></div>
                    <div className="w-3/4 h-16 bg-slate-300 rounded-lg"></div>
                    <div className="w-1/2 h-8 bg-slate-300 rounded-lg"></div>
                    <div className="w-40 h-14 bg-slate-300 rounded-lg mt-8"></div>
                </div>
            </div>
        </div>
    );
}

// 首页新闻骨架
export function HomeNewsSkeleton() {
    return (
        <section className="py-12 bg-white animate-pulse">
            <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                <div className="flex items-center justify-between mb-8">
                    <div className="h-10 w-48 bg-slate-100 rounded"></div>
                    <div className="h-6 w-24 bg-slate-100 rounded"></div>
                </div>

                <div className="flex flex-col lg:flex-row gap-8 h-[450px]">
                    {/* Left Slide Skeleton */}
                    <div className="lg:w-[50%] h-full bg-slate-100 rounded-3xl relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-200 to-transparent opacity-50"></div>
                        <div className="absolute bottom-0 left-0 p-12 w-full space-y-4">
                            <div className="h-6 w-24 bg-slate-300 rounded"></div>
                            <div className="h-10 w-3/4 bg-slate-300 rounded"></div>
                            <div className="h-6 w-full bg-slate-300 rounded"></div>
                        </div>
                    </div>

                    {/* Right List Skeleton */}
                    <div className="lg:w-[50%] h-full">
                        <div className="h-full bg-white rounded-3xl border border-slate-100 p-8 flex flex-col justify-between">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="flex flex-col gap-3 py-2">
                                    <div className="flex justify-between">
                                        <div className="h-5 w-2/3 bg-slate-100 rounded"></div>
                                        <div className="h-4 w-20 bg-slate-100 rounded"></div>
                                    </div>
                                    <div className="h-4 w-full bg-slate-50 rounded"></div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

// 侧边栏骨架
export function SidebarSkeleton() {
    return (
        <div className="bg-white rounded-2xl shadow-lg border border-slate-100 overflow-hidden animate-pulse">
            <div className="p-4 bg-slate-50 border-b border-slate-100">
                <div className="h-5 bg-slate-200 rounded w-24"></div>
            </div>
            <div className="p-2 space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-4">
                        <div className="w-8 h-8 bg-slate-100 rounded-lg"></div>
                        <div className="h-4 bg-slate-100 rounded w-20"></div>
                    </div>
                ))}
            </div>
        </div>
    );
}

// 通用全页骨架
export default function WebsiteSkeleton({ type = 'article' }) {
    if (type === 'list') {
        return (
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12">
                <NewsListSkeleton />
            </div>
        );
    }

    if (type === 'grid') {
        return (
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12">
                <GridSkeleton />
            </div>
        );
    }

    return (
        <div>
            <PageHeaderSkeleton />
            <ArticleDetailSkeleton />
        </div>
    );
}
