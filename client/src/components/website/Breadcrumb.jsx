import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

/**
 * 面包屑导航组件
 * 可自动根据路由生成或手动指定路径
 */

// 路由映射表
const routeMap = {
    '/website': { label: '首页', icon: Home },
    '/website/about': { label: '关于我们' },
    '/website/news': { label: '新闻中心' },
    '/website/party': { label: '党建引领' },
    '/website/testing': { label: '检验检测' },
    '/website/innovation': { label: '科技创新' },
    '/website/disclosure': { label: '信息公示' },
    '/website/cooperation': { label: '招商合作' },
};

export default function Breadcrumb({
    items,          // 手动指定的面包屑项 [{path, label}]
    currentLabel,   // 当前页面标签（用于详情页）
    className = '',
    variant = 'default' // 'default' | 'light' (用于深色背景)
}) {
    const location = useLocation();

    // 如果没有手动指定，则自动生成
    const breadcrumbItems = items || (() => {
        const paths = location.pathname.split('/').filter(Boolean);
        const result = [];
        let currentPath = '';

        for (const path of paths) {
            currentPath += `/${path}`;
            const routeInfo = routeMap[currentPath];
            if (routeInfo) {
                result.push({
                    path: currentPath,
                    label: routeInfo.label,
                    icon: routeInfo.icon
                });
            }
        }

        // 添加当前页面标签（如果有）
        if (currentLabel) {
            result.push({ label: currentLabel });
        }

        return result;
    })();

    if (breadcrumbItems.length <= 1) return null;

    const baseStyles = variant === 'light'
        ? 'text-white/60 hover:text-white'
        : 'text-slate-500 hover:text-blue-600';

    const activeStyles = variant === 'light'
        ? 'text-white'
        : 'text-slate-800';

    const separatorStyles = variant === 'light'
        ? 'text-white/40'
        : 'text-slate-300';

    return (
        <nav className={`flex items-center gap-2 text-sm ${className}`} aria-label="Breadcrumb">
            {breadcrumbItems.map((item, index) => {
                const isLast = index === breadcrumbItems.length - 1;
                const Icon = item.icon;

                return (
                    <div key={index} className="flex items-center gap-2">
                        {index > 0 && (
                            <ChevronRight size={14} className={separatorStyles} />
                        )}

                        {isLast ? (
                            <span className={`font-medium ${activeStyles} flex items-center gap-1`}>
                                {Icon && <Icon size={14} />}
                                {item.label}
                            </span>
                        ) : (
                            <Link
                                to={item.path}
                                className={`transition-colors flex items-center gap-1 ${baseStyles}`}
                            >
                                {Icon && <Icon size={14} />}
                                {item.label}
                            </Link>
                        )}
                    </div>
                );
            })}
        </nav>
    );
}

/**
 * 页面头部面包屑 - 用于深色背景
 */
export function PageBreadcrumb({ currentLabel }) {
    return (
        <div className="animate-fade-in-down">
            <Breadcrumb currentLabel={currentLabel} variant="light" />
        </div>
    );
}
