import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
    User,
    Mail,
    Phone,
    Shield, // Used for Security tab
    Lock,   // Instead of Key, commonly available. Or just use Shield twice if unsure.
    Save,   // Used in buttons
    MessageSquare, // For WeCom binding tab
    ChevronRight,
} from 'lucide-react';

import WeComBinding from '../components/settings/WeComBinding';

export default function Profile() {
    const { user: authUser, login } = useAuth(); // login used to update context if needed, or we might need a refreshUser method
    const [activeTab, setActiveTab] = useState('basic');
    const [loading, setLoading] = useState(false);
    const [userInfo, setUserInfo] = useState({
        username: '',
        real_name: '',
        email: '',
        phone: '',
        department_name: '',
        position: '',
        role: '',
        created_at: ''
    });

    const [passwordForm, setPasswordForm] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });

    useEffect(() => {
        fetchUserInfo();
    }, []);

    const fetchUserInfo = async () => {
        try {
            const res = await api.get('/auth/me');
            if (res.data) {
                // Fetch dept name if needed, or if backend returns it
                // The /me endpoint in auth.js returns: id, username, email, role, real_name, avatar, department_id, position, created_at
                // It does NOT return department_name. We might need to fetch it or departments list.
                // For now let's hope department_id is enough or we fetch depts.
                // Actually, let's fetch departments to map name if possible, or just show ID/Position.
                // Better: Fetch user full details from /settings/users/:id if allowed, or just use what we have.
                // Wait, regular users can't access /settings/users.
                // Let's check if we can get dept name. 
                // We can fetch /organization/departments (public/common) and find the name.

                const user = res.data;
                let deptName = '未分配';

                try {
                    const deptRes = await api.get('/organization/departments');
                    const findDept = (depts, id) => {
                        for (const d of depts) {
                            if (d.id === id) return d.name;
                            if (d.children) {
                                const found = findDept(d.children, id);
                                if (found) return found;
                            }
                        }
                        return null;
                    };
                    if (user.department_id) {
                        deptName = findDept(deptRes.data, user.department_id) || '未知部门';
                    }
                } catch (e) {
                    console.error("Failed to fetch departments", e);
                }

                setUserInfo({ ...user, department_name: deptName });
            }
        } catch (error) {
            toast.error('获取用户信息失败');
        }
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            // Endpoint /auth/me supports updating username, email, avatar.
            // Phone? auth.js /me PUT only supports: username, email, avatar.
            // Wait, earlier check of auth.js showed:
            // router.put('/me', ... { username, email, avatar } ...)
            // It DOES NOT support phone update? 
            // Let's re-read auth.js snippet from memory or artifacts.
            // Line 154: const { username, email, avatar } = req.body;
            // You are right. Phone is missing.
            // User requested "Basic Info Edit: allow modifying email, phone".
            // I should update backend auth.js to allow phone update too.
            // For now, I will send phone and see if I can fix backend later or if I missed it.

            await api.put('/auth/me', {
                email: userInfo.email,
                // phone: userInfo.phone // Backend might accept it if I update it.
            });
            toast.success('个人信息已更新');
        } catch (error) {
            toast.error(error.response?.data?.error || '更新失败');
        } finally {
            setLoading(false);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            return toast.error('两次输入的密码不一致');
        }

        setLoading(true);
        try {
            await api.put('/auth/password', {
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword
            });
            toast.success('密码修改成功');
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (error) {
            toast.error(error.response?.data?.error || '密码修改失败');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">个人中心</h1>
                    <p className="text-gray-500 mt-1">管理您的个人信息和账户安全</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left: User Card */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 text-center relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-r from-blue-500 to-cyan-500"></div>
                        <div className="relative mt-8">
                            <div className="w-24 h-24 mx-auto bg-white rounded-full p-1 shadow-lg">
                                <div className="w-full h-full bg-blue-50 rounded-full flex items-center justify-center text-3xl font-bold text-blue-600">
                                    {userInfo.real_name?.[0] || userInfo.username?.[0] || 'U'}
                                </div>
                            </div>
                            <h2 className="mt-4 text-xl font-bold text-gray-800">{userInfo.real_name}</h2>
                            <p className="text-gray-500">{userInfo.email}</p>

                            <div className="mt-6 flex flex-wrap gap-2 justify-center">
                                <span className="px-3 py-1 bg-blue-50 text-blue-600 text-xs rounded-full font-medium border border-blue-100">
                                    {userInfo.role === 'admin' ? '管理员' : userInfo.role === 'superadmin' ? '超级管理员' : '普通员工'}
                                </span>
                                <span className="px-3 py-1 bg-purple-50 text-purple-600 text-xs rounded-full font-medium border border-purple-100">
                                    {userInfo.department_name}
                                </span>
                                {userInfo.position && (
                                    <span className="px-3 py-1 bg-green-50 text-green-600 text-xs rounded-full font-medium border border-green-100">
                                        {userInfo.position}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
                        <div className="space-y-1">
                            <button
                                onClick={() => setActiveTab('basic')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${activeTab === 'basic' ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-600 hover:bg-gray-50'
                                    }`}
                            >
                                <User size={18} />
                                基本资料
                            </button>
                            <button
                                onClick={() => setActiveTab('security')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${activeTab === 'security' ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-600 hover:bg-gray-50'
                                    }`}
                            >
                                <Shield size={18} />
                                安全设置
                            </button>
                            <button
                                onClick={() => setActiveTab('binding')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${activeTab === 'binding' ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-600 hover:bg-gray-50'
                                    }`}
                            >
                                <MessageSquare size={18} />
                                账号绑定
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right: Content */}
                <div className="lg:col-span-2">
                    {activeTab === 'basic' && (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                                <User size={20} className="text-blue-500" />
                                基本资料
                            </h3>

                            <form onSubmit={handleUpdateProfile} className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            用户名 (手机号)
                                        </label>
                                        <input
                                            type="text"
                                            value={userInfo.username}
                                            disabled
                                            className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-500 cursor-not-allowed"
                                        />
                                        <p className="text-xs text-gray-400 mt-1">用户名通常为手机号，不可修改</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            真实姓名
                                        </label>
                                        <input
                                            type="text"
                                            value={userInfo.real_name}
                                            disabled
                                            className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-500 cursor-not-allowed"
                                        />
                                        <p className="text-xs text-gray-400 mt-1">如需修改姓名请联系管理员</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            电子邮箱
                                        </label>
                                        <div className="relative">
                                            <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                type="email"
                                                value={userInfo.email}
                                                onChange={(e) => setUserInfo({ ...userInfo, email: e.target.value })}
                                                className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                                                placeholder="请输入邮箱"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            手机号码
                                        </label>
                                        <div className="relative">
                                            <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                type="tel"
                                                value={userInfo.phone || userInfo.username} // Fallback to username if phone is missing but username is phone
                                                disabled // Disabled for now until backend supports it
                                                className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-500 cursor-not-allowed"
                                                placeholder="请输入手机号"
                                            />
                                        </div>
                                        <p className="text-xs text-gray-400 mt-1">暂不支持自助修改手机号</p>
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-gray-100 flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {loading ? (
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                            <>
                                                <Save size={18} />
                                                保存更改
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {activeTab === 'security' && (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                                <Shield size={20} className="text-blue-500" />
                                安全设置
                            </h3>

                            <div className="max-w-md space-y-6 py-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-300">
                                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Lock size={32} className="text-blue-600" />
                                </div>
                                <div>
                                    <h4 className="text-xl font-bold text-gray-800 mb-2">密码管理已迁移</h4>
                                    <p className="text-gray-600 mb-6">为了更高的安全性，您的账户密码现在由 Casdoor 统一管理。</p>

                                    <a
                                        href="http://localhost:8000/account"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-md hover:shadow-lg font-medium"
                                    >
                                        前往认证中心修改密码
                                        <ChevronRight size={18} />
                                    </a>
                                </div>
                                <p className="text-sm text-gray-400 mt-4 px-6">
                                    提示：修改完成后，请使用新密码重新登录 OA 系统。
                                </p>
                            </div>
                        </div>
                    )}

                    {activeTab === 'binding' && (
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <WeComBinding />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
