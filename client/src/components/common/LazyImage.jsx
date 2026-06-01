import { useState, useRef, useEffect } from 'react';
import { ImageIcon } from 'lucide-react';

/**
 * 图片懒加载组件
 * 使用 Intersection Observer API 实现视口可见时才加载图片
 */
export default function LazyImage({
    src,
    alt = '',
    className = '',
    placeholderClassName = '',
    fallback = null,
    threshold = 0.1
}) {
    const [isLoaded, setIsLoaded] = useState(false);
    const [isInView, setIsInView] = useState(false);
    const [hasError, setHasError] = useState(false);
    const imgRef = useRef(null);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsInView(true);
                    observer.disconnect();
                }
            },
            { threshold }
        );

        if (imgRef.current) {
            observer.observe(imgRef.current);
        }

        return () => observer.disconnect();
    }, [threshold]);

    const handleLoad = () => {
        setIsLoaded(true);
    };

    const handleError = () => {
        setHasError(true);
        setIsLoaded(true);
    };

    return (
        <div ref={imgRef} className={`relative ${className}`}>
            {/* 加载中或未加载时的占位符 */}
            {!isLoaded && (
                <div className={`absolute inset-0 bg-slate-100 flex items-center justify-center animate-pulse ${placeholderClassName}`}>
                    <ImageIcon className="text-slate-300" size={32} />
                </div>
            )}

            {/* 实际图片 - 仅在视口内时加载 */}
            {isInView && !hasError && (
                <img
                    src={src}
                    alt={alt}
                    className={`w-full h-full object-cover transition-opacity duration-300 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
                    onLoad={handleLoad}
                    onError={handleError}
                />
            )}

            {/* 加载失败时的回退内容 */}
            {hasError && (
                fallback || (
                    <div className="absolute inset-0 bg-slate-100 flex items-center justify-center">
                        <div className="text-center text-slate-400">
                            <ImageIcon size={32} className="mx-auto mb-2" />
                            <span className="text-xs">图片加载失败</span>
                        </div>
                    </div>
                )
            )}
        </div>
    );
}

/**
 * 背景图片懒加载组件
 */
export function LazyBackground({
    src,
    className = '',
    children,
    threshold = 0.1
}) {
    const [isInView, setIsInView] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);
    const divRef = useRef(null);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsInView(true);
                    observer.disconnect();
                }
            },
            { threshold }
        );

        if (divRef.current) {
            observer.observe(divRef.current);
        }

        return () => observer.disconnect();
    }, [threshold]);

    useEffect(() => {
        if (isInView && src) {
            const img = new Image();
            img.src = src;
            img.onload = () => setIsLoaded(true);
        }
    }, [isInView, src]);

    return (
        <div
            ref={divRef}
            className={`${className} transition-opacity duration-500 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
            style={isLoaded ? { backgroundImage: `url(${src})` } : {}}
        >
            {children}
        </div>
    );
}
