import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ChevronRight } from 'lucide-react';

export default function HomeAccordion({
    tabs,
    data,
    activeTabId,
    onTabChange,
    renderItem,
    renderHeader,
    searchPlaceholder = '搜索...',
    searchUrl,
    heightClass = 'min-h-[400px]'
}) {
    return (
        <div className={`flex w-full ${heightClass} overflow-hidden rounded-xl border border-slate-200 shadow-xl bg-white`}>
            {tabs.map((tab) => {
                const isActive = activeTabId === tab.id;

                return (
                    <div
                        key={tab.id}
                        onMouseEnter={() => onTabChange(tab.id)}
                        className={`relative transition-all duration-500 ease-in-out cursor-pointer overflow-hidden border-r border-slate-200 last:border-r-0 ${isActive ? 'flex-[4] bg-white' : `flex-[0_0_100px] ${tab.bg} bg-opacity-40 hover:bg-opacity-80`
                            }`}
                    >
                        <div className="flex h-full">
                            {/* Tab Strip (Always Visible) */}
                            <Link to={`${searchUrl}#${tab.id}`} className={`w-[100px] h-full flex flex-col items-center justify-center shrink-0 transition-colors ${isActive ? 'bg-white' : ''}`}>
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-6 transition-all shadow-sm ${isActive ? `${tab.activeBg} text-white shadow-md scale-110` : 'bg-white text-slate-400 border border-slate-200'
                                    }`}>
                                    <tab.icon size={24} strokeWidth={isActive ? 2 : 1.5} />
                                </div>
                                <div className="flex justify-center">
                                    <span className={`writing-vertical text-lg font-bold tracking-widest ${isActive ? 'text-slate-900' : 'text-slate-400'
                                        }`} style={{ writingMode: 'vertical-rl' }}>
                                        {tab.label.split('').map((char, i) => (
                                            <span key={i} className="my-1">{char}</span>
                                        ))}
                                    </span>
                                </div>
                            </Link>

                            {/* Content Area (Visible when active) */}
                            <div className={`flex-1 flex flex-col h-full bg-white transition-opacity duration-300 min-w-[600px] ${isActive ? 'opacity-100' : 'opacity-0 hidden'}`}>
                                {/* Header Row */}
                                {renderHeader && renderHeader(tab)}

                                {/* List - 固定高度防止切换时抖动，最多5条无滚动条 */}
                                <div className="h-[280px] px-4 py-2 overflow-hidden">
                                    {data && data.length > 0 ? (
                                        data.map((item, idx) => renderItem(item, idx, tab))
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center text-slate-400">
                                            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 text-slate-300">
                                                <tab.icon size={32} />
                                            </div>
                                            <p>暂无相关信息</p>
                                        </div>
                                    )}
                                </div>

                                {/* Search Footer */}
                                <div className="p-4 border-t border-slate-100 bg-slate-50/30">
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            const formData = new FormData(e.target);
                                            const keyword = formData.get('keyword');
                                            if (keyword && keyword.trim()) {
                                                // If searchUrl contains '?', append with '&', else '?'
                                                const separator = searchUrl.includes('?') ? '&' : '?';

                                                // Special handling for News vs Disclosure
                                                // Logic needs to be flexible. Let's rely on searchUrl being the base path
                                                // and we append query params.
                                                // Actually for simplicity, let the parent pass a handleSearch if complex, 
                                                // but for now let's use the pattern from Home.jsx

                                                if (searchUrl.includes('disclosure')) {
                                                    window.location.href = `${searchUrl}?type=${tab.id}&keyword=${encodeURIComponent(keyword.trim())}`;
                                                } else {
                                                    // Default for news
                                                    window.location.href = `${searchUrl}?category=${tab.id}&keyword=${encodeURIComponent(keyword.trim())}`;
                                                }
                                            }
                                        }}
                                        className="relative group/search"
                                    >
                                        <input
                                            type="text"
                                            name="keyword"
                                            placeholder={`搜索${tab.label}...`}
                                            className="w-full pl-4 pr-10 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all text-slate-700 placeholder-slate-400"
                                            autoComplete="off"
                                        />
                                        <button
                                            type="submit"
                                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 group-hover/search:text-blue-500 transition-colors"
                                        >
                                            <Search size={16} />
                                        </button>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
