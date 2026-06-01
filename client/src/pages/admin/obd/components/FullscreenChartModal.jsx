import React from 'react';
import * as echarts from 'echarts';
import { X, Maximize2 } from 'lucide-react';

/**
 * FullscreenChartModal - 公共全屏图表 Modal 组件
 * @param {boolean} isOpen - 是否显示
 * @param {function} onClose - 关闭回调
 * @param {string} title - 标题
 * @param {React.ReactNode} icon - 标题图标
 * @param {object} chartInstance - 原始 ECharts 实例 (用于克隆配置)
 * @param {React.ReactNode} children - 自定义内容 (如 summary 卡片)
 */
const FullscreenChartModal = ({ isOpen, onClose, title, icon, chartInstance, children }) => {
    // ESC 关闭
    React.useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isOpen) onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={onClose}
        >
            <div
                className="relative w-full h-full bg-slate-900 rounded-xl border border-white/10 p-6 shadow-2xl"
                onClick={e => e.stopPropagation()}
            >
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all z-10"
                    title="关闭"
                >
                    <X size={20} />
                </button>

                <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-3">
                    {icon}
                    {title}
                </h2>

                <div className="h-[calc(100%-60px)]">
                    {chartInstance ? (
                        <FullscreenChartContent chartInstance={chartInstance} />
                    ) : (
                        children
                    )}
                </div>
            </div>
        </div>
    );
};

/**
 * FullscreenChartContent - 全屏图表内容，带 dataZoom 支持
 */
const FullscreenChartContent = ({ chartInstance }) => {
    const containerRef = React.useRef(null);
    const fullscreenChartRef = React.useRef(null);

    React.useEffect(() => {
        if (!chartInstance || !containerRef.current) return;

        // 获取原始配置
        const option = chartInstance.getOption();

        // 添加 dataZoom 支持鼠标滚轮缩放
        option.dataZoom = [
            {
                type: 'inside',
                xAxisIndex: 0,
                filterMode: 'none',
                zoomOnMouseWheel: true,
                moveOnMouseMove: true,
                moveOnMouseWheel: false,
            },
            {
                type: 'slider',
                xAxisIndex: 0,
                height: 20,
                bottom: 10,
                borderColor: 'transparent',
                backgroundColor: 'rgba(71, 85, 105, 0.3)',
                fillerColor: 'rgba(56, 189, 248, 0.2)',
                handleStyle: { color: '#38bdf8', borderColor: '#38bdf8' },
                textStyle: { color: '#94a3b8', fontSize: 10 },
                dataBackground: {
                    lineStyle: { color: '#475569' },
                    areaStyle: { color: 'rgba(71, 85, 105, 0.3)' }
                },
                selectedDataBackground: {
                    lineStyle: { color: '#38bdf8' },
                    areaStyle: { color: 'rgba(56, 189, 248, 0.1)' }
                }
            }
        ];

        // 调整 grid 为 slider 留出空间
        if (option.grid && option.grid[0]) {
            option.grid[0].bottom = '15%';
        }

        // 放大时显示所有 X 轴标签
        if (option.xAxis && option.xAxis[0]) {
            option.xAxis[0].axisLabel = {
                ...option.xAxis[0].axisLabel,
                interval: 0,
                rotate: 30,
                hideOverlap: true,
            };
        }

        // 初始化全屏图表
        fullscreenChartRef.current = echarts.init(containerRef.current);
        fullscreenChartRef.current.setOption(option);

        // 延迟 resize 确保容器尺寸已计算
        const handleResize = () => fullscreenChartRef.current?.resize();
        window.addEventListener('resize', handleResize);
        setTimeout(handleResize, 100);

        return () => {
            window.removeEventListener('resize', handleResize);
            fullscreenChartRef.current?.dispose();
        };
    }, [chartInstance]);

    return <div ref={containerRef} className="w-full h-full" />;
};

/**
 * MaximizeButton - 最大化按钮组件
 */
export const MaximizeButton = ({ onClick, className = '', color = 'slate' }) => {
    const colorClasses = {
        slate: 'text-slate-500 hover:text-slate-300 hover:bg-slate-500/10',
        cyan: 'text-slate-500 hover:text-cyan-400 hover:bg-cyan-500/10',
        rose: 'text-slate-500 hover:text-rose-400 hover:bg-rose-500/10',
        emerald: 'text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10',
        orange: 'text-slate-500 hover:text-orange-400 hover:bg-orange-500/10',
        sky: 'text-slate-500 hover:text-sky-400 hover:bg-sky-500/10',
    };

    return (
        <button
            onClick={onClick}
            className={`p-1.5 rounded-lg border border-transparent transition-all opacity-0 group-hover:opacity-100 ${colorClasses[color] || colorClasses.slate} ${className}`}
            title="最大化"
        >
            <Maximize2 size={14} />
        </button>
    );
};

export default FullscreenChartModal;
