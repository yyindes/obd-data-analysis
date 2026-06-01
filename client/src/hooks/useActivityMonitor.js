/**
 * useActivityMonitor Hook
 * 监控用户活动（鼠标、键盘、触摸），超时自动登出
 * 
 * 功能:
 * - 监听 mousemove, keydown, click, scroll, touchstart 事件
 * - 可配置的超时时间（默认30分钟）
 * - 超时前显示警告（默认1分钟）
 * - 自动登出并跳转登录页
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../stores/useAuthStore';

// 默认配置
const DEFAULT_TIMEOUT = 30 * 60 * 1000; // 30分钟
const DEFAULT_WARNING_BEFORE = 60 * 1000; // 提前1分钟警告

export default function useActivityMonitor(options = {}) {
    const {
        timeout = DEFAULT_TIMEOUT,
        warningBefore = DEFAULT_WARNING_BEFORE,
        enabled = true,
        onWarning,
        onTimeout
    } = options;

    const navigate = useNavigate();
    const { logout, user } = useAuthStore();

    const lastActivityRef = useRef(Date.now());
    const timeoutIdRef = useRef(null);
    const warningIdRef = useRef(null);

    const [showWarning, setShowWarning] = useState(false);
    const [remainingTime, setRemainingTime] = useState(0);

    // 重置活动计时器
    const resetTimer = useCallback(() => {
        lastActivityRef.current = Date.now();
        setShowWarning(false);

        // 清除现有定时器
        if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
        if (warningIdRef.current) clearTimeout(warningIdRef.current);

        if (!enabled || !user) return;

        // 设置警告定时器
        warningIdRef.current = setTimeout(() => {
            setShowWarning(true);
            setRemainingTime(Math.ceil(warningBefore / 1000));
            onWarning?.();

            // 倒计时
            const countdownInterval = setInterval(() => {
                setRemainingTime(prev => {
                    if (prev <= 1) {
                        clearInterval(countdownInterval);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);

            // 保存 interval ID 以便清理
            warningIdRef.current = countdownInterval;
        }, timeout - warningBefore);

        // 设置超时定时器
        timeoutIdRef.current = setTimeout(() => {
            console.log('[ActivityMonitor] 用户空闲超时，自动登出');
            onTimeout?.();
            logout();
            navigate('/login', { state: { message: '由于长时间未操作，您已被自动登出' } });
        }, timeout);
    }, [enabled, user, timeout, warningBefore, logout, navigate, onWarning, onTimeout]);

    // 处理用户活动
    const handleActivity = useCallback(() => {
        if (showWarning) {
            // 如果警告显示中，用户有活动则取消警告
            setShowWarning(false);
        }
        resetTimer();
    }, [resetTimer, showWarning]);

    // 停留在页面时保持活跃（处理页面切换回来的情况）
    const handleVisibilityChange = useCallback(() => {
        if (document.visibilityState === 'visible' && user) {
            const timeSinceLastActivity = Date.now() - lastActivityRef.current;
            if (timeSinceLastActivity >= timeout) {
                // 超时了，直接登出
                logout();
                navigate('/login', { state: { message: '由于长时间未操作，您已被自动登出' } });
            } else {
                resetTimer();
            }
        }
    }, [user, timeout, logout, navigate, resetTimer]);

    useEffect(() => {
        if (!enabled || !user) return;

        const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];

        // 节流事件处理
        let throttleTimeout = null;
        const throttledHandler = () => {
            if (throttleTimeout) return;
            throttleTimeout = setTimeout(() => {
                throttleTimeout = null;
                handleActivity();
            }, 1000); // 1秒节流
        };

        // 添加事件监听
        events.forEach(event => {
            window.addEventListener(event, throttledHandler, { passive: true });
        });
        document.addEventListener('visibilitychange', handleVisibilityChange);

        // 初始化定时器
        resetTimer();

        return () => {
            events.forEach(event => {
                window.removeEventListener(event, throttledHandler);
            });
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
            if (warningIdRef.current) clearTimeout(warningIdRef.current);
        };
    }, [enabled, user, handleActivity, handleVisibilityChange, resetTimer]);

    return {
        showWarning,
        remainingTime,
        resetTimer,
        lastActivity: lastActivityRef.current
    };
}
