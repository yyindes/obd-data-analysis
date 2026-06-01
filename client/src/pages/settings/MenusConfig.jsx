import { useState, useEffect } from 'react';
import {
    LayoutDashboard, GripVertical, Eye, EyeOff, Save, RotateCcw, ChevronRight, Lock,
    Home, FileText, CheckSquare, UserCircle, Wallet, Building2, Globe, Microscope, Flag, TrendingUp, Bot, Settings
} from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

// API Configuration
const http = axios.create({
    baseURL: '/api',
    headers: { 'Content-Type': 'application/json' }
});

http.interceptors.request.use(config => {
    const token = localStorage.getItem('oa_token_prod');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

const api = {
    getConfig: () => http.get('/settings/config').then(r => r.data),
    updateConfig: (data) => http.put('/settings/config', data).then(r => r.data)
};

// 分组主题配色
const groupThemes = {
    dashboard: { gradient: 'from-blue-600 via-cyan-500 to-teal-500' },
    documents: { gradient: 'from-emerald-500 to-teal-500' },
    collaboration: { gradient: 'from-purple-600 via-pink-500 to-rose-500' },
    hr: { gradient: 'from-violet-500 to-purple-500' },
    finance: { gradient: 'from-green-500 to-emerald-500' },
    admin: { gradient: 'from-sky-500 to-blue-500' },
    website: { gradient: 'from-orange-500 to-amber-500' },
    business: { gradient: 'from-indigo-500 to-violet-500' },
    party: { gradient: 'from-red-500 to-rose-500' },
    data: { gradient: 'from-purple-500 to-pink-500' },
    'ai-center': { gradient: 'from-violet-500 to-fuchsia-500' },
    system: { gradient: 'from-slate-500 to-gray-600' },
};

export default function MenusConfig() {
    const [menuGroups, setMenuGroups] = useState([
        { id: 'dashboard', label: '工作台', icon: Home, visible: true, locked: true, description: '个人工作中心' },
        { id: 'documents', label: '知识库', icon: FileText, visible: true, locked: true, description: '企业文档中心' },
        { id: 'collaboration', label: '任务协作', icon: CheckSquare, visible: true, locked: false, description: '团队协作与项目' },
        { id: 'hr', label: '人事管理', icon: UserCircle, visible: true, locked: false, description: '员工考勤与招聘' },
        { id: 'finance', label: '财务管理', icon: Wallet, visible: true, locked: false, description: '报销预算与资产' },
        { id: 'admin', label: '行政管理', icon: Building2, visible: true, locked: false, description: '行政事务管理' },
        { id: 'website', label: '官网管理', icon: Globe, visible: true, locked: false, description: '门户网站管理' },
        { id: 'business', label: '业务专项', icon: Microscope, visible: true, locked: false, description: '设备与实验室' },
        { id: 'party', label: '党群建设', icon: Flag, visible: true, locked: false, description: '党员与组织生活' },
        { id: 'data', label: '数据智能', icon: TrendingUp, visible: true, locked: false, description: '数据报表分析' },
        { id: 'ai-center', label: 'AI智能中心', icon: Bot, visible: true, locked: false, description: 'AI助手与应用' },
        { id: 'system', label: '系统管理', icon: Settings, visible: true, locked: true, description: '配置与权限' },
    ]);
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);

    // Initial Load
    useEffect(() => {
        loadConfig();
    }, []);

    const loadConfig = async () => {
        try {
            setLoading(true);
            const configs = await api.getConfig();
            const hiddenMenusConfig = Object.values(configs).flat().find(c => c.key === 'hidden_menus');

            if (hiddenMenusConfig) {
                const hiddenIds = JSON.parse(hiddenMenusConfig.value || '[]');
                setMenuGroups(prev => prev.map(g => ({
                    ...g,
                    visible: !hiddenIds.includes(g.id)
                })));
            }
        } catch (error) {
            console.error('Load config error', error);
        } finally {
            setLoading(false);
        }
    };

    const toggleVisibility = (id) => {
        setMenuGroups(prev => prev.map(g =>
            g.id === id && !g.locked ? { ...g, visible: !g.visible } : g
        ));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const hiddenIds = menuGroups.filter(g => !g.visible).map(g => g.id);
            await api.updateConfig({ hidden_menus: JSON.stringify(hiddenIds) });
            toast.success('菜单配置已保存');
        } catch (error) {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const handleReset = () => {
        setMenuGroups(prev => prev.map(g => ({ ...g, visible: true })));
        toast.success('已重置为默认配置');
    };

    return (
        <div className="space-y-6">
            {/* 头部 */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">菜单配置</h1>
                    <p className="text-gray-500 text-sm mt-1">定制侧边栏菜单显示状态</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={handleReset} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200">
                        <RotateCcw size={18} />
                        重置
                    </button>
                    <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50">
                        <Save size={18} />
                        {saving ? '保存中...' : '保存配置'}
                    </button>
                </div>
            </div>

            {/* 卡片列表 */}
            {loading ? (
                <div className="text-center py-12 text-gray-400">加载中...</div>
            ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {menuGroups.map((group) => {
                        const theme = groupThemes[group.id] || groupThemes.system;
                        return (
                            <div
                                key={group.id}
                                className={`
                                    relative flex flex-col p-4 rounded-xl shadow-sm transition-all duration-300 group overflow-hidden
                                    ${!group.visible
                                        ? 'bg-gray-50 border border-gray-200 opacity-60 grayscale'
                                        : `bg-gradient-to-br ${theme.gradient} text-white shadow-lg scale-100 hover:scale-[1.02]`
                                    }
                                `}
                            >
                                {/* Decorative circle */}
                                {group.visible && (
                                    <div className="absolute -right-8 -top-8 w-24 h-24 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                                )}

                                <div className="flex items-start justify-between mb-3 relative z-10">
                                    <div className={`
                                        p-2.5 rounded-lg backdrop-blur-md shadow-sm
                                        ${!group.visible ? 'bg-gray-200 text-gray-400' : 'bg-white/20 text-white'}
                                    `}>
                                        <group.icon size={20} />
                                    </div>
                                    <button
                                        onClick={() => toggleVisibility(group.id)}
                                        disabled={group.locked}
                                        className={`
                                            p-1.5 rounded-lg transition-colors backdrop-blur-sm
                                            ${group.locked
                                                ? 'text-white/40 cursor-not-allowed'
                                                : group.visible
                                                    ? 'text-white/70 hover:bg-white/20 hover:text-white'
                                                    : 'text-gray-400 hover:text-indigo-600 hover:bg-gray-200'
                                            }
                                        `}
                                        title={group.visible ? "点击隐藏" : "点击显示"}
                                    >
                                        {group.locked ? <Lock size={16} /> : (group.visible ? <Eye size={18} /> : <EyeOff size={18} />)}
                                    </button>
                                </div>

                                <div className="relative z-10">
                                    <h3 className={`font-bold text-lg mb-1 leading-tight ${!group.visible ? 'text-gray-500' : 'text-white'}`}>
                                        {group.label}
                                    </h3>
                                    <p className={`text-xs line-clamp-2 min-h-[32px] ${!group.visible ? 'text-gray-400' : 'text-white/80'}`}>
                                        {group.description}
                                    </p>
                                </div>

                                {/* Status Indicator */}
                                <div className={`mt-3 pt-3 border-t flex items-center justify-between text-xs font-medium ${!group.visible ? 'border-gray-200 text-gray-400' : 'border-white/20 text-white/90'}`}>
                                    <span className="font-mono opacity-70">/{group.id}</span>
                                    <span className="flex items-center gap-1.5">
                                        <span className={`w-1.5 h-1.5 rounded-full ${!group.visible ? 'bg-gray-400' : 'bg-white'}`} />
                                        {group.visible ? '启用' : '隐藏'}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* 统计 */}
            <div className="flex items-center justify-between text-sm text-gray-500">
                <span>共 {menuGroups.length} 个菜单分组</span>
                <span>显示 {menuGroups.filter(g => g.visible).length} / 隐藏 {menuGroups.filter(g => !g.visible).length}</span>
            </div>
        </div>
    );
}
