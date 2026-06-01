import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronRight, Calendar, Eye, ArrowLeft, Share2, Printer, User, TrendingUp, Newspaper } from 'lucide-react';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import ShareModal from '../../components/website/ShareModal';
import { websiteAPI } from '../../services/api';
import { Skeleton } from '../../components/website/ui/Skeleton';

export default function WebsiteNewsDetail() {
    const { id } = useParams();
    const [news, setNews] = useState(null);
    const [loading, setLoading] = useState(true);
    const [relatedNews, setRelatedNews] = useState([]);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);

    // 分类映射
    const categoryMap = {
        'company': '公司动态',
        'industry': '行业资讯',
        'notice': '通知公告',
        'notifications': '通知公告'
    };

    useEffect(() => {
        const fetchDetail = async () => {
            try {
                setLoading(true);
                const res = await websiteAPI.getNewsDetail(id);
                setNews(res.data);
                document.title = `${res.data.title} - 成都机动车环保技术有限公司`;
                if (res.data.related) setRelatedNews(res.data.related);
            } catch (error) {
                console.error('Failed to fetch news detail:', error);
            } finally {
                setLoading(false);
            }
        };
        if (id) {
            window.scrollTo(0, 0);
            fetchDetail();
        }
    }, [id]);

    if (loading) return (
        <WebsiteLayout>
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-16 min-h-screen">
                <div className="flex flex-col lg:flex-row gap-12">
                    <div className="flex-1 space-y-8">
                        <Skeleton className="h-12 w-3/4 mx-auto rounded-xl" />
                        <div className="flex justify-center gap-4">
                            <Skeleton className="h-6 w-20 rounded-full" />
                            <Skeleton className="h-6 w-32 rounded-full" />
                        </div>
                        <Skeleton className="h-[400px] w-full rounded-2xl" />
                        <div className="space-y-4">
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-5/6" />
                        </div>
                    </div>
                    <div className="hidden lg:block w-80 space-y-8">
                        <Skeleton className="h-64 w-full rounded-2xl" />
                        <Skeleton className="h-96 w-full rounded-2xl" />
                    </div>
                </div>
            </div>
        </WebsiteLayout>
    );

    if (!news) return (
        <WebsiteLayout>
            <div className="min-h-screen flex flex-col items-center justify-center">
                <h2 className="text-2xl font-bold text-slate-800 mb-4">未找到相关文章</h2>
                <Link to="/website/news" className="text-blue-600 hover:text-blue-800 flex items-center gap-2">
                    <ArrowLeft size={16} /> 返回列表
                </Link>
            </div>
        </WebsiteLayout>
    );

    return (
        <WebsiteLayout>
            <div className="print:hidden">
                <HeroSection
                    title="新闻中心"
                    subtitle="News Center"
                    compact={true}
                    breadcrumbs={[
                        { label: '新闻中心', link: '/website/news' },
                        { label: categoryMap[news.category] || '正文', link: '/website/news' },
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
                                {/* 文章标题区 - 移到这里 */}
                                <div className="p-8 md:p-10 border-b border-slate-100">
                                    {/* 标题 - 居中 */}
                                    <h1 className="text-2xl md:text-3xl font-black text-slate-900 leading-tight text-center mb-6">
                                        {news.title}
                                    </h1>

                                    {/* 分类和日期 - 居中在标题下方 */}
                                    <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
                                        <span className="px-4 py-1.5 bg-slate-100 text-slate-600 border border-slate-200 text-sm font-bold rounded-full">
                                            {categoryMap[news.category] || '公司动态'}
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
                                        <p className="mt-4 text-slate-600 text-lg leading-relaxed border-l-4 border-blue-500 pl-4 bg-blue-50/50 py-3 rounded-r-lg">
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
                                        prose-blockquote:border-l-4 prose-blockquote:border-blue-500 
                                        prose-blockquote:bg-blue-50 prose-blockquote:py-2 prose-blockquote:px-6
                                        prose-a:text-blue-600 prose-a:no-underline hover:prose-a:underline">
                                        <div dangerouslySetInnerHTML={{ __html: news.content }} />
                                    </div>
                                </div>

                                {/* 底部操作栏 */}
                                <div className="px-8 py-6 md:px-10 bg-slate-50 border-t border-slate-100 flex justify-between items-center print:hidden">
                                    <Link
                                        to="/website/news"
                                        className="flex items-center gap-2 text-slate-600 hover:text-blue-600 font-bold transition-colors group"
                                    >
                                        <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center group-hover:border-blue-300 group-hover:-translate-x-1 transition-all">
                                            <ArrowLeft size={18} />
                                        </div>
                                        返回列表
                                    </Link>
                                    <div className="flex gap-3">
                                        <button
                                            onClick={() => window.print()}
                                            className="h-10 px-5 rounded-full bg-white border border-slate-200 flex items-center justify-center gap-2 text-slate-600 hover:text-blue-600 hover:border-blue-200 shadow-sm transition-all text-sm font-medium"
                                        >
                                            <Printer size={16} /> 打印
                                        </button>
                                        <button
                                            onClick={() => setIsShareModalOpen(true)}
                                            className="h-10 px-5 rounded-full bg-white border border-slate-200 flex items-center justify-center gap-2 text-slate-600 hover:text-blue-600 hover:border-blue-200 shadow-sm transition-all text-sm font-medium"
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
                                    <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                                        <User size={24} />
                                    </div>
                                    <div>
                                        <div className="font-bold text-slate-900">官方发布</div>
                                        <div className="text-sm text-slate-500">成都机动车环保技术有限公司</div>
                                    </div>
                                </div>
                                <div className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">发布时间</span>
                                        <span className="font-medium text-slate-900">{news.publish_date?.split('T')[0]}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">所属分类</span>
                                        <span className="font-medium text-blue-600">{categoryMap[news.category] || '公司动态'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">阅读量</span>
                                        <span className="font-medium text-slate-900">{news.views || 0}</span>
                                    </div>
                                </div>
                            </div>

                            {/* 相关阅读 */}
                            {relatedNews?.length > 0 && (
                                <div className="bg-white rounded-2xl p-6 shadow-lg shadow-slate-200/50 border border-slate-100 sticky top-24">
                                    <h3 className="font-bold text-slate-900 mb-6 flex items-center gap-2 text-lg">
                                        <div className="w-1.5 h-6 rounded-full bg-blue-600"></div>
                                        相关阅读
                                    </h3>
                                    <div className="space-y-5">
                                        {relatedNews.slice(0, 5).map(item => (
                                            <Link key={item.id} to={`/website/news/${item.id}`} className="group block">
                                                <div className="flex gap-4">
                                                    {item.image_url ? (
                                                        <div className="w-20 h-16 rounded-xl bg-slate-100 shrink-0 overflow-hidden">
                                                            <img src={item.image_url} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                                        </div>
                                                    ) : (
                                                        <div className="w-20 h-16 rounded-xl bg-blue-50 shrink-0 flex items-center justify-center text-blue-300">
                                                            <TrendingUp size={20} />
                                                        </div>
                                                    )}
                                                    <div className="flex-1 min-w-0">
                                                        <h4 className="text-sm font-bold text-slate-700 group-hover:text-blue-600 line-clamp-2 leading-snug transition-colors mb-1">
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

                            {/* 热门排行 */}
                            <div className="bg-white rounded-2xl shadow-lg shadow-slate-200/50 border border-slate-100 overflow-hidden">
                                <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex items-center gap-2">
                                    <TrendingUp size={18} className="text-rose-500" />
                                    <h3 className="font-bold text-slate-800">热门排行</h3>
                                </div>
                                <div className="divide-y divide-slate-50">
                                    {[
                                        { id: 201, title: '公司开展2024年度安全生产大检查', views: 890 },
                                        { id: 101, title: '国家发改委：大力发展绿色低碳产业', views: 520 },
                                        { id: 3, title: '重型车远程监控系统通过验收', views: 412 },
                                    ].map((item, idx) => (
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
                                                        <Eye size={10} /> {item.views}
                                                    </div>
                                                </div>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </div>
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
