import { useState, useEffect } from 'react';
import { useSearchParams, useLocation, Link } from 'react-router-dom';
import { Search, FileText, Download, ChevronRight, Calculator, Users, Building, ClipboardList, Info, Calendar, Award, Target } from 'lucide-react';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import { DisclosureListSkeleton } from '../../components/website/WebsiteSkeleton';
import { websiteAPI } from '../../services/api';

export default function WebsiteDisclosure() {
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const [activeTab, setActiveTab] = useState('procurement');
    const [activeSubTab, setActiveSubTab] = useState('全部');
    const [searchTerm, setSearchTerm] = useState('');

    const tabs = [
        {
            id: 'procurement',
            label: '项目招采',
            icon: Calculator,
            subCategories: ['全部', '交易公告', '变更公告', '流标或终止公告', '评标结果公示', '中标结果公布']
        },
        {
            id: 'recruitment',
            label: '员工招聘',
            icon: Users,
            subCategories: ['全部', '招聘公告', '资格审核名单', '笔试成绩', '面试成绩', '拟聘人员名单']
        },
        {
            id: 'lease',
            label: '资产招租',
            icon: Building,
            subCategories: ['全部', '交易公告', '变更公告', '结果公告']
        },
        {
            id: 'other',
            label: '其他公示',
            icon: ClipboardList,
            subCategories: ['全部', '企业重大事项', '社会责任', '其他']
        },
        {
            id: 'capability',
            label: '能力清单',
            icon: Award,
            subCategories: ['全部', '检测能力', '科研能力', '服务能力']
        },
        {
            id: 'demand',
            label: '需求清单',
            icon: Target,
            subCategories: ['全部', '技术需求', '人才需求', '设备需求']
        },
    ];

    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 15;

    useEffect(() => {
        const hash = location.hash.replace('#', '');
        if (hash && tabs.find(t => t.id === hash)) {
            setActiveTab(hash);
        }
    }, [location.hash]);

    useEffect(() => {
        setActiveSubTab('全部');
        setPage(1); // 重置分页
    }, [activeTab]);

    useEffect(() => {
        fetchDisclosures();
    }, [activeTab, activeSubTab, searchTerm, page]);

    const fetchDisclosures = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getDisclosures({
                type: activeTab,
                sub_type: activeSubTab === '全部' ? undefined : activeSubTab,
                search: searchTerm,
                page,
                limit
            });
            // 处理分页响应格式
            if (res && res.data) {
                if (res.data.data && Array.isArray(res.data.data)) {
                    setItems(res.data.data);
                    setTotal(res.data.total || 0);
                    setTotalPages(res.data.totalPages || 1);
                } else if (Array.isArray(res.data)) {
                    setItems(res.data);
                    setTotal(res.data.length);
                    setTotalPages(1);
                } else {
                    setItems([]);
                }
            } else {
                setItems([]);
            }
        } catch (error) {
            console.error('Failed to fetch disclosures:', error);
            setItems([]);
        } finally {
            setLoading(false);
        }
    };


    const activeTabInfo = tabs.find(t => t.id === activeTab);
    const filteredItems = items;

    return (
        <WebsiteLayout>
            {/* 页面头部 */}
            {/* 页面头部 */}
            <HeroSection
                title="国企重要信息发布"
                subtitle="SOE Important Information Release"
                backgroundImage="https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=1600"
                breadcrumbs={[{ label: '信息公开' }]}
            />

            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-16 min-h-screen">
                <div className="flex flex-col lg:flex-row gap-12">
                    {/* Sidebar Nav */}
                    <div className="lg:w-96 shrink-0">
                        <div className="bg-white rounded-2xl shadow-lg shadow-slate-200/50 border border-slate-100 p-3 sticky top-24">
                            {tabs.map(tab => (
                                <div key={tab.id} className="mb-1 last:mb-0">
                                    <button
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`w-full flex items-center gap-4 px-6 py-5 rounded-xl font-bold transition-all text-left ${activeTab === tab.id
                                            ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-blue-600'
                                            }`}
                                    >
                                        <tab.icon size={20} />
                                        {tab.label}
                                        {activeTab === tab.id && <ChevronRight size={16} className="ml-auto rotate-90 transition-transform" />}
                                    </button>

                                    {/* Nested Sub-menus */}
                                    {activeTab === tab.id && (
                                        <div className="mt-2 ml-4 grid grid-cols-2 gap-2 border-l-2 border-slate-100 pl-2 py-1 animate-fade-in-down">
                                            {tab.subCategories.map(sub => (
                                                <button
                                                    key={sub}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setActiveSubTab(sub);
                                                    }}
                                                    className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-3 ${activeSubTab === sub
                                                        ? 'text-blue-600 bg-blue-50'
                                                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                                                        }`}
                                                >
                                                    <span className={`w-2 h-2 rounded-[1px] transform rotate-45 transition-colors ${activeSubTab === sub ? 'bg-blue-600' : 'bg-slate-300'}`} />
                                                    {sub}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Main Content */}
                    <div className="flex-1">
                        {/* Header + Search */}
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                                    {activeTabInfo?.label}
                                    {activeSubTab !== '全部' && (
                                        <>
                                            <span className="text-slate-300">/</span>
                                            <span className="text-blue-600">{activeSubTab}</span>
                                        </>
                                    )}
                                    <span className="ml-2 text-slate-400 text-sm font-normal bg-slate-100 px-2 py-1 rounded-md">
                                        共 {filteredItems.length} 条
                                    </span>
                                </h2>
                            </div>

                            <div className="relative w-full md:w-[500px]">
                                <Search className="absolute left-3 top-3 text-slate-400" size={18} />
                                <input
                                    type="text"
                                    placeholder="搜索标题..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm"
                                />
                            </div>
                        </div>

                        {/* List */}
                        <div className="space-y-4 animate-fade-in-up">
                            {loading ? (
                                <DisclosureListSkeleton count={8} />
                            ) : filteredItems.length > 0 ? (
                                filteredItems.map(item => (
                                    <Link
                                        to={`/website/disclosure/${item.type}/${item.id}`} // Use item.type instead of item.category if API returns type
                                        key={item.id}
                                        className="group flex flex-col md:flex-row md:items-center justify-between p-6 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg hover:border-blue-100 transition-all cursor-pointer"
                                    >
                                        <div className="flex items-start gap-4 mb-4 md:mb-0 max-w-3xl">
                                            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                                <FileText size={24} />
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-bold text-slate-800 mb-2 group-hover:text-blue-600 transition-colors line-clamp-1">{item.title}</h3>
                                                <div className="flex items-center gap-3 text-xs text-slate-500">
                                                    <span className="bg-slate-100 px-2 py-1 rounded">{item.sub_type}</span>
                                                    <span className={`px-2 py-1 rounded-full ${['进行中', '公示中', '询价中', '征集中'].includes(item.status) ? 'bg-red-50 text-red-600' :
                                                        'bg-emerald-50 text-emerald-600'
                                                        }`}>
                                                        {item.status}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between md:justify-end gap-6 md:pl-8 md:border-l border-slate-100 min-w-[200px]">
                                            <div className="flex flex-col items-end">
                                                <span className="text-xs text-slate-400 mb-1">发布日期</span>
                                                <span className="font-medium text-slate-700 font-mono">
                                                    {item.publish_date ? new Date(item.publish_date).toLocaleDateString() : '-'}
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                ))
                            ) : (
                                <div className="text-center py-20 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                                    <Info className="mx-auto text-slate-300 mb-4" size={48} />
                                    <p className="text-slate-500 text-lg">暂无相关信息</p>
                                    <p className="text-slate-400 text-sm mt-2">试试其他关键词或分类</p>
                                </div>
                            )}
                        </div>

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="mt-12 flex justify-center gap-2">
                                <button
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    disabled={page === 1}
                                    className="px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 disabled:opacity-50"
                                >
                                    上一页
                                </button>
                                {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                                    const pageNum = page <= 3 ? i + 1 : page + i - 2;
                                    if (pageNum < 1 || pageNum > totalPages) return null;
                                    return (
                                        <button
                                            key={pageNum}
                                            onClick={() => setPage(pageNum)}
                                            className={`px-4 py-2 rounded-lg font-bold transition-all ${page === pageNum
                                                ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                                                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                                                }`}
                                        >
                                            {pageNum}
                                        </button>
                                    );
                                })}
                                <button
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                    disabled={page === totalPages}
                                    className="px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 disabled:opacity-50"
                                >
                                    下一页
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </WebsiteLayout>
    );
}
