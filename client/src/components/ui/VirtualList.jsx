/**
 * VirtualList - 虚拟滚动列表组件
 * 用于高效渲染大量列表项
 */

import { useState, useRef, useEffect, useCallback } from 'react';

export default function VirtualList({
    items,
    itemHeight = 60,
    containerHeight = 400,
    overscan = 5,
    renderItem,
    className = '',
    emptyMessage = '暂无数据'
}) {
    const containerRef = useRef(null);
    const [scrollTop, setScrollTop] = useState(0);

    // 计算可见范围
    const totalHeight = items.length * itemHeight;
    const visibleCount = Math.ceil(containerHeight / itemHeight);
    const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const endIndex = Math.min(items.length, startIndex + visibleCount + 2 * overscan);

    const visibleItems = items.slice(startIndex, endIndex);
    const offsetY = startIndex * itemHeight;

    // 滚动处理
    const handleScroll = useCallback((e) => {
        setScrollTop(e.target.scrollTop);
    }, []);

    // 空状态
    if (!items || items.length === 0) {
        return (
            <div
                className={`flex items-center justify-center text-gray-500 ${className}`}
                style={{ height: containerHeight }}
            >
                {emptyMessage}
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className={`overflow-auto ${className}`}
            style={{ height: containerHeight }}
            onScroll={handleScroll}
        >
            {/* 占位容器，撑开滚动高度 */}
            <div style={{ height: totalHeight, position: 'relative' }}>
                {/* 可见项容器 */}
                <div style={{ transform: `translateY(${offsetY}px)` }}>
                    {visibleItems.map((item, index) => (
                        <div
                            key={item.id || startIndex + index}
                            style={{ height: itemHeight }}
                        >
                            {renderItem(item, startIndex + index)}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/**
 * 虚拟表格组件
 */
export function VirtualTable({
    columns,
    data,
    rowHeight = 48,
    headerHeight = 48,
    containerHeight = 400,
    overscan = 5,
    className = '',
    onRowClick
}) {
    const containerRef = useRef(null);
    const [scrollTop, setScrollTop] = useState(0);

    const totalHeight = data.length * rowHeight;
    const visibleCount = Math.ceil((containerHeight - headerHeight) / rowHeight);
    const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const endIndex = Math.min(data.length, startIndex + visibleCount + 2 * overscan);

    const visibleRows = data.slice(startIndex, endIndex);
    const offsetY = startIndex * rowHeight;

    const handleScroll = useCallback((e) => {
        setScrollTop(e.target.scrollTop);
    }, []);

    return (
        <div className={`border rounded-lg overflow-hidden ${className}`}>
            {/* 表头 */}
            <div
                className="bg-gray-50 border-b flex"
                style={{ height: headerHeight }}
            >
                {columns.map((col, idx) => (
                    <div
                        key={col.key || idx}
                        className="px-4 py-3 font-medium text-gray-700 flex items-center"
                        style={{ width: col.width || 'auto', flex: col.flex || 1 }}
                    >
                        {col.title}
                    </div>
                ))}
            </div>

            {/* 虚拟滚动区域 */}
            <div
                ref={containerRef}
                className="overflow-auto"
                style={{ height: containerHeight - headerHeight }}
                onScroll={handleScroll}
            >
                <div style={{ height: totalHeight, position: 'relative' }}>
                    <div style={{ transform: `translateY(${offsetY}px)` }}>
                        {visibleRows.map((row, index) => (
                            <div
                                key={row.id || startIndex + index}
                                className={`flex border-b hover:bg-gray-50 transition-colors ${onRowClick ? 'cursor-pointer' : ''
                                    }`}
                                style={{ height: rowHeight }}
                                onClick={() => onRowClick?.(row, startIndex + index)}
                            >
                                {columns.map((col, colIdx) => (
                                    <div
                                        key={col.key || colIdx}
                                        className="px-4 flex items-center text-gray-600"
                                        style={{ width: col.width || 'auto', flex: col.flex || 1 }}
                                    >
                                        {col.render
                                            ? col.render(row[col.key], row, startIndex + index)
                                            : row[col.key]
                                        }
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
