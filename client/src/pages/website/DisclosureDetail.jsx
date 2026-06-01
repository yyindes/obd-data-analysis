import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import ShareModal from '../../components/website/ShareModal';
import { ChevronRight, Calendar, ArrowLeft, Paperclip, Download, Printer, Share2, Calculator, Users, Building, ClipboardList, Award, Target, Send, Phone, Mail, FileText, User, DollarSign, Loader2, CheckCircle } from 'lucide-react';
import { websiteAPI } from '../../services/api';
import { Skeleton } from '../../components/website/ui/Skeleton';
import toast from 'react-hot-toast';

export default function WebsiteDisclosureDetail() {
    const { category, id } = useParams();
    const [item, setItem] = useState(null);
    const [loading, setLoading] = useState(true);
    const [relatedItems, setRelatedItems] = useState([]);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);

    // 简历投递表单状态


    // 类型映射
    const typeMap = {
        'procurement': { label: '项目招采', icon: Calculator, color: 'blue' },
        'recruitment': { label: '员工招聘', icon: Users, color: 'emerald' },
        'lease': { label: '资产招租', icon: Building, color: 'orange' },
        'other': { label: '其他公示', icon: ClipboardList, color: 'purple' },
        'capability': { label: '能力清单', icon: Award, color: 'teal' },
        'demand': { label: '需求清单', icon: Target, color: 'rose' }
    };

    const currentType = typeMap[category] || typeMap['other'];
    const TypeIcon = currentType.icon;

    // Timeline Configuration
    // Define sub-categories for timeline order
    const typeSubCategories = {
        'procurement': ['交易公告', '变更公告', '流标或终止公告', '评标结果公示', '中标结果公布'],
        'recruitment': ['招聘公告', '资格审核名单', '笔试成绩', '面试成绩', '拟聘人员名单'],
        'lease': ['交易公告', '变更公告', '结果公告'],
        'other': ['企业重大事项', '社会责任', '其他'],
        'capability': ['检测能力', '科研能力', '服务能力'],
        'demand': ['技术需求', '人才需求', '设备需求']
    };

    const timelineSteps = typeSubCategories[category] || [];
    const currentStepIndex = item?.sub_type ? timelineSteps.indexOf(item.sub_type) : -1;

    useEffect(() => {
        window.scrollTo(0, 0);
        if (id) fetchDetail();
    }, [id]);

    const fetchDetail = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getDisclosureDetail(id);
            const data = res.data || res;
            setItem(data);
            document.title = `${data.title} - 成都机动车环保技术有限公司`;

            // 获取相关公示
            try {
                const relRes = await websiteAPI.getDisclosures({ type: category, limit: 5 });
                if (relRes.data && Array.isArray(relRes.data)) {
                    setRelatedItems(relRes.data.filter(r => r.id !== id).slice(0, 4));
                }
            } catch (e) { console.error(e); }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };



    if (loading) return (
        <WebsiteLayout>
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-16 min-h-screen">
                <div className="flex flex-col lg:flex-row-reverse gap-12">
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
                        <Skeleton className="h-80 w-full rounded-2xl" />
                    </div>
                </div>
            </div>
        </WebsiteLayout>
    );

    if (!item) return (
        <WebsiteLayout>
            <div className="min-h-screen flex flex-col justify-center items-center">
                <h2 className="text-2xl font-bold text-slate-800 mb-4">未找到信息</h2>
                <Link to="/website/disclosure" className="text-blue-600 hover:text-blue-800 flex items-center gap-2">
                    <ArrowLeft size={16} /> 返回信息公示
                </Link>
            </div>
        </WebsiteLayout>
    );

    const files = typeof item.files === 'string' ? JSON.parse(item.files) : (item.files || []);

    // 状态颜色
    const getStatusStyle = (s) => {
        if (['进行中', '报名中', '招租中', '公示中', '热招', '热租', '征集中', '询价中'].some(k => s?.includes(k))) {
            return 'bg-red-50 text-red-600 border-red-200';
        }
        if (['已结束', '已公示', '已发布', '结果公告'].some(k => s?.includes(k))) {
            return 'bg-emerald-50 text-emerald-600 border-emerald-200'; // 绿色表示已完成
        }
        return 'bg-blue-50 text-blue-600 border-blue-200';
    };

    return (
        <WebsiteLayout>
            <div className="print:hidden">
                <HeroSection
                    title="信息公示"
                    subtitle="Information Disclosure"
                    compact={true}
                    breadcrumbs={[
                        { label: '信息公示', link: '/website/disclosure' },
                        { label: currentType.label, link: `/website/disclosure#${category}` },
                        { label: '正文' }
                    ]}
                />
            </div>

            {/* 内容区域 */}
            <div className="bg-slate-50 min-h-screen print:bg-white print:min-h-0 print:pt-0">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-16 print:p-0 print:max-w-none">
                    <div className="flex flex-col lg:flex-row-reverse gap-12 print:block">

                        {/* 左侧主内容 */}
                        <div className="flex-1">
                            <article className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden print:shadow-none print:border-none print:rounded-none">
                                {/* 顶部渐变装饰条 */}
                                <div className="h-1.5 bg-gradient-to-r from-blue-600 to-emerald-500"></div>

                                {/* 公告标题区 */}
                                <div className="p-8 md:p-10 border-b border-slate-100">
                                    {/* 标题 - 居中 (智能分词) */}
                                    <h1 className="text-2xl md:text-3xl font-black text-slate-900 leading-tight text-center mb-6">
                                        {(() => {
                                            const title = item.title || '';
                                            const suffixes = [
                                                '比选结果公告', '中选结果公告', '中标结果公告', '比选采购公告', '比选公告',
                                                '交易公告', '变更公告', '流标或终止公告', '流标公告', '终止公告',
                                                '评标结果公示', '中标结果公布', '结果公告',
                                                '招聘公告', '资格审核名单', '笔试成绩', '面试成绩', '拟聘人员名单',
                                                '公告', '公示', '通知', '简报', '名单', '需求', '情况'
                                            ];
                                            // Find the longest matching suffix
                                            const suffix = suffixes.find(s => title.endsWith(s));

                                            if (suffix) {
                                                const main = title.slice(0, -suffix.length);
                                                return (
                                                    <>
                                                        {main}
                                                        <span className="inline-block">{suffix}</span>
                                                    </>
                                                );
                                            }
                                            return title;
                                        })()}
                                    </h1>

                                    {/* 标签行 - 居中在标题下方，统一样式 */}
                                    <div className="flex flex-wrap items-center justify-center gap-3">
                                        {/* 分类标签 */}
                                        <span className="px-4 py-1.5 bg-blue-50 text-blue-600 border border-blue-200 text-sm font-semibold rounded-full flex items-center gap-2">
                                            <TypeIcon size={14} />
                                            {currentType.label}
                                        </span>
                                        {/* 状态标签 */}
                                        <span className={`px-4 py-1.5 rounded-full text-sm font-semibold border ${getStatusStyle(item.status)}`}>
                                            {item.status}
                                        </span>
                                        {/* 环节标签 */}
                                        {item.sub_type && (
                                            <span className="px-4 py-1.5 rounded-full text-sm font-semibold bg-amber-50 text-amber-600 border border-amber-200">
                                                {item.sub_type}
                                            </span>
                                        )}
                                        {/* 日期 */}
                                        <span className="px-4 py-1.5 rounded-full text-sm font-medium bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-2">
                                            <Calendar size={14} />
                                            {item.publish_date?.split('T')[0]}
                                        </span>
                                    </div>
                                </div>

                                {/* 正文内容 */}
                                <div className="p-8 md:p-10">
                                    <div className="prose prose-lg prose-slate prose-website max-w-none 
                                        prose-headings:font-bold prose-headings:text-slate-900 
                                        prose-p:text-slate-600 prose-p:leading-8 
                                        prose-table:border prose-table:border-slate-200
                                        prose-th:bg-slate-50 prose-th:p-3 prose-th:border prose-th:border-slate-200
                                        prose-td:p-3 prose-td:border prose-td:border-slate-200
                                        prose-a:text-blue-600 prose-a:no-underline hover:prose-a:underline">
                                        <div dangerouslySetInnerHTML={{ __html: item.content }} />
                                    </div>
                                </div>

                                {/* 附件区域 */}
                                {files.length > 0 && (
                                    <div className="mx-8 md:mx-10 mb-8 md:mb-10 bg-blue-50/50 rounded-2xl p-6 border border-blue-100">
                                        <h3 className="text-sm font-bold text-blue-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                                            <Paperclip size={16} />
                                            相关附件 ({files.length})
                                        </h3>
                                        <div className="grid gap-3">
                                            {files.map((file, idx) => (
                                                <div
                                                    key={idx}
                                                    className="flex items-center justify-between p-4 bg-white rounded-xl border border-blue-100 hover:border-blue-300 hover:shadow-md transition-all group cursor-pointer"
                                                    onClick={() => window.open(file.url, '_blank')}
                                                >
                                                    <div className="flex items-center gap-4 min-w-0">
                                                        <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs uppercase shrink-0">
                                                            {file.name.split('.').pop().slice(0, 4)}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-bold text-slate-700 group-hover:text-blue-700 truncate">{file.name}</div>
                                                            <div className="text-xs text-slate-400">点击预览或下载</div>
                                                        </div>
                                                    </div>
                                                    <Download size={18} className="text-slate-400 group-hover:text-blue-600 shrink-0" />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* 招聘类型：简历投递区域（只在"招聘公告"环节显示）*/}
                                {/* 招聘类型：简历投递区域（只在"招聘公告"环节显示）*/}
                                {category === 'recruitment' && item.sub_type === '招聘公告' && item.allow_online_apply !== false && (
                                    <div className="mx-8 md:mx-10 mb-8 md:mb-10">
                                        <div className="flex items-center justify-between p-6 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl border border-emerald-100 shadow-sm">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-full bg-emerald-500 flex items-center justify-center shadow-md shadow-emerald-200">
                                                    <Send size={22} className="text-white ml-0.5" />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-lg text-emerald-900">对该职位感兴趣？</div>
                                                    <div className="text-emerald-600">欢迎投递简历，期待您的加入</div>
                                                </div>
                                            </div>
                                            <Link
                                                to={`/website/apply/${id}`}
                                                className="px-8 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl transition-all shadow-lg shadow-emerald-200 hover:shadow-emerald-300 hover:-translate-y-0.5 flex items-center gap-2"
                                            >
                                                <Send size={18} />
                                                立即投递
                                            </Link>
                                        </div>
                                    </div>
                                )}

                                {/* 底部操作栏 */}
                                <div className="px-8 py-6 md:px-10 bg-slate-50 border-t border-slate-100 flex justify-between items-center print:hidden">
                                    <Link
                                        to="/website/disclosure"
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
                            {/* Process Node Sidebar */}
                            <div className="bg-slate-50/50 rounded-2xl p-8 sticky top-24 min-h-[400px]">
                                {timelineSteps.length > 0 ? (
                                    <>
                                        <div className="relative pl-2">
                                            {/* Vertical Line */}
                                            <div className="absolute left-[7px] top-6 bottom-6 w-0.5 bg-slate-200"></div>

                                            {/* Steps */}
                                            <div className="space-y-12 relative z-10">
                                                {timelineSteps.map((step, idx) => {
                                                    // Find if this step has a corresponding article in the project
                                                    // Includes current item and related items in the same project
                                                    const allProjectItems = item.project_related
                                                        ? [...item.project_related, { ...item, id: item.id }]
                                                        : [{ ...item, id: item.id }];

                                                    const matchedItem = allProjectItems.find(p => p.sub_type === step);

                                                    // Determine State and Date
                                                    let state = 'waiting';
                                                    let dateStr = null;
                                                    let isLink = false;

                                                    if (matchedItem) {
                                                        dateStr = matchedItem.publish_date?.split('T')[0];

                                                        // Determine color based on actual status
                                                        const isEnded = ['已结束', '已公示', '已发布', '结果公告'].some(s => matchedItem.status?.includes(s));
                                                        state = isEnded ? 'finished' : 'current';

                                                        // It's a link if it's not the current page
                                                        isLink = matchedItem.id !== item.id;
                                                    } else {
                                                        // No item found for this step
                                                        // Keep state as 'waiting' (Gray)
                                                    }

                                                    // Colors
                                                    const dotColor = {
                                                        'finished': 'bg-emerald-500 ring-4 ring-emerald-50',
                                                        'current': 'bg-red-500 ring-4 ring-red-50',
                                                        'waiting': 'bg-slate-300'
                                                    }[state];

                                                    const textColor = {
                                                        'finished': 'text-emerald-600',
                                                        'current': 'text-red-500',
                                                        'waiting': 'text-slate-400'
                                                    }[state];

                                                    return (
                                                        <div key={idx} className="flex items-start gap-4">
                                                            {/* Dot */}
                                                            <div className={`w-4 h-4 rounded-full mt-1.5 shrink-0 transition-all ${dotColor}`}></div>

                                                            {/* Text & Date */}
                                                            <div>
                                                                <div className={`font-bold text-lg leading-snug ${textColor}`}>
                                                                    {isLink ? (
                                                                        <Link to={`/website/disclosure/${category}/${matchedItem.id}`} className="hover:underline">
                                                                            {step}
                                                                        </Link>
                                                                    ) : (
                                                                        step
                                                                    )}
                                                                </div>

                                                                {dateStr && (
                                                                    <div className={`text-sm mt-1 transition-opacity ${textColor} opacity-80 font-mono`}>
                                                                        {dateStr}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Legend */}
                                        <div className="mt-16 pt-8 border-t border-slate-200/60">
                                            <h4 className="text-slate-500 font-medium mb-4">备注</h4>
                                            <div className="space-y-3 text-sm text-slate-500">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                                                    <span>绿色代表已完成环节</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <div className="w-3 h-3 rounded-full bg-red-500"></div>
                                                    <span>红色代表进行中环节</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <div className="w-3 h-3 rounded-full bg-slate-400"></div>
                                                    <span>灰色代表未进行环节</span>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-slate-400 text-center py-10">
                                        暂无流程信息
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <ShareModal
                isOpen={isShareModalOpen}
                onClose={() => setIsShareModalOpen(false)}
                url={window.location.href}
                title={item.title}
            />
        </WebsiteLayout>
    );
}
