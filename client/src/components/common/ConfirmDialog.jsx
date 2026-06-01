/**
 * ConfirmDialog - 全局统一确认弹窗组件
 * 支持 danger/warning/info 三种类型
 */

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

const typeConfig = {
    danger: {
        icon: AlertTriangle,
        iconBg: 'bg-red-100',
        iconColor: 'text-red-600',
        confirmBg: 'bg-red-600 hover:bg-red-700',
        confirmText: 'text-white'
    },
    warning: {
        icon: AlertCircle,
        iconBg: 'bg-amber-100',
        iconColor: 'text-amber-600',
        confirmBg: 'bg-amber-600 hover:bg-amber-700',
        confirmText: 'text-white'
    },
    info: {
        icon: Info,
        iconBg: 'bg-blue-100',
        iconColor: 'text-blue-600',
        confirmBg: 'bg-blue-600 hover:bg-blue-700',
        confirmText: 'text-white'
    }
};

export default function ConfirmDialog({
    isOpen,
    onClose,
    onConfirm,
    title = '确认操作',
    message = '确定要执行此操作吗？',
    type = 'warning',
    confirmText = '确定',
    cancelText = '取消',
    showCancel = true
}) {
    const dialogRef = useRef(null);
    const config = typeConfig[type] || typeConfig.warning;
    const Icon = config.icon;

    // ESC 关闭
    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };
        document.addEventListener('keydown', handleEsc);
        return () => document.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    // 焦点管理
    useEffect(() => {
        if (isOpen && dialogRef.current) {
            dialogRef.current.focus();
        }
    }, [isOpen]);

    // 阻止背景滚动
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
            onClick={onClose}
        >
            {/* 遮罩层 */}
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in" />

            {/* 弹窗主体 */}
            <div
                ref={dialogRef}
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
                className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md transform animate-scale-in"
            >
                {/* 关闭按钮 */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
                >
                    <X size={18} />
                </button>

                <div className="p-6">
                    {/* 图标 */}
                    <div className="flex justify-center mb-4">
                        <div className={`p-4 rounded-full ${config.iconBg}`}>
                            <Icon size={32} className={config.iconColor} />
                        </div>
                    </div>

                    {/* 标题 */}
                    <h3 className="text-lg font-bold text-gray-900 text-center mb-2">
                        {title}
                    </h3>

                    {/* 内容 */}
                    <p className="text-gray-600 text-center text-sm leading-relaxed">
                        {message}
                    </p>
                </div>

                {/* 按钮区 */}
                <div className="px-6 pb-6 flex gap-3">
                    {showCancel && (
                        <button
                            onClick={onClose}
                            className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all"
                        >
                            {cancelText}
                        </button>
                    )}
                    <button
                        onClick={() => {
                            onConfirm();
                            onClose();
                        }}
                        className={`flex-1 px-4 py-2.5 rounded-xl font-medium transition-all shadow-sm ${config.confirmBg} ${config.confirmText}`}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>

            <style>{`
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scale-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-fade-in {
          animation: fade-in 0.15s ease-out;
        }
        .animate-scale-in {
          animation: scale-in 0.2s ease-out;
        }
      `}</style>
        </div>,
        document.body
    );
}
