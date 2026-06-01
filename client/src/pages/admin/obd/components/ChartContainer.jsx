import React, { useEffect, useRef, useCallback, useState } from 'react';
import * as echarts from 'echarts';
import { Maximize2, RefreshCw } from 'lucide-react';
import { ExportButton } from './index';

/**
 * ChartContainer - 统一的 ECharts 图表容器组件
 * 负责管理 ECharts 实例的完整生命周期，防止内存泄漏
 * 
 * 功能：
 * 1. 自动创建和销毁 ECharts 实例
 * 2. 响应式 resize
 * 3. 统一的加载/错误状态
 * 4. 可选的最大化/导出按钮
 */

const ChartContainer = ({
    option,                    // ECharts 配置
    height = '100%',           // 容器高度
    loading = false,           // 加载状态
    error = null,              // 错误信息
    onRetry,                   // 错误重试回调
    showToolbar = false,       // 是否显示工具栏（最大化、导出）
    onMaximize,                // 最大化回调
    exportData,                // 导出数据
    exportFilename,            // 导出文件名
    exportColumns,             // 导出列配置
    theme = 'dark',            // 主题
    className = '',            // 额外的 CSS 类
    title,                     // 图表标题
    titleIcon: TitleIcon,      // 标题图标组件
    onChartReady,              // 图表实例就绪回调
}) => {
    const containerRef = useRef(null);
    const chartRef = useRef(null);
    const resizeObserverRef = useRef(null);
    const [isHovered, setIsHovered] = useState(false);

    // 初始化 ECharts 实例
    const initChart = useCallback(() => {
        if (!containerRef.current) return null;

        // 如果已存在实例，先销毁
        if (chartRef.current) {
            chartRef.current.dispose();
        }

        // 创建新实例
        const chart = echarts.init(containerRef.current, theme === 'dark' ? 'dark' : undefined, {
            renderer: 'canvas',
            useDirtyRect: true, // 性能优化：脏矩形渲染
        });

        chartRef.current = chart;

        // 通知外部图表已就绪
        if (onChartReady) {
            onChartReady(chart);
        }

        return chart;
    }, [theme, onChartReady]);

    // 设置 ResizeObserver
    useEffect(() => {
        if (!containerRef.current) return;

        resizeObserverRef.current = new ResizeObserver((entries) => {
            for (const entry of entries) {
                if (chartRef.current && entry.target === containerRef.current) {
                    chartRef.current.resize({
                        animation: {
                            duration: 200,
                            easing: 'cubicOut'
                        }
                    });
                }
            }
        });

        resizeObserverRef.current.observe(containerRef.current);

        return () => {
            if (resizeObserverRef.current) {
                resizeObserverRef.current.disconnect();
            }
        };
    }, []);

    // 初始化和销毁 ECharts 实例
    useEffect(() => {
        const chart = initChart();

        return () => {
            // 组件卸载时销毁实例
            if (chartRef.current) {
                chartRef.current.dispose();
                chartRef.current = null;
            }
        };
    }, [initChart]);

    // 更新图表配置
    useEffect(() => {
        if (!chartRef.current || !option) return;

        // 使用 notMerge 确保完全替换配置
        chartRef.current.setOption(option, {
            notMerge: false,
            lazyUpdate: true,
        });
    }, [option]);

    // 显示/隐藏加载动画
    useEffect(() => {
        if (!chartRef.current) return;

        if (loading) {
            chartRef.current.showLoading({
                text: '加载中...',
                color: '#06b6d4',
                textColor: '#94a3b8',
                maskColor: 'rgba(15, 23, 42, 0.8)',
                zlevel: 0,
                fontSize: 12,
                fontWeight: 'normal',
                spinnerRadius: 10,
                lineWidth: 2,
            });
        } else {
            chartRef.current.hideLoading();
        }
    }, [loading]);

    // 渲染加载状态
    if (loading && !chartRef.current) {
        return (
            <div
                className={`flex items-center justify-center bg-slate-900/50 rounded-xl ${className}`}
                style={{ height }}
            >
                <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 border-2 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin" />
                    <span className="text-xs text-slate-500">加载中...</span>
                </div>
            </div>
        );
    }

    // 渲染错误状态
    if (error) {
        return (
            <div
                className={`flex items-center justify-center bg-slate-900/50 rounded-xl ${className}`}
                style={{ height }}
            >
                <div className="flex flex-col items-center gap-3 text-center">
                    <div className="w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center">
                        <span className="text-rose-400 text-xl">!</span>
                    </div>
                    <p className="text-sm text-slate-400">{error.message || '加载失败'}</p>
                    {onRetry && (
                        <button
                            onClick={onRetry}
                            className="px-4 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-white rounded-lg flex items-center gap-2 transition-colors"
                        >
                            <RefreshCw size={12} />
                            重试
                        </button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div
            className={`relative group ${className}`}
            style={{ height }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* 标题栏（可选） */}
            {(title || showToolbar) && (
                <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-3 py-2">
                    {title && (
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                            {TitleIcon && <TitleIcon size={14} className="text-cyan-400" />}
                            {title}
                        </h3>
                    )}

                    {/* 工具栏 */}
                    {showToolbar && (
                        <div className={`flex items-center gap-1 transition-opacity duration-200 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
                            {exportData && (
                                <ExportButton
                                    data={exportData}
                                    filename={exportFilename}
                                    columns={exportColumns}
                                />
                            )}
                            {onMaximize && (
                                <button
                                    onClick={onMaximize}
                                    className="p-1.5 rounded-lg border border-transparent text-slate-500 hover:text-cyan-400 hover:bg-cyan-500/10 transition-all"
                                    title="最大化"
                                >
                                    <Maximize2 size={14} />
                                </button>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* 图表容器 */}
            <div
                ref={containerRef}
                className="w-full h-full"
                style={{ paddingTop: title || showToolbar ? '32px' : 0 }}
            />
        </div>
    );
};

/**
 * useChart - 获取 ChartContainer 内部的 ECharts 实例
 * 用于需要直接操作图表实例的场景
 */
export const useChart = () => {
    const chartRef = useRef(null);

    const setChart = useCallback((chart) => {
        chartRef.current = chart;
    }, []);

    return {
        chart: chartRef.current,
        setChart,
    };
};

export default ChartContainer;
