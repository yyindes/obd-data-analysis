import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

/**
 * ErrorState - 统一的错误状态组件
 * @param {string} message - 错误消息
 * @param {function} onRetry - 重试回调函数
 * @param {string} type - 类型: 'inline' | 'card' | 'full'
 */
const ErrorState = ({ message = '加载失败', onRetry, type = 'card' }) => {
    if (type === 'inline') {
        return (
            <div className="flex items-center gap-2 text-rose-400 text-sm">
                <AlertCircle size={14} />
                <span>{message}</span>
                {onRetry && (
                    <button
                        onClick={onRetry}
                        className="ml-2 text-xs text-slate-400 hover:text-white underline"
                    >
                        重试
                    </button>
                )}
            </div>
        );
    }

    if (type === 'full') {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="flex flex-col items-center gap-4 text-center">
                    <div className="w-16 h-16 rounded-full bg-rose-500/10 flex items-center justify-center">
                        <AlertCircle className="w-8 h-8 text-rose-400" />
                    </div>
                    <div>
                        <div className="text-white font-medium mb-1">数据加载失败</div>
                        <div className="text-slate-500 text-sm">{message}</div>
                    </div>
                    {onRetry && (
                        <button
                            onClick={onRetry}
                            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors"
                        >
                            <RefreshCw size={14} />
                            重试
                        </button>
                    )}
                </div>
            </div>
        );
    }

    // Default: card type
    return (
        <div className="p-6 rounded-2xl border border-rose-500/20 bg-rose-500/5 text-center">
            <div className="flex flex-col items-center gap-3">
                <AlertCircle className="w-8 h-8 text-rose-400" />
                <div className="text-rose-300 font-medium">{message}</div>
                {onRetry && (
                    <button
                        onClick={onRetry}
                        className="flex items-center gap-2 px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors text-sm"
                    >
                        <RefreshCw size={12} />
                        重试
                    </button>
                )}
            </div>
        </div>
    );
};

export default ErrorState;
