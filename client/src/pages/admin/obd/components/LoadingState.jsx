import React from 'react';

/**
 * LoadingState - 统一的加载状态组件
 * @param {string} type - 类型: 'stats' | 'chart' | 'card' | 'table' | 'full'
 * @param {number} count - 重复数量 (用于多个 skeleton)
 */
const LoadingState = ({ type = 'chart', count = 1 }) => {
    const renderSkeleton = () => {
        switch (type) {
            case 'stats':
                return (
                    <div className="p-6 rounded-2xl border border-white/5 bg-slate-900/50 animate-pulse h-32">
                        <div className="flex justify-between items-center mb-4">
                            <div className="w-16 h-2 bg-slate-800 rounded" />
                            <div className="w-8 h-8 bg-slate-800 rounded-lg" />
                        </div>
                        <div className="w-24 h-8 bg-slate-800 rounded mb-2" />
                        <div className="w-8 h-2 bg-slate-800 rounded" />
                    </div>
                );

            case 'chart':
                return (
                    <div className="p-6 rounded-2xl border border-white/5 bg-slate-900/50 animate-pulse h-[400px]">
                        <div className="w-32 h-4 bg-slate-800 rounded mb-8" />
                        <div className="flex items-end justify-between h-[250px] gap-2">
                            {[40, 65, 45, 80, 55, 70, 50, 85, 60, 75].map((h, i) => (
                                <div key={i} className="flex-1 bg-slate-800 rounded-t" style={{ height: `${h}%` }} />
                            ))}
                        </div>
                    </div>
                );

            case 'card':
                return (
                    <div className="p-6 rounded-2xl border border-white/5 bg-slate-900/50 animate-pulse h-48">
                        <div className="flex justify-between items-center mb-6">
                            <div className="w-24 h-4 bg-slate-800 rounded" />
                            <div className="w-6 h-6 bg-slate-800 rounded" />
                        </div>
                        <div className="space-y-3">
                            <div className="w-full h-3 bg-slate-800 rounded" />
                            <div className="w-3/4 h-3 bg-slate-800 rounded" />
                            <div className="w-1/2 h-3 bg-slate-800 rounded" />
                        </div>
                    </div>
                );

            case 'table':
                return (
                    <div className="rounded-xl border border-white/5 bg-slate-900/50 animate-pulse overflow-hidden">
                        <div className="flex gap-4 p-4 bg-slate-800/50 border-b border-white/5">
                            {[1, 2, 3, 4].map(i => (
                                <div key={i} className="flex-1 h-4 bg-slate-700 rounded" />
                            ))}
                        </div>
                        {[1, 2, 3, 4, 5].map(row => (
                            <div key={row} className="flex gap-4 p-4 border-b border-white/5">
                                {[1, 2, 3, 4].map(i => (
                                    <div key={i} className="flex-1 h-3 bg-slate-800 rounded" />
                                ))}
                            </div>
                        ))}
                    </div>
                );

            case 'full':
                return (
                    <div className="h-full flex items-center justify-center">
                        <div className="flex flex-col items-center gap-4">
                            <div className="w-12 h-12 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin" />
                            <div className="text-slate-500 text-sm font-medium">加载中...</div>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    if (count === 1) {
        return renderSkeleton();
    }

    return (
        <>
            {Array.from({ length: count }).map((_, i) => (
                <React.Fragment key={i}>{renderSkeleton()}</React.Fragment>
            ))}
        </>
    );
};

export default LoadingState;
