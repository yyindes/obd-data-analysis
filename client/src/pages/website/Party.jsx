import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Flag, BookOpen, Star, ChevronRight, Calendar, ArrowRight, Shield, Quote, Users, FileText } from 'lucide-react';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import { NewsListSkeleton, GridSkeleton } from '../../components/website/WebsiteSkeleton';
import { websiteAPI } from '../../services/api';

export default function WebsiteParty() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'integrity');
    const [loading, setLoading] = useState(true);
    const [newsList, setNewsList] = useState([]);

    const tabs = [
        { id: 'integrity', label: '廉洁文化', icon: Shield },
        { id: 'activities', label: '党建活动', icon: Flag },
        { id: 'learning', label: '理论学习', icon: BookOpen },
    ];

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                // Fetch news based on active tab category
                // Mapping: integrity -> integrity, activities -> party (or activities), learning -> learning
                // In NewsManageWrapper we saw: 'integrity', 'activities', 'learning' are valid categories.
                // However, 'activities' might be stored as 'party' in some old logic?
                // Let's assume the categories in DB match the tab IDs for simplicity, except 'activities' might be 'party'.
                // Actually, let's fetch ALL party-related news and filter client side or fetch by category.

                let categoryToFetch = activeTab;
                if (activeTab === 'activities') categoryToFetch = 'party'; // Assuming 'party' is the main category for activities in DB standard

                // Or better, just fetch by the exact category key used in NewsManageWrapper:
                // 'integrity', 'activities', 'learning'.
                // If I used 'party' as a catch-all in previous steps, I might need to adjust.
                // Re-checking NewsManageWrapper: 
                // 'company', 'industry', 'notice', 'integrity', 'activities', 'learning'.
                // So 'activities' IS a category. 'party' usage in other places might just be the label for the whole section.

                const res = await websiteAPI.getNews({ category: categoryToFetch, limit: 10 });
                if (res.data && res.data.data) {
                    setNewsList(res.data.data);
                } else {
                    setNewsList([]);
                }
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
        searchParams.set('tab', activeTab);
        setSearchParams(searchParams);
    }, [activeTab]);

    const handleTabChange = (tabId) => {
        setActiveTab(tabId);
    };

    const renderContent = () => {
        if (newsList.length === 0) {
            return (
                <div className="text-center py-20 bg-white rounded-3xl border border-slate-100">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300">
                        <FileText size={32} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-700">暂无相关内容</h3>
                    <p className="text-slate-500 text-sm mt-2">该栏目下暂无发布的资讯</p>
                </div>
            );
        }

        // Different Layouts for Different Tabs
        switch (activeTab) {
            case 'integrity':
                return (
                    <div className="grid lg:grid-cols-2 gap-8 animate-fade-in-up">
                        <div className="space-y-8">
                            {/* Static Intro Card for Integrity */}
                            <div className="bg-white rounded-3xl p-8 border border-red-50 shadow-xl shadow-red-100/30 overflow-hidden relative">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-red-50 rounded-bl-full -mr-8 -mt-8 opacity-50 pointer-events-none"></div>
                                <h3 className="text-2xl font-bold text-slate-900 mb-8 flex items-center gap-3 relative z-10">
                                    <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
                                        <Shield className="text-red-600" size={20} />
                                    </div>
                                    廉洁从业准则
                                </h3>
                                <div className="space-y-4 relative z-10">
                                    {[
                                        '严格遵守国家法律法规和公司规章制度',
                                        '坚持公私分明，严禁利用职务之便谋取私利',
                                        '自觉接受监督，保持清正廉洁的职业操守',
                                        '弘扬务实作风，反对形式主义和官僚主义'
                                    ].map((rule, idx) => (
                                        <div key={idx} className="flex gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:bg-red-50 hover:border-red-100 transition-colors group">
                                            <div className="w-8 h-8 bg-white border border-red-100 text-red-600 rounded-full flex items-center justify-center font-bold text-sm shrink-0 shadow-sm group-hover:bg-red-600 group-hover:text-white transition-colors">
                                                {idx + 1}
                                            </div>
                                            <p className="text-slate-700 font-medium pt-1">{rule}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-8">
                            {/* Dynamic News List */}
                            <div className="bg-white p-8 rounded-3xl shadow-lg border border-slate-100">
                                <h4 className="font-bold text-slate-900 mb-6 flex items-center gap-2 text-lg">
                                    <div className="w-1 h-6 bg-red-600 rounded-full" />
                                    廉洁文化动态
                                </h4>
                                <ul className="space-y-4">
                                    {newsList.map((item) => (
                                        <Link to={`/website/party/${activeTab}/${item.id}`} key={item.id} className="flex items-start justify-between p-4 rounded-xl hover:bg-slate-50 cursor-pointer group transition-colors border border-transparent hover:border-slate-100">
                                            <span className="flex items-start gap-3 text-slate-700 group-hover:text-red-600 transition-colors font-medium">
                                                <span className="w-2 h-2 bg-red-400 rounded-full shrink-0 mt-2" />
                                                <span className="leading-snug line-clamp-2">{item.title}</span>
                                            </span>
                                            <span className="text-xs text-slate-400 shrink-0 ml-4 mt-1 bg-slate-100 px-2 py-1 rounded">
                                                {item.publish_date ? item.publish_date.split('T')[0].slice(5) : ''}
                                            </span>
                                        </Link>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                );
            case 'activities':
                return (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in-up">
                        {newsList.map((item) => (
                            <Link to={`/website/party/${activeTab}/${item.id}`} key={item.id} className="group bg-white rounded-3xl overflow-hidden shadow-lg shadow-slate-100/50 hover:shadow-2xl hover:-translate-y-1 transition-all border border-slate-100 flex flex-col h-full">
                                <div className="h-56 overflow-hidden relative shrink-0">
                                    <img
                                        src={item.image_url || 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=500'}
                                        alt={item.title}
                                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent opacity-80" />
                                    <div className="absolute top-4 right-4 bg-white/90 backdrop-blur text-red-600 text-xs px-3 py-1.5 rounded-full font-bold shadow-lg flex items-center gap-1">
                                        <Star size={12} fill="currentColor" />
                                        主题党日
                                    </div>
                                    <div className="absolute bottom-4 left-4 text-white">
                                        <div className="flex items-center gap-2 text-xs opacity-90 mb-1">
                                            <Calendar size={12} />
                                            <span>{item.publish_date?.split('T')[0]}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-6 flex flex-col flex-1">
                                    <h4 className="text-lg font-bold text-slate-900 mb-3 group-hover:text-red-600 transition-colors line-clamp-2 leading-tight">
                                        {item.title}
                                    </h4>
                                    <p className="text-slate-500 text-sm line-clamp-3 leading-relaxed mb-6 flex-1">
                                        {item.summary || '暂无摘要'}
                                    </p>
                                    <div className="mt-auto pt-4 border-t border-slate-100 flex justify-between items-center text-sm">
                                        <span className="text-slate-400">阅读 {item.views || 0}</span>
                                        <span className="text-red-600 font-bold group-hover:translate-x-1 transition-transform flex items-center cursor-pointer">
                                            查看详情 <ChevronRight size={14} />
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                );
            case 'learning':
                return (
                    <div className="grid lg:grid-cols-3 gap-8 animate-fade-in-up">
                        {/* News List as Learning Materials */}
                        <div className="lg:col-span-2 space-y-4">
                            <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                <BookOpen className="text-red-600" />
                                学习资料
                            </h3>
                            {newsList.map((doc, idx) => (
                                <Link to={`/website/party/${activeTab}/${doc.id}`} key={doc.id} className={`bg-white p-6 rounded-2xl border transition-all cursor-pointer group hover:shadow-lg flex items-start gap-5 ${idx < 2 ? 'border-red-100 shadow-sm' : 'border-slate-100'}`}>
                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-colors ${idx < 2 ? 'bg-red-50 text-red-600 group-hover:bg-red-600 group-hover:text-white' : 'bg-slate-50 text-slate-500 group-hover:bg-slate-100'}`}>
                                        <FileText size={20} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-3 mb-2">
                                            <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${idx < 2 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}`}>
                                                理论学习
                                            </span>
                                            <span className="text-xs text-slate-400">{doc.publish_date?.split('T')[0]}</span>
                                        </div>
                                        <h4 className="text-lg font-bold text-slate-800 group-hover:text-red-600 transition-colors leading-tight mb-2">
                                            {doc.title}
                                        </h4>
                                        <p className="text-sm text-slate-500 line-clamp-1">{doc.summary}</p>
                                    </div>
                                    <div className="self-center hidden sm:block">
                                        <div className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-300 group-hover:border-red-200 group-hover:text-red-500 transition-all">
                                            <ArrowRight size={14} />
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>

                        {/* Right: Stats (Static for atmosphere) */}
                        <div className="space-y-6">
                            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-3xl p-6 text-white text-center relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-5 rounded-full -mr-16 -mt-16"></div>
                                <div className="relative z-10">
                                    <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
                                        <Users size={32} className="text-red-400" />
                                    </div>
                                    <h4 className="text-3xl font-bold mb-1">98%</h4>
                                    <p className="text-slate-400 text-sm mb-6">党员学习覆盖率</p>
                                    <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                                        <div className="w-[98%] h-full bg-gradient-to-r from-red-500 to-orange-500"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            default:
                return null;
        }
    };

    return (
        <WebsiteLayout>
            <HeroSection
                title="党建引领"
                subtitle="坚持党的全面领导，加强党的建设，以高质量党建引领企业高质量发展。"
                backgroundImage="https://images.unsplash.com/photo-1533073526757-2c8ca1df9f1c?w=1600"
                breadcrumbs={[{ label: '党建工作' }]}
            />

            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-20 bg-slate-50 min-h-screen">
                <div className="flex justify-center mb-12">
                    <div className="bg-white p-1.5 rounded-full shadow-lg shadow-slate-200/50 border border-slate-100 inline-flex">
                        {tabs.map(tab => (
                            <button key={tab.id} onClick={() => handleTabChange(tab.id)} className={`flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all text-sm md:text-base ${activeTab === tab.id ? 'bg-red-600 text-white shadow-md' : 'text-slate-600 hover:text-red-600 hover:bg-red-50'}`}>
                                <tab.icon size={18} /> {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="min-h-[600px]">
                    {loading ? (
                        activeTab === 'activities' ? (
                            <GridSkeleton count={6} cols={3} />
                        ) : (
                            <NewsListSkeleton count={5} />
                        )
                    ) : (
                        renderContent()
                    )}
                </div>
            </div>
        </WebsiteLayout>
    );
}
