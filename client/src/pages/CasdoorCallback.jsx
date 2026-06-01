import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../contexts/AuthContext';
import axios from 'axios';
import toast from 'react-hot-toast';
import { STORAGE_KEYS } from '../services/api';
import { apiPath } from '../config/runtime';

export default function CasdoorCallback() {
    const navigate = useNavigate();
    const location = useLocation();
    const { setUser, setToken, setHasHydrated } = useAuthStore();
    const [status, setStatus] = useState('authenticating');

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const code = params.get('code');
        const state = params.get('state');

        if (!code) {
            toast.error('登录失败：未获取到授权码');
            navigate('/login');
            return;
        }

        // 调用后端换取 Token
        const handleCallback = async () => {
            try {
                const response = await axios.get(apiPath(`/auth/casdoor/callback?code=${code}&state=${state}`));
                const { token, user } = response.data;

                // ⭐ CRITICAL: Clear old storage keys
                localStorage.removeItem(STORAGE_KEYS.AUTH);
                localStorage.removeItem('auth-storage'); // Legacy

                // 保存状态
                localStorage.setItem(STORAGE_KEYS.TOKEN, token);
                localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
                setToken(token);
                setUser(user);

                // ⭐ 设置 hydration 完成状态
                setHasHydrated(true);

                toast.success('登录成功');
                navigate('/');
            } catch (error) {
                console.error('Casdoor callback failed:', error);
                const errorMsg = error.response?.data?.error || '认证过程出错';
                toast.error(`登录失败: ${errorMsg}`);
                navigate('/login');
            }
        };

        handleCallback();
    }, [location, navigate, setToken, setUser, setHasHydrated]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-900">
            <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-cyan-500 border-t-transparent mx-auto mb-4"></div>
                <p className="text-blue-200">正在与认证中心同步，请稍候...</p>
            </div>
        </div>
    );
}
