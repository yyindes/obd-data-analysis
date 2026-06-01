import { createContext, useContext, useEffect, useState } from 'react';
import useAuthStore from '../stores/useAuthStore';

const AuthContext = createContext(null);

// 保持向后兼容，内部使用Zustand
export function AuthProvider({ children }) {
  const store = useAuthStore();

  // ⭐ 不再需要手动调用 initialize()
  // Zustand persist 中间件的 onRehydrateStorage 回调会自动处理

  // 使用 loading 状态来决定是否显示加载中界面
  // loading 状态现在由 _onRehydrateComplete 正确管理

  // 将Zustand store的方法映射为原有Context API
  const value = {
    user: store.user,
    token: store.token,
    loading: store.loading,
    login: store.login,
    register: store.register,
    logout: store.logout,
    updateUser: store.updateUser,
    refreshUser: store.refreshUser,
    hasPermission: store.hasPermission,
    // ⭐ 新增: 暴露 hydration 状态
    _hasHydrated: store._hasHydrated
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// 导出 Zustand store 以便新代码直接使用
export { useAuthStore };

