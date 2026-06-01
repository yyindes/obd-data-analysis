/**
 * ConfirmContext - 全局确认弹窗上下文
 * 提供 Promise-based 的 confirm() API
 */

import { createContext, useContext, useState, useCallback } from 'react';
import ConfirmDialog from '../components/common/ConfirmDialog';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
    const [dialogState, setDialogState] = useState({
        isOpen: false,
        title: '',
        message: '',
        type: 'warning',
        confirmText: '确定',
        cancelText: '取消',
        showCancel: true,
        resolve: null
    });

    const confirm = useCallback((options) => {
        return new Promise((resolve) => {
            setDialogState({
                isOpen: true,
                title: options.title || '确认操作',
                message: options.message || '确定要执行此操作吗？',
                type: options.type || 'warning',
                confirmText: options.confirmText || '确定',
                cancelText: options.cancelText || '取消',
                showCancel: options.showCancel !== false,
                resolve
            });
        });
    }, []);

    const handleClose = useCallback(() => {
        if (dialogState.resolve) {
            dialogState.resolve(false);
        }
        setDialogState((prev) => ({ ...prev, isOpen: false, resolve: null }));
    }, [dialogState.resolve]);

    const handleConfirm = useCallback(() => {
        if (dialogState.resolve) {
            dialogState.resolve(true);
        }
        setDialogState((prev) => ({ ...prev, isOpen: false, resolve: null }));
    }, [dialogState.resolve]);

    return (
        <ConfirmContext.Provider value={{ confirm }}>
            {children}
            <ConfirmDialog
                isOpen={dialogState.isOpen}
                onClose={handleClose}
                onConfirm={handleConfirm}
                title={dialogState.title}
                message={dialogState.message}
                type={dialogState.type}
                confirmText={dialogState.confirmText}
                cancelText={dialogState.cancelText}
                showCancel={dialogState.showCancel}
            />
        </ConfirmContext.Provider>
    );
}

export function useConfirm() {
    const context = useContext(ConfirmContext);
    if (!context) {
        throw new Error('useConfirm must be used within a ConfirmProvider');
    }
    return context;
}

export default ConfirmContext;
