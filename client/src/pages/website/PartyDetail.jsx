import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronRight, Calendar, Eye, ArrowLeft, Share2, Printer, User, Flag, BookOpen, Shield, Star } from 'lucide-react';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import ShareModal from '../../components/website/ShareModal';
import { websiteAPI } from '../../services/api';

export default function WebsitePartyDetail() {
    const { category, id } = useParams();
    const [news, setNews] = useState(null);
    const [loading, setLoading] = useState(true);
    const [relatedNews, setRelatedNews] = useState([]);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);

    // 分类映射
    const categoryMap = {
        'integrity': { label: '廉洁文化', icon: Shield },
        'activities': { label: '党建活动', icon: Flag },
        'learning': { label: '理论学习', icon: BookOpen },
        'party': { label: '党建新闻', icon: Flag }
    };

    const currentCategory = categoryMap[category] || categoryMap['party'];
    const CategoryIcon = currentCategory.icon;

    useEffect(() => {
        window.scrollTo(0, 0);
        const fetchDetail = async () => {
            try {
                setLoading(true);
                const res = await websiteAPI.getNewsDetail(id);
                setNews(res.data);
                if (res.data.related) setRelatedNews(res.data.related);
            } catch (error) {
                console.error('Failed to fetch party news detail:', error);
            } finally {
                setLoading(false);
            }
        };
        if (id) fetchDetail();
    }, [id]);

    if (loading) return (
        <WebsiteLayout>
            <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-red-600 border-t-transparent"></div>
            </div>
        </WebsiteLayout>
    );

    if (!news) return (
        <WebsiteLayout>
            <div className="min-h-screen flex flex-col items-center justify-center">
                <h2 className="text-2xl font-bold text-slate-800 mb-4">未找到相关文章</h2>
                <Link to="/website/party" className="text-red-600 hover:text-red-800 flex items-center gap-2">
                    <ArrowLeft size={16} /> 返回党建引领
                </Link>
            </div>
        </WebsiteLayout>
    );

    return (
        <WebsiteLayout>
            <div className="print:hidden">
                <HeroSection
                    title="党建引领"
                    subtitle="Party Building"
                    compact={true}
                    breadcrumbs={[
                        { label: '党建引领', link: '/website/party' },
                        { label: currentCategory.label, link: `/website/party?tab=${category}` },
                        { label: '正文' }
                    ]}
                />
            </div>

            {/* 内容区域 */}
            <div className="bg-slate-50 min-h-screen print:bg-white print:min-h-0 print:pt-0">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-16 print:p-0 print:max-w-none">
                    <div className="flex flex-col lg:flex-row gap-12 print:block">

                        {/* 左侧主内容 */}
                        <div className="flex-1">
                            <article className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden print:shadow-none print:border-none print:rounded-none">
                                {/* 顶部红色装饰条 */}
                                <div className="h-1.5 bg-gradient-to-r from-red-600 via-red-500 to-yellow-500"></div>

                                {/* 文章标题区 */}
                                <div className="p-8 md:p-10 border-b border-slate-100">
                                    {/* 标题 - 居中 */}
                                    <h1 className="text-2xl md:text-3xl font-black text-slate-900 leading-tight text-center mb-6">
                                        {news.title}
                                    </h1>

                                    {/* 分类和日期 - 居中在标题下方 */}
                                    <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
                                        <span className="px-4 py-1.5 bg-slate-100 text-slate-600 border border-slate-200 text-sm font-bold rounded-full flex items-center gap-2">
                                            <CategoryIcon size={14} />
                                            {currentCategory.label}
                                        </span>
                                        <span className="flex items-center gap-2 text-slate-500 text-sm">
                                            <Calendar size={14} />
                                            {news.publish_date?.split('T')[0]}
                                        </span>
                                        <span className="flex items-center gap-2 text-slate-500 text-sm">
                                            <Eye size={14} />
                                            {news.views || 0} 阅读
                                        </span>
                                    </div>

                                    {/* 摘要 */}
                                    {news.summary && (
                                        <p className="mt-4 text-slate-600 text-lg leading-relaxed border-l-4 border-red-500 pl-4 bg-red-50/50 py-3 rounded-r-lg">
                                            {news.summary}
                                        </p>
                                    )}
                                </div>

                                {/* 封面图 */}
                                {news.image_url && (
                                    <div className="px-8 pt-8 md:px-10 md:pt-10">
                                        <figure className="rounded-2xl overflow-hidden shadow-lg">
                                            <img
                                                src={news.image_url}
                                                alt={news.title}
                                                className="w-full h-auto hover:scale-105 transition-transform duration-700"
                                            />
                                        </figure>
                                    </div>
                                )}

                                {/* 正文内容 */}
                                <div className="p-8 md:p-10">
                                    <div className="prose prose-lg prose-slate prose-website max-w-none 
                                        prose-headings:font-bold prose-headings:text-slate-900 
                                        prose-p:text-slate-600 prose-p:leading-8 
                                        prose-img:rounded-2xl 
                                        prose-blockquote:border-l-4 prose-blockquote:border-red-500 
                                        prose-blockquote:bg-red-50 prose-blockquote:py-2 prose-blockquote:px-6
                                        prose-a:text-red-600 prose-a:no-underline hover:prose-a:underline">
                                        <div dangerouslySetInnerHTML={{ __html: news.content }} />
                                    </div>
                                </div>

                                {/* 底部操作栏 */}
                                <div className="px-8 py-6 md:px-10 bg-slate-50 border-t border-slate-100 flex justify-between items-center print:hidden">
                                    <Link
                                        to="/website/party"
                                        className="flex items-center gap-2 text-slate-600 hover:text-red-600 font-bold transition-colors group"
                                    >
                                        <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center group-hover:border-red-300 group-hover:-translate-x-1 transition-all">
                                            <ArrowLeft size={18} />
                                        </div>
                                        返回党建引领
                                    </Link>
                                    <div className="flex gap-3">
                                        <button
                                            onClick={() => window.print()}
                                            className="h-10 px-5 rounded-full bg-white border border-slate-200 flex items-center justify-center gap-2 text-slate-600 hover:text-red-600 hover:border-red-200 shadow-sm transition-all text-sm font-medium"
                                        >
                                            <Printer size={16} /> 打印
                                        </button>
                                        <button
                                            onClick={() => setIsShareModalOpen(true)}
                                            className="h-10 px-5 rounded-full bg-white border border-slate-200 flex items-center justify-center gap-2 text-slate-600 hover:text-red-600 hover:border-red-200 shadow-sm transition-all text-sm font-medium"
                                        >
                                            <Share2 size={16} /> 分享
                                        </button>
                                    </div>
                                </div>
                            </article>
                        </div>

                        {/* 右侧边栏 */}
                        <div className="lg:w-80 shrink-0 space-y-8 print:hidden">
                            {/* 发布信息卡片 */}
                            <div className="bg-white rounded-2xl p-6 shadow-lg shadow-slate-200/50 border border-slate-100">
                                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-6">发布信息</h3>
                                <div className="flex items-center gap-4 mb-6">
                                    <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                                        <Flag size={24} />
                                    </div>
                                    <div>
                                        <div className="font-bold text-slate-900">党委宣传部</div>
                                        <div className="text-sm text-slate-500">成都机动车环保技术有限公司</div>
                                    </div>
                                </div>
                                <div className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">发布时间</span>
                                        <span className="font-medium text-slate-900">{news.publish_date?.split('T')[0]}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">所属栏目</span>
                                        <span className="font-medium text-red-600">{currentCategory.label}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">阅读量</span>
                                        <span className="font-medium text-slate-900">{news.views || 0}</span>
                                    </div>
                                </div>
                            </div>

                            {/* 党建栏目导航 */}
                            <div className="bg-white rounded-2xl p-6 shadow-lg shadow-slate-200/50 border border-slate-100">
                                <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                                    <div className="w-1.5 h-6 rounded-full bg-red-600"></div>
                                    党建栏目
                                </h3>
                                <div className="space-y-2">
                                    {Object.entries(categoryMap).filter(([k]) => k !== 'party').map(([key, val]) => {
                                        const Icon = val.icon;
                                        const isActive = key === category;
                                        return (
                                            <Link
                                                key={key}
                                                to={`/website/party?tab=${key}`}
                                                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive
                                                    ? 'bg-red-50 text-red-700 font-bold'
                                                    : 'text-slate-600 hover:bg-slate-50 hover:text-red-600'
                                                    }`}
                                            >
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isActive ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-400'
                                                    }`}>
                                                    <Icon size={16} />
                                                </div>
                                                {val.label}
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* 相关阅读 */}
                            {relatedNews?.length > 0 && (
                                <div className="bg-white rounded-2xl p-6 shadow-lg shadow-slate-200/50 border border-slate-100 sticky top-24">
                                    <h3 className="font-bold text-slate-900 mb-6 flex items-center gap-2 text-lg">
                                        <div className="w-1.5 h-6 rounded-full bg-red-600"></div>
                                        相关阅读
                                    </h3>
                                    <div className="space-y-5">
                                        {relatedNews.slice(0, 5).map(item => (
                                            <Link key={item.id} to={`/website/party/${category}/${item.id}`} className="group block">
                                                <div className="flex gap-4">
                                                    {item.image_url ? (
                                                        <div className="w-20 h-16 rounded-xl bg-slate-100 shrink-0 overflow-hidden">
                                                            <img src={item.image_url} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                                        </div>
                                                    ) : (
                                                        <div className="w-20 h-16 rounded-xl bg-red-50 shrink-0 flex items-center justify-center text-red-300">
                                                            <Star size={20} />
                                                        </div>
                                                    )}
                                                    <div className="flex-1 min-w-0">
                                                        <h4 className="text-sm font-bold text-slate-700 group-hover:text-red-600 line-clamp-2 leading-snug transition-colors mb-1">
                                                            {item.title}
                                                        </h4>
                                                        <div className="flex items-center gap-1 text-xs text-slate-400">
                                                            <Calendar size={10} />
                                                            <span>{item.publish_date?.split('T')[0]}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
            <ShareModal
                isOpen={isShareModalOpen}
                onClose={() => setIsShareModalOpen(false)}
                url={window.location.href}
                title={news?.title}
            />
        </WebsiteLayout>
    );
}
