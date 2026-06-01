import { useState, useEffect, useCallback } from 'react';

/**
 * useUserPreferences - 用户偏好持久化 Hook
 * 将用户设置保存到 localStorage，页面刷新后自动恢复
 */

const STORAGE_KEY = 'obd_user_preferences';

// 默认偏好设置
const defaultPreferences = {
    viewMode: 'overview',
    dateRange: '24h',
    analysisYear: '2024',
    showBenchmark: true,
    lastSelectedVin: '',
    theme: 'dark',
    chartSettings: {
        showLabels: true,
        animationEnabled: true,
    },
};

export const useUserPreferences = () => {
    const [preferences, setPreferences] = useState(() => {
        // 初始化时从 localStorage 读取
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                return { ...defaultPreferences, ...parsed };
            }
        } catch (e) {
            console.warn('[useUserPreferences] Failed to load preferences:', e);
        }
        return defaultPreferences;
    });

    // 保存偏好到 localStorage
    const savePreferences = useCallback((updates) => {
        setPreferences(prev => {
            const newPrefs = { ...prev, ...updates };
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(newPrefs));
            } catch (e) {
                console.warn('[useUserPreferences] Failed to save preferences:', e);
            }
            return newPrefs;
        });
    }, []);

    // 更新单个偏好
    const updatePreference = useCallback((key, value) => {
        savePreferences({ [key]: value });
    }, [savePreferences]);

    // 重置为默认值
    const resetPreferences = useCallback(() => {
        setPreferences(defaultPreferences);
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            console.warn('[useUserPreferences] Failed to clear preferences:', e);
        }
    }, []);

    return {
        preferences,
        savePreferences,
        updatePreference,
        resetPreferences,
    };
};

export default useUserPreferences;
