import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';

// 内存缓存 - 模块级别，所有 hook 实例共享
const dataCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 分钟缓存过期

// 生成缓存键
const getCacheKey = (vin, range, customDateRange, year) => {
    const dateRangePart = range === 'custom' && customDateRange
        ? `${customDateRange.startDate}_${customDateRange.endDate}`
        : range;
    return `${vin}_${dateRangePart}_${year || 'all'}`;
};

// 检查缓存是否有效
const isCacheValid = (cacheEntry) => {
    if (!cacheEntry) return false;
    return Date.now() - cacheEntry.timestamp < CACHE_TTL;
};

export const useOBDData = (vin, range, customDateRange) => {
    const { refreshKey, config } = useOBD();
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [stats, setStats] = useState({
        avgSpeed: 0,
        maxSpeed: 0,
        avgRpm: 0,
        avgNox: 0,
        avgTorque: 0,
        avgEfficiency: 0
    });

    // 用于追踪是否强制刷新
    const forceRefreshRef = useRef(false);
    // 用于追踪上一次的 refreshKey
    const lastRefreshKeyRef = useRef(refreshKey);
    // 用于取消正在进行的重试
    const abortControllerRef = useRef(null);

    const fetchData = useCallback(async (forceRefresh = false) => {
        if (!vin) return;
        if (range === 'custom' && (!customDateRange?.startDate || !customDateRange?.endDate)) return;

        const cacheKey = getCacheKey(vin, range, customDateRange, config?.analysisYear);

        // 检查缓存（除非强制刷新或 refreshKey 变化）
        const isRefreshKeyChanged = lastRefreshKeyRef.current !== refreshKey;
        lastRefreshKeyRef.current = refreshKey;

        if (!forceRefresh && !isRefreshKeyChanged) {
            const cached = dataCache.get(cacheKey);
            if (isCacheValid(cached)) {
                console.log(`[useOBDData] 使用缓存数据: ${cacheKey}`);
                setData(cached.data.trend || []);
                setStats(cached.data.stats || {});
                return;
            }
        }

        // 取消之前的请求
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        abortControllerRef.current = new AbortController();

        setLoading(true);
        setError(null);

        try {
            // Build Query Params
            const params = new URLSearchParams({ range });
            if (config?.analysisYear) {
                params.append('year', config.analysisYear);
            }
            if (range === 'custom' && customDateRange) {
                params.append('startDate', customDateRange.startDate);
                params.append('endDate', customDateRange.endDate);
            }

            const url = `/obd/overview/dashboard?${params.toString()}&vin=${vin}`;

            // 使用 api 系统封装请求 (自动处理 Token, Retry, 401 Redirect)
            const response = await api.get(url, {
                signal: abortControllerRef.current.signal
            });
            const result = response.data;

            console.log(`[useOBDData] 获取新数据: ${vin}`, {
                trendRows: result.trend?.length,
                stats: result.stats,
                cached: false
            });

            // 存入缓存
            dataCache.set(cacheKey, {
                data: result,
                timestamp: Date.now()
            });

            setData(result.trend || []);
            setStats(result.stats || {
                avgSpeed: 0,
                maxSpeed: 0,
                avgRpm: 0,
                avgNox: 0,
                avgTorque: 0,
                avgEfficiency: 0,
                fleetEfficiency: 0
            });

        } catch (err) {
            if (err.name === 'AbortError' || err.message === 'canceled') {
                console.log('[useOBDData] 请求已取消');
                return;
            }

            // 如果是 401，api.js 会自动处理跳转，无需 toast
            if (err.response?.status !== 401) {
                console.error('Failed to fetch vehicle data:', err);
                setError(err);
                toast.error('获取车辆数据失败');
            }
        } finally {
            setLoading(false);
        }
    }, [vin, range, customDateRange, refreshKey, config?.analysisYear]);

    useEffect(() => {
        fetchData(forceRefreshRef.current);
        forceRefreshRef.current = false;

        // 清理函数
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, [fetchData]);

    // 强制刷新函数
    const refresh = useCallback(() => {
        forceRefreshRef.current = true;
        fetchData(true);
    }, [fetchData]);

    // 清除缓存函数（供外部调用）
    const clearCache = useCallback(() => {
        dataCache.clear();
        console.log('[useOBDData] 缓存已清除');
    }, []);

    return { data, loading, error, stats, refresh, clearCache, retryCount: 0 };
};

// 导出缓存管理函数供其他组件使用
export const obdDataCache = {
    clear: () => dataCache.clear(),
    size: () => dataCache.size,
    has: (key) => dataCache.has(key)
};
