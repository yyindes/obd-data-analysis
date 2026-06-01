import { useState, useEffect, useCallback } from 'react';
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCw, Download } from 'lucide-react';
import { createPortal } from 'react-dom';

/**
 * 图片预览组件
 * 支持放大、缩小、旋转、关闭等操作
 */
export default function ImagePreview({
    src,
    alt = '',
    isOpen = false,
    onClose,
    images = [], // 图片列表（支持多图切换）
    initialIndex = 0
}) {
    const [scale, setScale] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [currentIndex, setCurrentIndex] = useState(initialIndex);

    // 多图模式
    const imageList = images.length > 0 ? images : (src ? [src] : []);
    const currentImage = imageList[currentIndex] || '';
    const hasMultiple = imageList.length > 1;

    useEffect(() => {
        if (isOpen) {
            setScale(1);
            setRotation(0);
            setCurrentIndex(initialIndex);
            // 禁止背景滚动
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen, initialIndex]);

    // 键盘操作
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e) => {
            switch (e.key) {
                case 'Escape':
                    onClose?.();
                    break;
                case 'ArrowLeft':
                    if (hasMultiple) setCurrentIndex(i => (i - 1 + imageList.length) % imageList.length);
                    break;
                case 'ArrowRight':
                    if (hasMultiple) setCurrentIndex(i => (i + 1) % imageList.length);
                    break;
                case '+':
                case '=':
                    setScale(s => Math.min(s + 0.25, 3));
                    break;
                case '-':
                    setScale(s => Math.max(s - 0.25, 0.5));
                    break;
                case 'r':
                    setRotation(r => (r + 90) % 360);
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, hasMultiple, imageList.length, onClose]);

    const handleZoomIn = () => setScale(s => Math.min(s + 0.25, 3));
    const handleZoomOut = () => setScale(s => Math.max(s - 0.25, 0.5));
    const handleRotate = () => setRotation(r => (r + 90) % 360);
    const handleDownload = () => {
        if (currentImage) {
            const link = document.createElement('a');
            link.href = currentImage;
            link.download = alt || 'image';
            link.click();
        }
    };

    if (!isOpen || !currentImage) return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center"
            onClick={onClose}
        >
            {/* 关闭按钮 */}
            <button
                onClick={onClose}
                className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-10"
            >
                <X size={24} />
            </button>

            {/* 工具栏 */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/60 backdrop-blur-sm rounded-full px-4 py-2 z-10">
                <button onClick={handleZoomOut} className="p-2 text-white/80 hover:text-white transition-colors" title="缩小 (-)">
                    <ZoomOut size={20} />
                </button>
                <span className="text-white text-sm font-mono min-w-[50px] text-center">{Math.round(scale * 100)}%</span>
                <button onClick={handleZoomIn} className="p-2 text-white/80 hover:text-white transition-colors" title="放大 (+)">
                    <ZoomIn size={20} />
                </button>
                <div className="w-px h-6 bg-white/20 mx-1" />
                <button onClick={handleRotate} className="p-2 text-white/80 hover:text-white transition-colors" title="旋转 (R)">
                    <RotateCw size={20} />
                </button>
                <button onClick={handleDownload} className="p-2 text-white/80 hover:text-white transition-colors" title="下载">
                    <Download size={20} />
                </button>
                {hasMultiple && (
                    <>
                        <div className="w-px h-6 bg-white/20 mx-1" />
                        <span className="text-white text-sm">{currentIndex + 1} / {imageList.length}</span>
                    </>
                )}
            </div>

            {/* 左右切换按钮 */}
            {hasMultiple && (
                <>
                    <button
                        onClick={(e) => { e.stopPropagation(); setCurrentIndex(i => (i - 1 + imageList.length) % imageList.length); }}
                        className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
                    >
                        <ChevronLeft size={28} />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); setCurrentIndex(i => (i + 1) % imageList.length); }}
                        className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
                    >
                        <ChevronRight size={28} />
                    </button>
                </>
            )}

            {/* 图片 */}
            <img
                src={currentImage}
                alt={alt}
                onClick={(e) => e.stopPropagation()}
                className="max-w-[90vw] max-h-[85vh] object-contain transition-transform duration-200 select-none"
                style={{
                    transform: `scale(${scale}) rotate(${rotation}deg)`,
                    cursor: scale > 1 ? 'move' : 'default'
                }}
                draggable={false}
            />
        </div>,
        document.body
    );
}

/**
 * 可点击预览的图片封装
 */
export function PreviewableImage({ src, alt = '', className = '', ...props }) {
    const [previewOpen, setPreviewOpen] = useState(false);

    if (!src) return null;

    return (
        <>
            <img
                src={src}
                alt={alt}
                className={`cursor-pointer hover:opacity-90 transition-opacity ${className}`}
                onClick={() => setPreviewOpen(true)}
                {...props}
            />
            <ImagePreview
                src={src}
                alt={alt}
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
            />
        </>
    );
}
