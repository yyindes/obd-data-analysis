import { useState, useCallback } from 'react';
import { Search, X, SlidersHorizontal, Grid, List, ChevronDown } from 'lucide-react';

/**
 * 文档筛选栏组件
 */
export default function FilterBar({
    searchQuery,
    onSearchChange,
    onSearch,
    sortBy,
    onSortChange,
    viewMode,
    onViewModeChange,
    categories = [],
    currentCategory,
    onCategoryChange
}) {
    const [showFilters, setShowFilters] = useState(false);

    const sortOptions = [
        { value: 'created_at_desc', label: '最新上传' },
        { value: 'created_at_asc', label: '最早上传' },
        { value: 'title_asc', label: '标题 A-Z' },
        { value: 'title_desc', label: '标题 Z-A' },
        { value: 'view_count_desc', label: '浏览最多' }
    ];

    return (
        <div className="bg-white rounded-xl border p-4 space-y-3">
            {/* 搜索栏 */}
            <div className="flex gap-3">
                <div className="flex-1 relative">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && onSearch()}
                        placeholder="搜索文档..."
                        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => onSearchChange('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2"
                        >
                            <X size={16} className="text-gray-400 hover:text-gray-600" />
                        </button>
                    )}
                </div>
                <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={`px-4 py-2 border rounded-lg flex items-center gap-2 transition-colors ${showFilters ? 'bg-blue-50 border-blue-200 text-blue-600' : 'hover:bg-gray-50'
                        }`}
                >
                    <SlidersHorizontal size={18} />
                    <span className="hidden sm:inline">筛选</span>
                </button>
            </div>

            {/* 展开的筛选选项 */}
            {showFilters && (
                <div className="flex flex-wrap gap-3 pt-3 border-t">
                    {/* 排序 */}
                    <select
                        value={sortBy}
                        onChange={(e) => onSortChange(e.target.value)}
                        className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    >
                        {sortOptions.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </select>

                    {/* 分类筛选 */}
                    {categories.length > 0 && (
                        <select
                            value={currentCategory || ''}
                            onChange={(e) => onCategoryChange(e.target.value || null)}
                            className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="">全部分类</option>
                            {categories.map(cat => (
                                <option key={cat.id} value={cat.id}>
                                    {cat.icon || '📁'} {cat.name}
                                </option>
                            ))}
                        </select>
                    )}

                    {/* 视图切换 */}
                    <div className="flex border rounded-lg overflow-hidden">
                        <button
                            onClick={() => onViewModeChange('list')}
                            className={`px-3 py-2 flex items-center gap-1 text-sm ${viewMode === 'list' ? 'bg-blue-500 text-white' : 'bg-white hover:bg-gray-50'
                                }`}
                        >
                            <List size={16} />
                            列表
                        </button>
                        <button
                            onClick={() => onViewModeChange('grid')}
                            className={`px-3 py-2 flex items-center gap-1 text-sm ${viewMode === 'grid' ? 'bg-blue-500 text-white' : 'bg-white hover:bg-gray-50'
                                }`}
                        >
                            <Grid size={16} />
                            网格
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
