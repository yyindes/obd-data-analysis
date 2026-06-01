import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Building2, Award, Target, Users, Calendar, CheckCircle, MapPin, Zap, MonitorPlay, Network, Phone, Mail, ChevronRight } from 'lucide-react';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import { ArticleDetailSkeleton, GridSkeleton } from '../../components/website/WebsiteSkeleton';
import { websiteAPI } from '../../services/api';

export default function About() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'intro');
    const [pageContent, setPageContent] = useState('');
    const [timeline, setTimeline] = useState([]);
    const [structure, setStructure] = useState([]);
    const [partners, setPartners] = useState([]);
    const [honors, setHonors] = useState([]);
    const [contact, setContact] = useState({});
    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);

    const tabs = [
        { id: 'intro', label: '公司简介', icon: Building2 },
        { id: 'timeline', label: '发展历程', icon: Calendar },
        { id: 'structure', label: '组织架构', icon: Network },
        { id: 'partners', label: '合作伙伴', icon: Users },
        { id: 'honor', label: '公司荣誉', icon: Award },
        { id: 'contact', label: '联系我们', icon: MapPin },
        { id: 'video', label: '视频专区', icon: MonitorPlay }
    ];

    // Default data if API fails or for initial state
    const defaultStructure = [
        { title: '综合管理部', items: ['行政办公室', '人力资源', '财务管理'], icon: 'Users' },
        { title: '业务运营中心', items: ['轻型车测试中心', '重型车测试中心', '科研创新中心'], icon: 'Target', highlight: true },
        { title: '技术质量部', items: ['质量控制', '设备管理', '安全环保'], icon: 'CheckCircle' }
    ];

    const defaultTimeline = [
        { year: '2020', title: '公司成立', desc: '成都机动车环保技术有限公司正式成立，成为成都市属国有企业' },
        { year: '2021', title: '实验室建设', desc: '生态环境部重点实验室(成都基地)启动建设' },
        { year: '2022', title: '设备进场', desc: '核心检测设备陆续进场安装调试' },
        { year: '2023', title: '投入运营', desc: '实验室正式投入运营，取得多项资质认定' },
        { year: '2024', title: '全面发展', desc: '六中心一平台全面运行，服务能力持续提升' },
    ];

    const defaultHonors = [
        { year: '2023', title: 'CNAS认可实验室', desc: '检测能力国家认可' },
        { year: '2023', title: 'CMA资质认定', desc: '检验检测机构资质' },
        { year: '2022', title: '环保部认证机构', desc: '机动车排放检测资质' },
        { year: '2024', title: '高新技术企业', desc: '国家级认定' }
    ];

    const defaultContact = {
        address: '四川省成都市龙泉驿区成龙大道二段1666号\n(生态环境部机动车污染控制与模拟重点实验室成都基地)',
        phone: '028-XXXXXXXX',
        email: 'contact@cdept.com',
        mapUrl: ''
    };

    useEffect(() => {
        fetchData(activeTab);
    }, [activeTab]);

    const fetchData = async (tab) => {
        setLoading(true);
        try {
            const res = await websiteAPI.getPage(`about-${tab}`);
            if (res.data && res.data.content) {
                if (tab === 'intro') {
                    setPageContent(res.data.content);
                } else {
                    const parsed = JSON.parse(res.data.content);
                    switch (tab) {
                        case 'timeline': setTimeline(parsed); break;
                        case 'structure': setStructure(parsed); break;
                        case 'partners': setPartners(parsed); break;
                        case 'honor': setHonors(parsed); break;
                        case 'contact': setContact(parsed); break;
                        case 'video': setVideos(parsed); break;
                    }
                }
            } else {
                // Trigger fallback if no data
                throw new Error('No data');
            }
        } catch (error) {
            // Use defaults
            switch (tab) {
                case 'structure': setStructure(defaultStructure); break;
                case 'timeline': setTimeline(defaultTimeline); break;
                case 'honor': setHonors(defaultHonors); break;
                case 'contact': setContact(defaultContact); break;
            }
        } finally {
            setTimeout(() => setLoading(false), 300);
        }
    };

    const handleTabChange = (tabId) => {
        setActiveTab(tabId);
        setSearchParams({ tab: tabId });
    };

    const IconResolver = ({ name, size = 24, className }) => {
        const icons = { Building2, Award, Target, Users, Calendar, CheckCircle, MapPin, Zap, MonitorPlay, Network, Phone, Mail };
        const Icon = icons[name] || icons['Building2'];
        return <Icon size={size} className={className} />;
    };

    const renderContent = () => {
        if (activeTab === 'intro') {
            if (pageContent) {
                return (
                    <div className="bg-white rounded-3xl p-6 md:p-10 shadow-sm border border-slate-100 prose prose-slate max-w-none animate-fade-in-up">
                        <div dangerouslySetInnerHTML={{ __html: pageContent }} />
                    </div>
                );
            }
            return (
                <div className="bg-white rounded-3xl p-6 md:p-10 shadow-sm border border-slate-100 prose prose-slate max-w-none animate-fade-in-up">
                    <div className="flex flex-wrap gap-2 mb-6">
                        <span className="px-3 py-1 bg-blue-600 text-white text-[10px] uppercase font-black rounded-sm tracking-widest shadow-sm">市属全资国有企业</span>
                        <div className="h-px bg-slate-200 flex-1 my-auto ml-2"></div>
                    </div>
                    <h2>成都机动车环保技术有限公司</h2>
                    <p>成立于2020年3月31日，是成都市属全资国有企业，由成都市生态环境局委托管理。</p>
                </div>
            );
        }

        switch (activeTab) {
            case 'timeline':
                return (
                    <div className="bg-white rounded-3xl p-6 md:p-10 md:pt-8 border border-slate-100 shadow-sm transition-all hover:shadow-md animate-fade-in-up">
                        <h3 className="text-2xl font-bold text-slate-900 mb-10 flex items-center gap-3">
                            <span className="w-2 h-8 bg-blue-600 rounded-full"></span> 发展历程
                        </h3>
                        <div className="space-y-10 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-blue-200 before:to-transparent">
                            {timeline.map((item, index) => (
                                <div key={index} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                                    <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-white bg-blue-50 text-blue-600 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 transition-all group-hover:bg-blue-600 group-hover:text-white group-hover:scale-110">
                                        <div className="w-2.5 h-2.5 bg-current rounded-full"></div>
                                    </div>
                                    <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-slate-50 p-6 rounded-2xl border border-slate-100 hover:bg-white hover:shadow-lg transition-all hover:-translate-y-1 relative">
                                        <div className={`hidden md:block absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-slate-50 border-b border-l border-slate-100 rotate-45 transform transition-all group-hover:bg-white ${index % 2 === 0 ? '-right-2' : '-left-2'}`}></div>
                                        <div className="flex items-center justify-between mb-2">
                                            <h4 className="font-bold text-slate-900 text-lg group-hover:text-blue-600 transition-colors">{item.title}</h4>
                                            <span className="text-blue-600 font-black text-2xl opacity-10 group-hover:opacity-30 transition-opacity absolute right-4 top-4">{item.year}</span>
                                        </div>
                                        <p className="text-slate-600 text-sm leading-relaxed relative z-10">{item.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            case 'structure':
                return (
                    <div className="animate-fade-in-up">
                        <div className="bg-slate-50 p-6 md:p-12 md:pt-12 rounded-[2rem] border border-slate-200 shadow-inner overflow-x-auto custom-scrollbar">
                            <div className="min-w-[800px] max-w-5xl mx-auto">
                                <div className="relative">
                                    <div className="flex justify-center mb-20">
                                        <div className="bg-white px-10 py-6 rounded-2xl shadow-xl shadow-blue-900/5 border border-blue-100 font-bold text-2xl text-blue-800 relative z-10 flex items-center gap-4 min-w-[400px] justify-center transform scale-100 cursor-default">
                                            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600"><Building2 size={24} /></div>
                                            成都机动车环保技术有限公司
                                            <div className="absolute top-full left-1/2 w-px h-20 bg-gradient-to-b from-blue-200 to-slate-300 -translate-x-1/2"></div>
                                        </div>
                                    </div>
                                    <div className={`grid grid-cols-${structure.length || 3} gap-12 relative`}>
                                        <div className="absolute top-[-3rem] left-[16.66%] right-[16.66%] h-px bg-slate-300"></div>
                                        <div className="absolute top-[-3rem] left-1/2 w-px h-12 bg-slate-300 -translate-x-1/2"></div>
                                        {structure.map((group, idx) => (
                                            <div key={idx} className="relative pt-6">
                                                <div className="absolute top-[-3rem] left-1/2 w-px h-14 bg-slate-300 -translate-x-1/2"></div>
                                                <div className={`${group.highlight ? 'bg-gradient-to-b from-blue-600 to-blue-700 text-white shadow-xl shadow-blue-200' : 'bg-white text-slate-800 border-slate-200 shadow-sm'} p-6 rounded-2xl border transition-all h-full relative overflow-hidden group`}>
                                                    <h4 className="font-bold text-lg mb-4 flex items-center gap-2">
                                                        <IconResolver name={group.icon} size={18} className={group.highlight ? 'text-blue-100' : 'text-blue-600'} />
                                                        {group.title}
                                                    </h4>
                                                    <ul className="space-y-3">
                                                        {group.items.map((item, i) => (
                                                            <li key={i} className={`text-sm py-2 px-3 rounded-lg flex items-center gap-2 transition-all ${group.highlight ? 'bg-white/10 text-white/90 hover:bg-white/20' : 'bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600'}`}>
                                                                <div className={`w-1.5 h-1.5 rounded-full ${group.highlight ? 'bg-blue-300' : 'bg-blue-400'}`}></div>
                                                                {item}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            case 'partners':
                return (
                    <div className="bg-white rounded-3xl p-6 md:p-10 md:pt-6 border border-slate-100 shadow-sm transition-all hover:shadow-md animate-fade-in-up">
                        <h3 className="text-2xl font-bold text-slate-900 mb-10 flex items-center gap-3">
                            <span className="w-2 h-8 bg-blue-600 rounded-full"></span> 合作伙伴
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                            {partners.map((partner, index) => (
                                <div key={index} className="flex flex-col items-center justify-center p-6 bg-slate-50 rounded-2xl border border-transparent hover:border-blue-100 hover:bg-white hover:shadow-lg transition-all group">
                                    <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center mb-4 shadow-sm group-hover:scale-110 transition-all p-3 border border-slate-50 overflow-hidden">
                                        {partner.logo ? (
                                            <img src={partner.logo} alt={partner.name} className="max-w-full max-h-full object-contain" />
                                        ) : (
                                            <Users className="text-slate-200" size={32} />
                                        )}
                                    </div>
                                    <span className="text-sm font-bold text-slate-700 text-center">{partner.name}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            case 'honor':
                return (
                    <div className="animate-fade-in-up">
                        <div className="bg-white rounded-3xl p-6 md:p-10 md:pt-6 border border-slate-100 shadow-sm transition-all hover:shadow-md animate-fade-in-up">
                            <h3 className="text-2xl font-bold text-slate-900 mb-10 flex items-center gap-3">
                                <span className="w-2 h-8 bg-blue-600 rounded-full"></span> 公司荣誉
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8">
                                {honors.map((honor, index) => (
                                    <div key={index} className="group bg-white rounded-3xl p-8 border border-slate-100 shadow-sm hover:shadow-2xl transition-all flex flex-col sm:flex-row gap-8 items-center cursor-default">
                                        <div className="w-full sm:w-1/3 aspect-[3/4] bg-slate-50 rounded-2xl flex items-center justify-center relative overflow-hidden shadow-inner group-hover:ring-4 ring-blue-500/10 transition-all">
                                            <IconResolver name={honor.icon || 'Award'} className="text-slate-300 w-16 h-16 transform group-hover:scale-110 transition-transform duration-500" />
                                            <div className="absolute top-2 right-2 w-8 h-8 bg-yellow-400 rounded-full flex items-center justify-center shadow-lg transform translate-x-10 -translate-y-10 group-hover:translate-x-0 group-hover:translate-y-0 transition-transform duration-500 delay-100">
                                                <Award className="text-yellow-700 w-5 h-5" />
                                            </div>
                                        </div>
                                        <div className="flex-1 text-center sm:text-left">
                                            <div className="inline-block px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold mb-4">{honor.year} 年度认证</div>
                                            <h4 className="text-2xl font-bold text-slate-900 mb-3 group-hover:text-blue-600 transition-colors">{honor.title}</h4>
                                            <p className="text-slate-500 mb-6 leading-relaxed">{honor.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                );
            case 'contact':
                return (
                    <div className="animate-fade-in-up">
                        <div className="bg-white rounded-3xl p-6 md:p-10 md:pt-6 border border-slate-100 shadow-sm transition-all hover:shadow-md animate-fade-in-up">
                            <h3 className="text-2xl font-bold text-slate-900 mb-10 flex items-center gap-3">
                                <span className="w-2 h-8 bg-blue-600 rounded-full"></span> 联系我们
                            </h3>
                            <div className="grid lg:grid-cols-2 gap-8 md:gap-12">
                                <div>
                                    <p className="text-slate-500 mb-8 text-lg">无论您是有业务需求、技术咨询还是其他问题，我们都随时为您提供服务。</p>
                                    <div className="space-y-6">
                                        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-lg shadow-slate-200/50 flex items-start gap-6 hover:-translate-y-1 transition-transform group">
                                            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors"><MapPin size={24} /></div>
                                            <div><h3 className="font-bold text-slate-800 text-lg mb-2">公司地址</h3><p className="text-slate-600 leading-relaxed whitespace-pre-line">{contact.address}</p></div>
                                        </div>
                                        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-lg shadow-slate-200/50 flex items-start gap-6 hover:-translate-y-1 transition-transform group">
                                            <div className="w-14 h-14 bg-green-50 rounded-2xl flex items-center justify-center text-green-600 shrink-0 group-hover:bg-green-600 group-hover:text-white transition-colors"><Phone size={24} /></div>
                                            <div><h3 className="font-bold text-slate-800 text-lg mb-2">联系电话</h3><p className="text-slate-600 font-mono text-xl mb-1">{contact.phone}</p><p className="text-slate-400 text-sm">工作日 9:00 - 17:30</p></div>
                                        </div>
                                        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-lg shadow-slate-200/50 flex items-start gap-6 hover:-translate-y-1 transition-transform group">
                                            <div className="w-14 h-14 bg-purple-50 rounded-2xl flex items-center justify-center text-purple-600 shrink-0 group-hover:bg-purple-600 group-hover:text-white transition-colors"><Mail size={24} /></div>
                                            <div><h3 className="font-bold text-slate-800 text-lg mb-2">商务合作</h3><p className="text-slate-600 text-lg">{contact.email}</p><p className="text-slate-400 text-sm mt-1">我们通常在 24 小时内回复</p></div>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-6">
                                    <div className="bg-slate-100 rounded-3xl h-full min-h-[400px] w-full border border-slate-200 overflow-hidden relative group shadow-inner">
                                        <div className="absolute inset-0 bg-[url('https://eng.uber.com/wp-content/uploads/2016/06/f05ba-1j0l0a-e1466030588647.png')] bg-cover bg-center grayscale opacity-40 group-hover:grayscale-0 group-hover:opacity-60 transition-all duration-700"></div>
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            {contact.mapUrl ?
                                                <a href={contact.mapUrl} target="_blank" rel="noreferrer" className="bg-white/95 backdrop-blur-md px-8 py-4 rounded-full text-base font-bold shadow-2xl flex items-center gap-3 transform group-hover:scale-105 transition-transform cursor-pointer">
                                                    <div className="w-3 h-3 bg-red-500 rounded-full animate-ping"></div><MapPin size={20} className="text-red-500" /> 查看详细地图导航
                                                </a> :
                                                <div className="bg-white/95 backdrop-blur-md px-8 py-4 rounded-full text-base font-bold shadow-2xl flex items-center gap-3 text-slate-400 cursor-not-allowed">
                                                    <MapPin size={20} /> 暂无地图链接
                                                </div>
                                            }
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            case 'video':
                return (
                    <div className="animate-fade-in-up">
                        <div className="bg-white rounded-3xl p-6 md:p-10 md:pt-8 border border-slate-100 shadow-sm transition-all hover:shadow-md animate-fade-in-up">
                            <h3 className="text-2xl font-bold text-slate-900 mb-10 flex items-center gap-3">
                                <span className="w-2 h-8 bg-blue-600 rounded-full"></span> 视频专区
                            </h3>
                            {videos.length === 0 ? <div className="text-center text-slate-400 py-12 bg-slate-50 rounded-2xl">暂无视频内容</div> :
                                <div className="grid md:grid-cols-2 gap-8">
                                    {videos.map((item, index) => (
                                        <div key={index} className="group cursor-pointer bg-white rounded-2xl p-4 shadow-sm hover:shadow-xl transition-all border border-slate-100">
                                            <div className="relative aspect-video bg-slate-900 rounded-xl overflow-hidden mb-4 shadow-inner">
                                                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors" />
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm group-hover:bg-blue-600 group-hover:scale-110 transition-all shadow-xl">
                                                        <div className="w-0 h-0 border-y-8 border-y-transparent border-l-12 border-l-white ml-1"></div>
                                                    </div>
                                                </div>
                                                {item.url && <a href={item.url} target="_blank" className="absolute inset-0 z-10" rel="noreferrer" />}
                                            </div>
                                            <div className="px-2">
                                                <h4 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2">{item.title}</h4>
                                                <div className="flex items-center gap-4 text-slate-400 text-xs">
                                                    <span className="flex items-center gap-1"><Calendar size={12} /> {item.date}</span>
                                                    {item.views && <span className="flex items-center gap-1"><MonitorPlay size={12} /> {item.views} 次播放</span>}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            }
                        </div>
                    </div>
                );
            default: return null;
        }
    };

    return (
        <WebsiteLayout>
            <HeroSection
                title="关于我们"
                subtitle="作为成都市属国有企业，我们依托国家级重点实验室，致力于提供专业的移动源污染防治技术支持与服务。"
                backgroundImage="https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600"
                breadcrumbs={[{ label: '关于我们' }]}
            />
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-20 min-h-[800px]">
                <div className="flex flex-col lg:flex-row gap-12">
                    <div className="lg:w-72 shrink-0">
                        <div className="lg:hidden overflow-x-auto -mx-4 px-4 pb-6 scrollbar-hide">
                            <div className="flex gap-3 min-w-max">
                                {tabs.map(tab => (
                                    <button key={tab.id} onClick={() => handleTabChange(tab.id)} className={`flex items-center gap-2 px-5 py-3 rounded-full font-medium transition-all whitespace-nowrap text-sm shadow-sm ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-blue-200' : 'bg-white text-slate-600 border border-slate-200'}`}>
                                        <tab.icon size={16} /> {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="hidden lg:block sticky top-24 space-y-8">
                            <div className="bg-white rounded-3xl shadow-lg shadow-slate-200/50 border border-slate-100 p-3">
                                <div className="flex flex-col gap-1">
                                    {tabs.map(tab => (
                                        <button key={tab.id} onClick={() => handleTabChange(tab.id)} className={`flex items-center gap-4 px-6 py-4 rounded-2xl font-medium transition-all text-left group ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-md shadow-blue-200' : 'text-slate-600 hover:bg-slate-50 hover:text-blue-600'}`}>
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${activeTab === tab.id ? 'bg-white/20' : 'bg-slate-100 group-hover:text-blue-600'}`}>
                                                <tab.icon size={18} className={activeTab === tab.id ? 'text-white' : 'text-slate-500 group-hover:text-blue-600'} />
                                            </div>
                                            {tab.label}
                                            {activeTab === tab.id && <ChevronRight size={18} className="ml-auto opacity-80" />}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="bg-gradient-to-br from-slate-900 to-blue-900 rounded-3xl p-6 text-white text-center shadow-xl relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-5 rounded-full -mr-16 -mt-16 pointer-events-none"></div>
                                <h4 className="font-bold text-lg mb-2 relative z-10">需要帮助？</h4>
                                <p className="text-blue-200 text-sm mb-6 relative z-10">我们的专家团队随时为您提供支持</p>
                                <button onClick={() => handleTabChange('contact')} className="w-full py-3 bg-white text-blue-900 rounded-xl font-bold hover:bg-blue-50 transition-colors text-sm relative z-10">联系我们</button>
                            </div>
                        </div>
                    </div>
                    <div className="flex-1 min-w-0">
                        {loading ? (
                            ['structure', 'partners', 'honor', 'video'].includes(activeTab) ? (
                                <GridSkeleton count={6} cols={activeTab === 'partners' ? 4 : 2} />
                            ) : (
                                <ArticleDetailSkeleton />
                            )
                        ) : (
                            <div className="animate-fade-in-up">{renderContent()}</div>
                        )}
                    </div>
                </div>
            </div>
        </WebsiteLayout>
    );
}
