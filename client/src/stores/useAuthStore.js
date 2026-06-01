/**
 * Zustand Auth Store (Manual Persistence Version)
 * 彻底解决刷新页面由于 Zustand persist 异步恢复导致的闪退问题
 * 
 * 机制变更：
 * 1. 移除 persist 中间件
 * 2. Store 初始化时直接同步读取 localStorage
 * 3. Login/Logout/Update 操作时手动同步 localStorage
 */

import { create } from 'zustand';
import axios from 'axios';  // Import axios for logout direct call
import { authAPI } from '../services/api';
import { apiPath } from '../config/runtime';

const STORAGE_KEYS = {
  TOKEN: 'obd_token',
  REFRESH_TOKEN: 'obd_refresh_token',
  USER: 'obd_user',
  AUTH: 'obd_auth_storage'
};

// ============================================
// 初始化状态读取 (同步执行)
// ============================================
const getInitialState = () => {
  try {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    const userStr = localStorage.getItem(STORAGE_KEYS.USER);
    console.log('[MONITOR] AuthStore initializing. Found Token:', !!token, 'Found UserData:', !!userStr);


    // [DEV DISABLED] Proactive client-side expiration check.
    // 开发阶段禁用此检查，避免意外登出
    // if (token) {
    //   try {
    //     const payload = JSON.parse(atob(token.split('.')[1]));
    //     const now = Math.floor(Date.now() / 1000);
    //     const CLOCK_TOLERANCE = 300;
    //     if (payload.exp && payload.exp + CLOCK_TOLERANCE < now) {
    //       console.warn('[AUTH] Found expired token in storage...');
    //       localStorage.removeItem(STORAGE_KEYS.TOKEN);
    //       localStorage.removeItem(STORAGE_KEYS.USER);
    //       return { user: null, token: null, loading: false, _hasHydrated: true };
    //     }
    //   } catch (e) {
    //     console.warn('[AUTH] Invalid token format...');
    //     localStorage.removeItem(STORAGE_KEYS.TOKEN);
    //     localStorage.removeItem(STORAGE_KEYS.USER);
    //     return { user: null, token: null, loading: false, _hasHydrated: true };
    //   }
    // }


    let user = null;
    if (userStr && token) {
      try {
        user = JSON.parse(userStr);
      } catch (e) {
        console.error('[AUTH] Failed to parse user from storage');
      }
    }

    return {
      user,
      token,
      // 如果有 token，视为已加载；否则也是已加载（未登录状态）
      // 只有在需要验证 token 有效性时才需要 loading (可以在 useEffect 中做)
      // 这里我们信任 localStorage，直接设为 false，避免 ProtectedRoute 闪烁
      loading: false,
      _hasHydrated: true
    };
  } catch (e) {
    console.error('[AUTH] Initialization error:', e);
    return { user: null, token: null, loading: false, _hasHydrated: true };
  }
};

const initialState = getInitialState();

const useAuthStore = create((set, get) => ({
  // State
  user: initialState.user,
  token: initialState.token,
  loading: initialState.loading,
  _hasHydrated: initialState._hasHydrated,

  // Actions
  setUser: (user) => {
    if (user) localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    else localStorage.removeItem(STORAGE_KEYS.USER);
    set({ user });
  },

  setToken: (token) => {
    if (token) localStorage.setItem(STORAGE_KEYS.TOKEN, token);
    else localStorage.removeItem(STORAGE_KEYS.TOKEN);
    set({ token });
  },

  setLoading: (loading) => set({ loading }),

  // 登录
  login: async (username, password) => {
    set({ loading: true });
    try {
      const response = await authAPI.login({ username, password });
      const { user, token, refreshToken } = response.data;

      // 1. Write to localStorage
      localStorage.setItem(STORAGE_KEYS.TOKEN, token);
      if (refreshToken) localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));

      // Cleanup old persist cache if any
      localStorage.removeItem(STORAGE_KEYS.AUTH);
      localStorage.removeItem('auth-storage'); // Cleanup legacy key

      // 2. Update State
      console.log('[MONITOR] Login success. Setting user state for:', user.username);
      set({ user, token, loading: false });
      return user;
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },

  // 注册
  register: async (username, email, password, real_name, phone, department_id, position, additional_departments) => {
    set({ loading: true });
    try {
      const response = await authAPI.register({ username, email, password, real_name, phone, department_id, position, additional_departments });
      const { user, token, refreshToken } = response.data;

      localStorage.setItem(STORAGE_KEYS.TOKEN, token);
      if (refreshToken) localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));

      localStorage.removeItem(STORAGE_KEYS.AUTH);
      localStorage.removeItem('auth-storage'); // Cleanup legacy key

      set({ user, token, loading: false });
      return user;
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },

  // 刷新用户信息
  refreshUser: async () => {
    const { token } = get();
    if (!token) return;

    try {
      const response = await authAPI.getMe();
      const user = response.data;
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
      console.log('[MONITOR] refreshUser success. User:', user.username);
      set({ user });
      return user;
    } catch (error) {
      console.error('Refresh user failed:', error);
      // 如果获取用户信息失败（如401），api.js 拦截器会处理登出
    }
  },

  // 登出
  logout: async () => {
    try {
      const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      if (refreshToken) {
        // Best effort notification to server
        // Don't await strictly to ensure UI cleanup happens promptly
        axios.post(apiPath('/auth/logout'), { refreshToken }).catch(e => console.warn('Logout hook failed', e));
      }
    } catch (e) {
      // Ignore
    }

    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.removeItem(STORAGE_KEYS.AUTH);
    localStorage.removeItem('token'); // Cleanup legacy
    localStorage.removeItem('user');  // Cleanup legacy
    localStorage.removeItem('auth-storage'); // Cleanup legacy
    set({ user: null, token: null });
  },

  // 更新用户信息
  updateUser: (newUser) => {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(newUser));
    set({ user: newUser });
  },

  // 检查是否已登录
  isAuthenticated: () => {
    const state = get();
    return !!state.user && !!state.token;
  },

  // 检查用户权限
  hasPermission: (permission) => {
    const { user } = get();
    if (!user) return false;
    if (user.role === 'admin' || user.role === 'superadmin') return true;
    if (user.permissions === '*') return true;

    const permList = (user.permissions || '').split(',').map(p => p.trim());

    for (const perm of permList) {
      if (perm === permission) return true;
      if (perm.endsWith(':*')) {
        const prefix = perm.slice(0, -1);
        if (permission.startsWith(prefix)) return true;
      }
    }

    return false;
  },

  // 兼容旧代码的空方法
  initialize: () => { },
  setHasHydrated: () => { }
}));

export default useAuthStore;

