import { useState, useEffect, useRef } from 'react';

/**
 * 骨架屏组件 - 页面加载占位
 */
export function Skeleton({ className = '', variant = 'text', width, height, rounded = 'md' }) {
    const roundedClass = {
        'none': 'rounded-none',
        'sm': 'rounded-sm',
        'md': 'rounded-lg',
        'lg': 'rounded-2xl',
        'full': 'rounded-full'
    }[rounded] || 'rounded-lg';

    const baseClass = `animate-pulse bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 bg-[length:200%_100%] ${roundedClass}`;

    const style = {
        width: width || (variant === 'text' ? '100%' : undefined),
        height: height || (variant === 'text' ? '1rem' : undefined)
    };

    if (variant === 'circular') {
        return <div className={`${baseClass} rounded-full ${className}`} style={{ width: width || '3rem', height: height || '3rem' }} />;
    }

    if (variant === 'rectangular') {
        return <div className={`${baseClass} ${className}`} style={style} />;
    }

    return <div className={`${baseClass} ${className}`} style={style} />;
}

/**
 * 卡片骨架屏
 */
export function CardSkeleton({ showImage = true, lines = 3 }) {
    return (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            {showImage && (
                <Skeleton variant="rectangular" height="12rem" className="mb-4" rounded="lg" />
            )}
            <Skeleton variant="text" height="1.5rem" width="70%" className="mb-3" />
            {Array.from({ length: lines }).map((_, i) => (
                <Skeleton key={i} variant="text" height="1rem" className="mb-2" width={i === lines - 1 ? '60%' : '100%'} />
            ))}
            <div className="flex items-center gap-3 mt-4 pt-4 border-t border-slate-100">
                <Skeleton variant="circular" width="2rem" height="2rem" />
                <Skeleton variant="text" width="6rem" height="0.875rem" />
            </div>
        </div>
    );
}

/**
 * 列表骨架屏
 */
export function ListSkeleton({ count = 5, showAvatar = false }) {
    return (
        <div className="space-y-4">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-4 bg-white rounded-xl border border-slate-100">
                    {showAvatar && <Skeleton variant="circular" width="2.5rem" height="2.5rem" />}
                    <div className="flex-1">
                        <Skeleton variant="text" height="1rem" width="80%" className="mb-2" />
                        <Skeleton variant="text" height="0.75rem" width="50%" />
                    </div>
                    <Skeleton variant="text" width="4rem" height="0.75rem" />
                </div>
            ))}
        </div>
    );
}

/**
 * 表格骨架屏
 */
export function TableSkeleton({ rows = 5, cols = 4 }) {
    return (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="grid gap-4 p-4 bg-slate-50 border-b border-slate-200" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
                {Array.from({ length: cols }).map((_, i) => (
                    <Skeleton key={i} variant="text" height="1rem" />
                ))}
            </div>
            {Array.from({ length: rows }).map((_, rowIdx) => (
                <div key={rowIdx} className="grid gap-4 p-4 border-b border-slate-100" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
                    {Array.from({ length: cols }).map((_, colIdx) => (
                        <Skeleton key={colIdx} variant="text" height="0.875rem" width={colIdx === 0 ? '80%' : '60%'} />
                    ))}
                </div>
            ))}
        </div>
    );
}

/**
 * 图片懒加载组件
 */
export function LazyImage({ src, alt, className = '', fallback, onLoad, onError, ...props }) {
    const [isLoaded, setIsLoaded] = useState(false);
    const [hasError, setHasError] = useState(false);
    const [isInView, setIsInView] = useState(false);
    const imgRef = useRef(null);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsInView(true);
                    observer.disconnect();
                }
            },
            { rootMargin: '100px' }
        );

        if (imgRef.current) {
            observer.observe(imgRef.current);
        }

        return () => observer.disconnect();
    }, []);

    const handleLoad = (e) => {
        setIsLoaded(true);
        onLoad?.(e);
    };

    const handleError = (e) => {
        setHasError(true);
        onError?.(e);
    };

    // 默认占位图
    const placeholderSrc = fallback || 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"%3E%3Crect fill="%23f1f5f9" width="100" height="100"/%3E%3C/svg%3E';

    return (
        <div ref={imgRef} className={`relative overflow-hidden ${className}`} {...props}>
            {/* 加载占位 */}
            {!isLoaded && !hasError && (
                <div className="absolute inset-0 bg-slate-100 animate-pulse" />
            )}

            {/* 实际图片 */}
            {isInView && (
                <img
                    src={hasError ? placeholderSrc : src}
                    alt={alt}
                    className={`w-full h-full object-cover transition-opacity duration-300 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
                    onLoad={handleLoad}
                    onError={handleError}
                />
            )}

            {/* 未进入视口时的占位 */}
            {!isInView && (
                <div className="w-full h-full bg-slate-100" />
            )}
        </div>
    );
}

export default {
    Skeleton,
    CardSkeleton,
    ListSkeleton,
    TableSkeleton,
    LazyImage
};
