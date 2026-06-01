import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Newspaper, ChevronRight, Calendar, Eye, TrendingUp, Globe, Bell, ArrowRight, Search } from 'lucide-react';
import { websiteAPI } from '../../services/api';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import { NewsListSkeleton } from '../../components/website/WebsiteSkeleton';

export default function WebsiteNews() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState(searchParams.get('category') || 'all');
    const [news, setNews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [hotNews, setHotNews] = useState([]);

    const tabs = [
        { id: 'all', label: '全部新闻', icon: Newspaper },
        { id: 'company', label: '公司动态', icon: TrendingUp },
        { id: 'industry', label: '行业资讯', icon: Globe },
        { id: 'notifications', label: '通知公告', icon: Bell },
    ];

    useEffect(() => {
        fetchNews();
    }, [activeTab, page, searchTerm]);

    // 获取热门新闻
    useEffect(() => {
        const fetchHotNews = async () => {
            try {
                const res = await websiteAPI.getHotNews(5);
                if (res && res.data && Array.isArray(res.data)) {
                    setHotNews(res.data);
                }
            } catch (err) {
                console.error('Failed to fetch hot news:', err);
            }
        };
        fetchHotNews();
    }, []);

    const fetchNews = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getNews({
                category: activeTab,
                page,
                limit: 9,
                search: searchTerm
            });
            // Add null checks
            if (res && res.data && res.data.data && Array.isArray(res.data.data)) {
                setNews(res.data.data.map(n => ({
                    id: n.id,
                    title: n.title,
                    category: n.category,
                    summary: n.summary,
                    image: n.image_url || 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=600',
                    date: n.publish_date ? new Date(n.publish_date).toLocaleDateString() : '',
                    views: n.views || 0
                })));
                setTotalPages(res.data.totalPages || 1);
            } else {
                setNews([]);
                setTotalPages(1);
            }
        } catch (error) {
            console.error('Failed to fetch news:', error);
            setNews([]);
        } finally {
            setLoading(false);
        }
    };


    const handleSearch = (e) => {
        setSearchTerm(e.target.value);
        setPage(1);
    };

    const handleTabChange = (tabId) => {
        setActiveTab(tabId);
        if (tabId === 'all') {
            searchParams.delete('category');
        } else {
            searchParams.set('category', tabId);
        }
        setSearchParams(searchParams);
    };

    return (
        <WebsiteLayout>
            {/* 页面头部 */}
            {/* 页面头部 */}
            <HeroSection
                title="新闻中心"
                subtitle="聚焦行业前沿，发布公司最新动态，传递绿色发展之声。"
                backgroundImage="https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1600"
                breadcrumbs={[{ label: '新闻资讯' }]}
            />

            {/* 内容区域 */}
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-20 min-h-screen">
                <div className="flex flex-col lg:flex-row gap-12">
                    {/* 左侧导航/筛选 (桌面端) */}
                    <div className="lg:w-64 shrink-0 space-y-8">
                        {/* 搜索框 */}
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="搜索新闻..."
                                value={searchTerm}
                                onChange={handleSearch}
                                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                            />
                            <Search className="absolute left-3 top-3.5 text-slate-400" size={18} />
                        </div>

                        {/* 分类导航 */}
                        {/* 分类导航 - Modern Portal Style */}
                        <div className="bg-white rounded-2xl shadow-lg shadow-slate-200/50 border border-slate-100 overflow-hidden mb-8">
                            <div className="p-4 bg-slate-50/50 border-b border-slate-100">
                                <h3 className="font-bold text-slate-800 text-lg">新闻栏目</h3>
                            </div>
                            <div className="p-2">
                                {tabs.map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => handleTabChange(tab.id)}
                                        className={`w-full flex items-center gap-3 px-4 py-4 rounded-xl font-medium transition-all text-left mb-1 last:mb-0 relative overflow-hidden group ${activeTab === tab.id
                                            ? 'bg-blue-50 text-blue-700'
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-blue-600'
                                            }`}
                                    >
                                        {activeTab === tab.id && (
                                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-600" />
                                        )}
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${activeTab === tab.id ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-500'}`}>
                                            <tab.icon size={16} />
                                        </div>
                                        <span className="text-base">{tab.label}</span>
                                        {activeTab === tab.id && <ChevronRight size={16} className="ml-auto" />}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 热门新闻 Widget */}
                        <div className="bg-white rounded-2xl shadow-lg shadow-slate-200/50 border border-slate-100 overflow-hidden hidden lg:block">
                            <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex justify-between items-center">
                                <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                                    <TrendingUp size={18} className="text-rose-500" />
                                    热门排行
                                </h3>
                            </div>
                            <div className="divide-y divide-slate-50">
                                {hotNews.length > 0 ? hotNews.map((item, idx) => (
                                    <Link key={item.id} to={`/website/news/${item.id}`} className="block p-4 hover:bg-blue-50/30 transition-colors group">
                                        <div className="flex gap-3">
                                            <span className={`w-5 h-5 flex items-center justify-center rounded text-xs font-bold shrink-0 mt-0.5 ${idx < 3 ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-500'}`}>
                                                {idx + 1}
                                            </span>
                                            <div>
                                                <h4 className="text-sm font-medium text-slate-700 group-hover:text-blue-600 line-clamp-2 transition-colors mb-1">
                                                    {item.title}
                                                </h4>
                                                <div className="flex items-center gap-1 text-xs text-slate-400">
                                                    <Eye size={10} /> {item.views || 0}
                                                </div>
                                            </div>
                                        </div>
                                    </Link>
                                )) : (
                                    <div className="p-4 text-center text-slate-400 text-sm">暂无热门新闻</div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* 右侧列表 */}
                    <div className="flex-1">
                        {/* 移动端横向滚动Tab */}
                        <div className="lg:hidden overflow-x-auto -mx-4 px-4 pb-4 mb-6 scrollbar-hide">
                            <div className="flex gap-3 min-w-max">
                                {tabs.map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => handleTabChange(tab.id)}
                                        className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-medium transition-all whitespace-nowrap text-sm border ${activeTab === tab.id
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-200'
                                            : 'bg-white text-slate-600 border-slate-200'
                                            }`}
                                    >
                                        <tab.icon size={16} />
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 头部标题 (桌面端可以不显示，因为左侧已选，但为了清晰保留一个当前分类标题) */}
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-2xl font-bold text-slate-900 border-l-4 border-blue-600 pl-4">
                                {tabs.find(t => t.id === activeTab)?.label}
                            </h2>
                            <span className="text-slate-500 text-sm">共找到 {news.length} 条资讯</span>
                        </div>

                        {loading ? (
                            <NewsListSkeleton count={6} />
                        ) : (
                            <div className="flex flex-col space-y-6 animate-fade-in-up">
                                {news.map(item => (
                                    <Link
                                        key={item.id}
                                        to={`/website/news/${item.id}`}
                                        className="group bg-white rounded-2xl overflow-hidden shadow-sm shadow-slate-200/50 hover:shadow-xl hover:shadow-blue-200/50 transition-all border border-slate-100 flex flex-col md:flex-row h-auto md:h-48"
                                    >
                                        <div className="w-full md:w-72 h-48 md:h-full shrink-0 relative overflow-hidden">
                                            <img
                                                src={item.image}
                                                alt={item.title}
                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                                            />
                                            <div className="absolute top-3 left-3">
                                                <span className={`inline-block text-xs font-bold px-2.5 py-1 rounded-md backdrop-blur-md text-white shadow-sm ${item.category === 'industry'
                                                    ? 'bg-emerald-500/90'
                                                    : item.category === 'notice'
                                                        ? 'bg-amber-500/90'
                                                        : 'bg-blue-600/90'
                                                    }`}>
                                                    {item.category === 'industry' ? '行业资讯' : item.category === 'notice' ? '通知公告' : '公司动态'}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="p-6 flex-1 flex flex-col justify-between">
                                            <div>
                                                <h3 className="text-lg md:text-xl font-bold text-slate-900 mb-2 group-hover:text-blue-600 transition-colors line-clamp-1 leading-tight">
                                                    {item.title}
                                                </h3>
                                                <p className="text-slate-500 text-sm leading-relaxed line-clamp-2 md:line-clamp-2 mb-4">
                                                    {item.summary}
                                                </p>
                                            </div>

                                            <div className="flex items-center justify-between mt-auto">
                                                <div className="flex items-center gap-4 text-xs text-slate-400">
                                                    <span className="flex items-center gap-1">
                                                        <Calendar size={14} className="text-slate-400" />
                                                        {item.date}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <Eye size={14} className="text-slate-400" />
                                                        {item.views}
                                                    </span>
                                                </div>
                                                <span className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 group-hover:bg-blue-600 group-hover:text-white transition-all">
                                                    <ArrowRight size={16} />
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}

                        {news.length === 0 && !loading && (
                            <div className="text-center py-20 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
                                <Newspaper size={48} className="mx-auto text-slate-300 mb-4" />
                                <p className="text-slate-500">暂无相关新闻</p>
                            </div>
                        )}

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="mt-16 flex justify-center gap-3">
                                <button
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    disabled={page === 1}
                                    className="w-10 h-10 flex items-center justify-center bg-white border border-slate-200 text-slate-400 rounded-xl hover:bg-slate-50 hover:text-slate-600 disabled:opacity-50"
                                >
                                    <ChevronRight size={18} className="rotate-180" />
                                </button>
                                {Array.from({ length: totalPages }).map((_, i) => (
                                    <button
                                        key={i + 1}
                                        onClick={() => setPage(i + 1)}
                                        className={`w-10 h-10 flex items-center justify-center rounded-xl font-bold transition-all ${page === i + 1
                                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-200'
                                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                                            }`}
                                    >
                                        {i + 1}
                                    </button>
                                ))}
                                <button
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                    disabled={page === totalPages}
                                    className="w-10 h-10 flex items-center justify-center bg-white border border-slate-200 text-slate-400 rounded-xl hover:bg-slate-50 hover:text-slate-600 disabled:opacity-50"
                                >
                                    <ChevronRight size={18} />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </WebsiteLayout>
    );
}
