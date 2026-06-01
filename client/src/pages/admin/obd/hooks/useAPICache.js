import { useState, useCallback, useRef } from 'react';

/**
 * P2: API Response Cache Hook
 * Caches API responses to avoid redundant requests
 */
const useAPICache = (ttlMs = 5 * 60 * 1000) => { // Default 5 min TTL
    const cacheRef = useRef(new Map());

    const getCacheKey = (url, params) => {
        const sortedParams = Object.keys(params || {}).sort().map(k => `${k}=${params[k]}`).join('&');
        return `${url}?${sortedParams}`;
    };

    const isExpired = (entry) => {
        return Date.now() - entry.timestamp > ttlMs;
    };

    const get = useCallback((url, params) => {
        const key = getCacheKey(url, params);
        const entry = cacheRef.current.get(key);
        if (entry && !isExpired(entry)) {
            return entry.data;
        }
        return null;
    }, [ttlMs]);

    const set = useCallback((url, params, data) => {
        const key = getCacheKey(url, params);
        cacheRef.current.set(key, {
            data,
            timestamp: Date.now()
        });
    }, []);

    const invalidate = useCallback((urlPattern) => {
        if (!urlPattern) {
            cacheRef.current.clear();
            return;
        }
        for (const key of cacheRef.current.keys()) {
            if (key.includes(urlPattern)) {
                cacheRef.current.delete(key);
            }
        }
    }, []);

    const fetchWithCache = useCallback(async (url, params, fetchFn) => {
        const cached = get(url, params);
        if (cached) {
            return cached;
        }

        const data = await fetchFn();
        set(url, params, data);
        return data;
    }, [get, set]);

    return {
        get,
        set,
        invalidate,
        fetchWithCache,
        cacheSize: () => cacheRef.current.size
    };
};

export default useAPICache;
