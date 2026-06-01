/**
 * TaskWatcher - 任务关注/收藏组件
 */

import { useState, useEffect } from 'react';
import { Eye, EyeOff, Star, Users } from 'lucide-react';
import api from '../services/api';

export default function TaskWatcher({ taskId, size = 'md', variant = 'default' }) {
    const [isWatching, setIsWatching] = useState(false);
    const [watcherCount, setWatcherCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const [showWatchers, setShowWatchers] = useState(false);
    const [watchers, setWatchers] = useState([]);

    useEffect(() => {
        if (!taskId) return;
        checkWatchStatus();
    }, [taskId]);

    const checkWatchStatus = async () => {
        try {
            const res = await api.get(`/tasks/${taskId}/watching`);
            setIsWatching(res.data?.watching || false);

            const watchersRes = await api.get(`/tasks/${taskId}/watchers`);
            setWatchers(watchersRes.data?.data || []);
            setWatcherCount(watchersRes.data?.data?.length || 0);
        } catch (error) {
            console.error('Check watch status failed:', error);
        }
    };

    const handleToggle = async () => {
        setLoading(true);
        try {
            if (isWatching) {
                await api.delete(`/tasks/${taskId}/unwatch`);
                setIsWatching(false);
                setWatcherCount(c => Math.max(0, c - 1));
            } else {
                await api.post(`/tasks/${taskId}/watch`);
                setIsWatching(true);
                setWatcherCount(c => c + 1);
            }
        } catch (error) {
            console.error('Toggle watch failed:', error);
        } finally {
            setLoading(false);
        }
    };

    const sizeClasses = {
        sm: 'p-1.5 text-xs',
        md: 'p-2 text-sm',
        lg: 'p-2.5 text-base'
    };

    const iconSizes = {
        sm: 'w-3.5 h-3.5',
        md: 'w-4 h-4',
        lg: 'w-5 h-5'
    };

    // Variant Styles
    const getButtonStyles = () => {
        if (variant === 'ghost') {
            const base = 'backdrop-blur-sm border transition-all';
            if (isWatching) return `${base} border-yellow-200/50 bg-yellow-400/20 text-yellow-100 hover:bg-yellow-400/30`;
            return `${base} border-transparent bg-white/10 text-white hover:bg-white/20`;
        }
        // Default
        if (isWatching) return 'border-yellow-300 bg-yellow-50 text-yellow-600 hover:bg-yellow-100 border';
        return 'border-gray-200 text-gray-500 hover:bg-gray-50 border';
    };

    const getCountStyles = () => {
        if (variant === 'ghost') return 'text-white/80 hover:text-white';
        return 'text-gray-500 hover:text-gray-700';
    };

    return (
        <div className="relative inline-flex items-center gap-1">
            {/* Watch Toggle Button */}
            <button
                onClick={handleToggle}
                disabled={loading}
                className={`
          flex items-center gap-1.5 rounded-lg transition-colors
          ${sizeClasses[size]}
          ${getButtonStyles()}
          ${loading ? 'opacity-50 cursor-not-allowed' : ''}
        `}
                title={isWatching ? '取消关注' : '关注任务'}
            >
                {isWatching ? (
                    <Star className={`${iconSizes[size]} fill-current`} />
                ) : (
                    <Eye className={iconSizes[size]} />
                )}
                <span className="hidden sm:inline">
                    {isWatching ? '已关注' : '关注'}
                </span>
            </button>

            {/* Watcher Count */}
            {watcherCount > 0 && (
                <button
                    onClick={() => setShowWatchers(!showWatchers)}
                    className={`
            flex items-center gap-1
            ${sizeClasses[size]}
            ${getCountStyles()}
          `}
                    title="查看关注者"
                >
                    <Users className={iconSizes[size]} />
                    <span>{watcherCount}</span>
                </button>
            )}

            {/* Watchers Dropdown */}
            {showWatchers && watchers.length > 0 && (
                <div className="absolute top-full right-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-200 py-2 min-w-[180px] z-10">
                    <div className="px-3 py-1 text-xs text-gray-500 border-b border-gray-100">
                        {watcherCount} 人关注
                    </div>
                    {watchers.map(w => (
                        <div key={w.id} className="px-3 py-2 flex items-center gap-2 hover:bg-gray-50">
                            {w.avatar ? (
                                <img src={w.avatar} className="w-6 h-6 rounded-full" alt="" />
                            ) : (
                                <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs text-gray-500">
                                    {w.real_name?.[0] || '?'}
                                </div>
                            )}
                            <span className="text-sm text-gray-700">{w.real_name}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
