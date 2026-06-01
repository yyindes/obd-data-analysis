import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Phone, Mail, MapPin, Menu, X, ChevronRight, ChevronDown } from 'lucide-react';
import { AIProvider } from '../../contexts/AIContext';
import FloatingAIButton from '../ai/FloatingAIButton';
import { websiteAPI } from '../../services/api';
import axios from 'axios';
import ErrorBoundary from './ErrorBoundary';
import SEOHead from './SEOHead';

// 默认站点配置
const defaultSiteConfig = {
    name: "成都机动车环保技术有限公司",
    nameEn: "Chengdu Vehicle Environmental Protection Technology Co., Ltd.",
    shortNameEn: "CDEPT",
    system_name: "AI智能体",
    logo: "/logo.png",
    description: "依托国家级重点实验室，我们致力于移动源污染防治技术研究、检验检测服务及环境大数据分析，为建设美丽中国贡献科技力量。",
    contact: {
        address: "四川省成都市龙泉驿区xxx街道xx号",
        phone: "028-XXXXXXXX",
        email: "contact@cdept.com"
    },
    copyright: "© 2024 成都机动车环保技术有限公司 All Rights Reserved.",
    icp: "蜀ICP备XXXXXXXX号",
    police: "川公网安备 XXXXX号"
};

export default function WebsiteLayout({ children }) {
    const location = useLocation();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [activeMobileSub, setActiveMobileSub] = useState('');
    const [scrolled, setScrolled] = useState(false);
    const [siteConfig, setSiteConfig] = useState(defaultSiteConfig);

    useEffect(() => {
        const fetchSiteConfig = async () => {
            try {
                const res = await websiteAPI.getPage('site-config');
                if (res?.data?.content) {
                    const config = JSON.parse(res.data.content);
                    // 同时尝试获取全局系统名称
                    const publicRes = await axios.get('/api/settings/public-config?_t=' + Date.now()).catch(() => null);
                    const systemName = publicRes?.data?.system_name || 'AI智能体';

                    setSiteConfig(prev => ({
                        ...prev,
                        ...config,
                        system_name: systemName,
                        logo: publicRes?.data?.system_logo || prev.logo
                    }));
                } else {
                    // 如果没有 site-config，也尝试获取系统名称
                    const publicRes = await axios.get('/api/settings/public-config?_t=' + Date.now()).catch(() => null);
                    if (publicRes?.data) {
                        setSiteConfig(prev => ({
                            ...prev,
                            system_name: publicRes.data.system_name || prev.system_name,
                            logo: publicRes.data.system_logo || prev.logo
                        }));
                    }
                }
            } catch {
                // 使用默认配置
            }
        };
        fetchSiteConfig();
    }, []);

    // 路由切换时自动滚动到顶部
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [location.pathname]);

    const navItems = [
        { path: '/website', label: '首页' },
        {
            path: '/website/about',
            label: '关于我们',
            children: [
                { path: '/website/about?tab=intro', label: '公司简介' },
                { path: '/website/about?tab=structure', label: '组织架构' },
                { path: '/website/about?tab=partners', label: '合作伙伴' },
                { path: '/website/about?tab=honor', label: '公司荣誉' },
                { path: '/website/about?tab=contact', label: '联系我们' },
                { path: '/website/about?tab=video', label: '视频专区' }
            ]
        },
        {
            path: '/website/party',
            label: '党建引领',
            children: [
                { path: '/website/party?tab=integrity', label: '廉洁文化' },
                { path: '/website/party?tab=activities', label: '党建活动' },
                { path: '/website/party?tab=learning', label: '理论学习' }
            ]
        },
        {
            path: '/website/news',
            label: '新闻中心',
            children: [
                { path: '/website/news?category=company', label: '公司动态' },
                { path: '/website/news?category=industry', label: '行业资讯' },
                { path: '/website/news?category=notice', label: '通知公告' }
            ]
        },
        {
            path: '/website/testing',
            label: '检验检测',
            children: [
                { path: '/website/testing#scope', label: '检验检测' },
                { path: '/website/testing#equipment', label: '设备展示' },
                { path: '/website/testing#standard', label: '标准规范' }
            ]
        },
        {
            path: '/website/innovation',
            label: '科技创新',
            children: [
                { path: '/website/innovation#platform', label: '科研平台' },
                { path: '/website/innovation#achievement', label: '科研成果' },
                { path: '/website/innovation#team', label: '科研团队' }
            ]
        },
        {
            path: '/website/disclosure',
            label: '信息公示',
            children: [
                { path: '/website/disclosure#procurement', label: '项目招采' },
                { path: '/website/disclosure#recruitment', label: '员工招聘' },
                { path: '/website/disclosure#lease', label: '资产招租' },
                { path: '/website/disclosure#other', label: '其他公示' },
                { path: '/website/disclosure#capability', label: '能力清单' },
                { path: '/website/disclosure#demand', label: '需求清单' }
            ]
        },
        { path: '/website/cooperation', label: '招商合作' },
    ];

    const isActive = (path) => {
        if (path === '/website') return location.pathname === '/website';
        return location.pathname.startsWith(path);
    };

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 20);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const isHome = location.pathname === '/website';

    return (
        <AIProvider>
            <div className="min-h-screen bg-slate-50 font-sans">
                {/* 顶部导航 - Glassmorphic Design */}
                <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 print:hidden ${!isHome
                    ? 'bg-white shadow-md shadow-slate-200/50 h-16 border-b border-slate-100' // 非首页：始终白底
                    : scrolled
                        ? 'bg-white/90 backdrop-blur-md shadow-lg shadow-slate-200/50 h-16 border-b border-slate-100' // 首页滚动：白底
                        : 'bg-transparent h-24' // 首页顶部：透明
                    }`}>

                    <div className="max-w-[1440px] mx-auto px-4 md:px-8 h-full">
                        <div className="flex items-center justify-between h-full">
                            {/* 左侧 Logo 区域 */}
                            <Link to="/website" className="flex items-center gap-3 group flex-shrink-0">
                                <div className="relative">
                                    <div className="absolute -inset-2 bg-emerald-500/20 rounded-full blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                                    <img
                                        src={siteConfig.logo}
                                        alt="Logo"
                                        className={`relative transition-all duration-300 ${(!isHome || scrolled) ? 'h-8' : 'h-10'}`}
                                    />
                                </div>
                                <div className="flex flex-col justify-center">
                                    <h1 className={`font-black transition-all duration-300 whitespace-nowrap tracking-[0.2em] leading-none ${(!isHome || scrolled) ? 'text-lg text-slate-800' : 'text-xl text-white'}`}>
                                        {siteConfig.name}
                                    </h1>
                                    <div className={`flex justify-between w-full uppercase tracking-tighter font-medium transition-all duration-300 whitespace-nowrap leading-none mt-1 ${(!isHome || scrolled) ? 'text-[8px] text-slate-500' : 'text-[9px] text-slate-300'}`}>
                                        {siteConfig.nameEn.split(' ').map((word, index) => (
                                            <span key={index}>{word}</span>
                                        ))}
                                    </div>
                                </div>
                            </Link>

                            {/* 桌面导航 - 支持下拉菜单 */}
                            <nav className="hidden xl:flex items-center h-full ml-4">
                                {navItems.map(item => (
                                    <div key={item.path} className="relative group h-full flex items-center px-1">
                                        <Link
                                            to={item.path}
                                            className={`relative px-3 py-2 font-bold text-sm transition-all flex items-center gap-1 rounded-full whitespace-nowrap ${isActive(item.path)
                                                ? ((!isHome || scrolled) ? 'text-blue-600' : 'text-white')
                                                : ((!isHome || scrolled) ? 'text-slate-600 hover:text-blue-600 top-nav-item' : 'text-slate-300 hover:text-white top-nav-item')
                                                }`}
                                        >
                                            {item.label}
                                            {/* 下拉箭头 */}
                                            {item.children && (
                                                <ChevronDown className={`w-3 h-3 transition-transform duration-300 group-hover:rotate-180 ${(!isHome || scrolled) ? 'opacity-50' : 'opacity-50'}`} />
                                            )}

                                            {/* 激活与悬浮指示条 */}
                                            <span className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-emerald-500 transition-all duration-300 group-hover:w-1/2 ${isActive(item.path) ? 'w-full' : ''}`} />
                                        </Link>

                                        {/* 下拉菜单 */}
                                        {item.children && (
                                            <div className="absolute top-full left-1/2 -translate-x-1/2 w-48 bg-white shadow-xl shadow-slate-200/60 rounded-xl border border-slate-100 overflow-hidden opacity-0 translate-y-4 invisible group-hover:opacity-100 group-hover:translate-y-2 group-hover:visible transition-all duration-300 transform origin-top pt-1">
                                                {/* 顶部装饰条 */}
                                                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-emerald-400" />
                                                <div className="p-1.5">
                                                    {item.children.map((subItem, idx) => (
                                                        <Link
                                                            key={idx}
                                                            to={subItem.path}
                                                            className="block px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all relative group/sub"
                                                        >
                                                            {subItem.label}
                                                            <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-0 -translate-x-2 group-hover/sub:opacity-100 group-hover/sub:translate-x-0 transition-all text-blue-500" />
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </nav>

                            {/* 移动端菜单按钮 */}
                            <button
                                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                className={`xl:hidden p-2 rounded-lg transition-colors ${(!isHome || scrolled) ? 'text-slate-800 hover:bg-slate-100' : 'text-white hover:bg-white/10'}`}
                            >
                                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                            </button>
                        </div>
                    </div>

                    {/* 移动端菜单 */}
                    <div className={`xl:hidden fixed inset-0 z-40 bg-slate-900/95 backdrop-blur-xl transition-transform duration-500 ease-in-out ${mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
                        }`} style={{ top: '64px' }}>
                        <nav className="h-full overflow-y-auto p-6 pb-20">
                            {navItems.map(item => (
                                <div key={item.path} className="mb-2">
                                    {item.children ? (
                                        <div className="rounded-xl overflow-hidden bg-white/5 mb-2">
                                            <button
                                                onClick={() => setActiveMobileSub(activeMobileSub === item.path ? '' : item.path)}
                                                className={`w-full flex items-center justify-between px-5 py-4 transition-colors ${isActive(item.path)
                                                    ? 'text-emerald-400'
                                                    : 'text-slate-200'
                                                    }`}
                                            >
                                                <span className="font-bold text-lg">{item.label}</span>
                                                <ChevronDown
                                                    size={20}
                                                    className={`transition-transform duration-300 ${activeMobileSub === item.path ? 'rotate-180' : ''}`}
                                                />
                                            </button>

                                            <div className={`bg-black/20 overflow-hidden transition-all duration-300 ${activeMobileSub === item.path ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
                                                }`}>
                                                <div className="py-2 px-4 space-y-1">
                                                    {item.children.map((sub, idx) => (
                                                        <Link
                                                            key={idx}
                                                            to={sub.path}
                                                            onClick={() => setMobileMenuOpen(false)}
                                                            className="block px-4 py-3 text-base text-slate-400 hover:text-emerald-400 hover:bg-white/5 rounded-lg ml-4 border-l border-white/10 pl-4"
                                                        >
                                                            {sub.label}
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <Link
                                            to={item.path}
                                            onClick={() => setMobileMenuOpen(false)}
                                            className={`flex items-center justify-between px-5 py-4 rounded-xl transition-colors mb-2 bg-white/5 ${isActive(item.path)
                                                ? 'text-emerald-400 border border-emerald-500/30'
                                                : 'text-slate-200 hover:bg-white/10'
                                                }`}
                                        >
                                            <span className="font-bold text-lg">{item.label}</span>
                                            <ChevronRight size={20} className="opacity-50" />
                                        </Link>
                                    )}
                                </div>
                            ))}
                        </nav>
                    </div>
                </header>

                {/* 内容区域 - 只有非首页 need padding 来抵消固定头部 */}
                <div className={!isHome ? 'pt-16' : ''}>
                    <SEOHead siteConfig={siteConfig} />
                    <ErrorBoundary>
                        {children}
                    </ErrorBoundary>
                </div>

                {/* 科技感底部 */}
                <footer className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white relative overflow-hidden border-t border-white/10 print:hidden">
                    {/* 科技感装饰 */}
                    <div className="absolute inset-0 overflow-hidden pointer-events-none">
                        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-emerald-500 to-transparent opacity-50" />
                        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-600/5 rounded-full blur-[120px]" />
                        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-emerald-600/5 rounded-full blur-[120px]" />
                        {/* 网格背景 */}
                        <div className="absolute inset-0" style={{
                            backgroundImage: `linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)`,
                            backgroundSize: '30px 30px',
                            maskImage: 'linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)'
                        }} />
                    </div>

                    <div className="relative z-10 max-w-[1440px] mx-auto px-4 md:px-8 py-16">
                        <div className="grid lg:grid-cols-5 gap-12 mb-16">
                            {/* 品牌列 */}
                            <div className="lg:col-span-2">
                                <div className="flex items-center gap-3 mb-6">
                                    {/* Logo: 统一使用配置的图片Logo，替代原有的Globe图标 */}
                                    <img
                                        src={siteConfig.logo}
                                        alt="Logo"
                                        className="w-10 h-10 object-contain brightness-0 invert opacity-90" // 保持白色风格以适应深色背景
                                    />
                                    <div>
                                        <h2 className="text-xl font-black text-white leading-none mb-1">{siteConfig.shortNameEn}</h2>
                                        <p className="text-[10px] text-emerald-400 font-bold tracking-widest uppercase">{siteConfig.name}</p>
                                    </div>
                                </div>
                                <p className="text-slate-400 text-sm leading-relaxed mb-8 max-w-sm">
                                    {siteConfig.description}
                                </p>
                                <div className="flex gap-4">
                                    <a href="#" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:bg-emerald-600 hover:text-white hover:border-emerald-500 transition-all">
                                        <span className="sr-only">WeChat</span>
                                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.08 20.25c-.24.08-.49.12-.73.12-1.99 0-3.6-1.61-3.6-3.6 0-.66.18-1.27.49-1.81-.31-.53-.49-1.14-.49-1.8 0-1.99 1.61-3.6 3.6-3.6.66 0 1.28.18 1.81.49.53-.31 1.14-.49 1.81-.49 1.99 0 3.6 1.61 3.6 3.6 0 .66-.18 1.28-.49 1.81.31.53.49 1.14.49 1.81 0 1.99-1.61 3.6-3.6 3.6-.66 0-1.27-.18-1.81-.49-.53.31-1.14.49-1.79.49zm-3.13-6.95c-.17.3-.27.64-.27 1 0 1.1.9 2 2 2 .36 0 .7-.1 1-.27.3.17.64.27 1 .27 1.1 0 2-.9 2-2 0-.36-.1-.7-.27-1-.18-.3-.28-.64-.28-1 0-1.1-.9-2-2-2-.36 0-.7.1-1 .27-.3-.17-.64-.27-1-.27-1.1 0-2 .9-2 2 0 .36.1.7.27 1z" /></svg>
                                    </a>
                                    <a href="#" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:bg-blue-600 hover:text-white hover:border-blue-500 transition-all">
                                        <span className="sr-only">Email</span>
                                        <Mail size={18} />
                                    </a>
                                </div>
                            </div>

                            {/* 链接列 */}
                            <div className="lg:col-span-1">
                                <h4 className="text-white font-bold mb-6 flex items-center gap-2">
                                    <span className="w-1 h-4 bg-emerald-500 rounded-full"></span>
                                    快速导航
                                </h4>
                                <ul className="space-y-3 text-sm text-slate-400">
                                    <li><Link to="/website/about" className="hover:text-emerald-400 transition-colors">关于我们</Link></li>
                                    <li><Link to="/website/news" className="hover:text-emerald-400 transition-colors">新闻中心</Link></li>
                                    <li><Link to="/website/party" className="hover:text-emerald-400 transition-colors">党建引领</Link></li>
                                    <li><Link to="/website/disclosure" className="hover:text-emerald-400 transition-colors">信息公开</Link></li>
                                </ul>
                            </div>

                            <div className="lg:col-span-1">
                                <h4 className="text-white font-bold mb-6 flex items-center gap-2">
                                    <span className="w-1 h-4 bg-blue-500 rounded-full"></span>
                                    业务领域
                                </h4>
                                <ul className="space-y-3 text-sm text-slate-400">
                                    <li><Link to="/website/testing" className="hover:text-blue-400 transition-colors">检验检测</Link></li>
                                    <li><Link to="/website/innovation" className="hover:text-blue-400 transition-colors">科技创新</Link></li>
                                    <li><Link to="/website/cooperation" className="hover:text-blue-400 transition-colors">招商合作</Link></li>
                                </ul>
                            </div>

                            <div className="lg:col-span-1">
                                <h4 className="text-white font-bold mb-6 flex items-center gap-2">
                                    <span className="w-1 h-4 bg-purple-500 rounded-full"></span>
                                    联系我们
                                </h4>
                                <ul className="space-y-4 text-sm text-slate-400">
                                    <li className="flex items-start gap-3">
                                        <MapPin className="shrink-0 text-emerald-500 mt-1" size={16} />
                                        <span>{siteConfig.contact.address}</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <Phone className="shrink-0 text-blue-500" size={16} />
                                        <span>{siteConfig.contact.phone}</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <Mail className="shrink-0 text-purple-500" size={16} />
                                        <span>{siteConfig.contact.email}</span>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        <div className="pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                            <div className="flex flex-col md:flex-row items-center gap-4">
                                <p>{siteConfig.copyright}</p>
                                <span className="hidden md:inline text-slate-700">|</span>
                                <span>{siteConfig.icp}</span>
                                <span className="hidden md:inline text-slate-700">|</span>
                                <span>{siteConfig.police}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                System Operational
                            </div>
                        </div>
                    </div>
                </footer>
                <FloatingAIButton isPublic={true} />
            </div>
        </AIProvider>
    );
}
