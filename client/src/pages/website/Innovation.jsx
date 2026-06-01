import { Link } from 'react-router-dom';
import { ChevronRight, Zap, Target, BarChart2, Award, Users, Globe, ChevronRight as ArrowRight, Microscope, CloudRain, Activity, Layers, Cpu, Database } from 'lucide-react';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import { ArticleDetailSkeleton } from '../../components/website/WebsiteSkeleton';
import { useState, useEffect } from 'react';
import { websiteAPI } from '../../services/api';

export default function WebsiteInnovation() {
    const [dynamicContent, setDynamicContent] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadContent = async () => {
            const sections = ['innovation-platform', 'innovation-achievement', 'innovation-team'];
            const contentMap = {};

            await Promise.all(sections.map(async (slug) => {
                try {
                    const res = await websiteAPI.getPage(slug);
                    if (res.data && res.data.content) {
                        contentMap[slug] = res.data.content;
                    }
                } catch (e) { }
            }));

            // Fetch Areas
            try {
                const res = await websiteAPI.getPage('innovation-areas');
                if (res.data && res.data.content) {
                    contentMap['areas'] = JSON.parse(res.data.content);
                }
            } catch (e) { }

            setDynamicContent(contentMap);
            setLoading(false);
        };
        loadContent();
    }, []);

    // Helper for icons
    const IconResolver = ({ icon, className }) => {
        if (typeof icon === 'string') {
            const Icons = { ChevronRight, Zap, Target, BarChart2, Award, Users, Globe, ArrowRight, Microscope, CloudRain, Activity, Layers, Cpu, Database };
            const Comp = Icons[icon] || Zap;
            return <Comp className={className} size={32} />;
        }
        const Comp = icon;
        return <Comp className={className} size={32} />;
    };

    const defaultResearchAreas = [
        { icon: CloudRain, title: '大气环境化学', desc: '研究大气污染物的来源、转化及归趋机制', color: 'from-cyan-500 to-blue-500' },
        { icon: Activity, title: '机动车排放控制', desc: '先进发动机燃烧与排放控制技术研究', color: 'from-indigo-500 to-purple-500' },
        { icon: Layers, title: '环境监测技术', desc: '新型环境监测仪器设备的研发与应用', color: 'from-emerald-500 to-teal-500' },
        { icon: Database, title: '大数据应用', desc: '基于大数据的环境质量预报预警模型研究', color: 'from-orange-500 to-red-500' },
    ];

    const displayAreas = dynamicContent['areas'] && dynamicContent['areas'].length > 0 ? dynamicContent['areas'] : defaultResearchAreas;

    const smogChamberFeatures = [
        { icon: Target, title: '精准模拟', desc: '精确模拟光照、温度、湿度等大气环境条件' },
        { icon: BarChart2, title: '在线监测', desc: '配备高分辨质谱等先进仪器，实时监测反应过程' },
        { icon: Zap, title: '快速反应', desc: '研究大气光化学反应动力学机制' },
        { icon: Globe, title: '广泛应用', desc: '支撑大气污染成因分析与控制决策' },
    ];

    return (
        <WebsiteLayout>
            {/* 页面头部 */}
            {/* 页面头部 */}
            <HeroSection
                title="技术驱动未来"
                subtitle="坚持创新驱动发展战略，聚焦机动车排放控制与大气环境治理前沿技术，打造行业领先的科研创新平台。"
                backgroundImage="https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=1600"
                breadcrumbs={[{ label: '科技创新' }]}
            />

            {loading ? (
                <section className="py-24 bg-white overflow-hidden">
                    <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                        <ArticleDetailSkeleton />
                    </div>
                </section>
            ) : dynamicContent['innovation-platform'] ? (
                <section className="py-24 bg-white overflow-hidden">
                    <div className="max-w-[1440px] mx-auto px-4 md:px-8 prose prose-lg max-w-none text-slate-600" dangerouslySetInnerHTML={{ __html: dynamicContent['innovation-platform'] }} />
                </section>
            ) : (
                <section className="py-24 bg-white overflow-hidden">
                    <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                        <div className="flex flex-col lg:flex-row items-center gap-16">
                            {/* Text Content */}
                            <div className="lg:w-1/2">
                                <h2 className="text-4xl font-bold text-slate-900 mb-6">光化学烟雾箱实验室</h2>
                                <div className="w-20 h-1.5 bg-cyan-500 rounded-full mb-8"></div>
                                <p className="text-slate-600 text-lg leading-relaxed mb-8">
                                    拥有国内领先的大型光化学烟雾箱模拟实验平台，可精细模拟不同环境条件下的大气光化学反应过程，深入解析大气复合污染成因。
                                </p>

                                <div className="grid sm:grid-cols-2 gap-4">
                                    {smogChamberFeatures.map((feature, index) => (
                                        <div key={index} className="flex items-start gap-4 p-4 rounded-xl hover:bg-slate-50 transition-colors group">
                                            <div className="w-12 h-12 bg-cyan-50 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-cyan-500 transition-colors">
                                                <feature.icon className="text-cyan-600 group-hover:text-white transition-colors" size={24} />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-slate-900 mb-1">{feature.title}</h4>
                                                <p className="text-sm text-slate-500">{feature.desc}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Visual Representation */}
                            <div className="lg:w-1/2 relative">
                                {/* Abstract decoration bubbles */}
                                <div className="absolute -top-10 -right-10 w-40 h-40 bg-cyan-300/20 rounded-full blur-3xl"></div>
                                <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-500/20 rounded-full blur-3xl"></div>

                                <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-cyan-100 border border-slate-100">
                                    <img src="https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800" alt="Laboratory" className="w-full h-auto transform hover:scale-105 transition-transform duration-700" />
                                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-8">
                                        <div className="flex items-center gap-4 text-white">
                                            <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center">
                                                <Activity size={24} />
                                            </div>
                                            <div>
                                                <div className="text-xs uppercase tracking-wider text-cyan-300 font-bold">Status</div>
                                                <div className="font-bold">设备运行正常 · 实时监测中</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* 研究领域 - 卡片Grid */}
            <section className="py-24 bg-slate-50">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-3xl font-bold text-slate-900 mb-4">重点研究领域</h2>
                        <p className="text-slate-500">聚焦前沿技术，突破关键瓶颈</p>
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {displayAreas.map((area, index) => (
                            <div key={index} className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all hover:-translate-y-2 border border-slate-100 flex flex-col items-center text-center relative overflow-hidden">
                                <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${area.color} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500`}></div>

                                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${area.color} flex items-center justify-center text-white mb-6 shadow-lg transform group-hover:rotate-12 transition-transform`}>
                                    <IconResolver icon={area.icon} />
                                </div>
                                <h3 className="text-xl font-bold text-slate-800 mb-3">{area.title}</h3>
                                <p className="text-slate-500 text-sm leading-relaxed mb-6">{area.desc}</p>

                                <Link to="#" className="mt-auto text-sm font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-700 flex items-center gap-1 group-hover:gap-2 transition-all">
                                    了解更多 <ArrowRight size={14} className="text-slate-700" />
                                </Link>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* 远程监控系统 - Dark Tech Theme */}
            <section className="py-24 bg-slate-900 text-white relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1518770660439-4636190af475?w=1600')] bg-cover bg-center opacity-10"></div>
                <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-transparent to-slate-900"></div>

                <div className="max-w-[1440px] mx-auto px-4 md:px-8 relative z-10">
                    <div className="grid lg:grid-cols-2 gap-16 items-center">
                        <div className="order-2 lg:order-1 relative">
                            <div className="absolute -inset-4 bg-cyan-500/20 blur-3xl rounded-full"></div>
                            <img
                                src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800"
                                alt="Dashboard"
                                className="relative w-full rounded-xl shadow-2xl border border-slate-700 bg-slate-800"
                            />
                            {/* Floating Stats */}
                            <div className="absolute top-8 -right-8 bg-slate-800/90 backdrop-blur border border-slate-700 p-4 rounded-xl shadow-xl hidden md:block animate-float">
                                <div className="text-xs text-slate-400 mb-1">在线车辆</div>
                                <div className="text-2xl font-bold text-cyan-400">12,458</div>
                            </div>
                        </div>

                        <div className="order-1 lg:order-2">
                            <h2 className="text-3xl md:text-4xl font-bold mb-6">重型车远程排放监控系统</h2>
                            <p className="text-slate-400 text-lg mb-8 leading-relaxed">
                                基于物联网和大数据技术，自主研发重型车远程排放监控平台，实现对车辆排放状况的实时监控、超标报警与数据分析。
                            </p>
                            <div className="space-y-6">
                                {[
                                    { title: '实时监控', desc: '秒级数据采集与传输，实时掌握车辆运行状态' },
                                    { title: '超标报警', desc: '智能研判排放异常，自动推送报警信息' },
                                    { title: '大数据分析', desc: '多维度数据挖掘，为环保监管提供决策支持' }
                                ].map((item, i) => (
                                    <div key={i} className="flex gap-4 border-l-2 border-slate-700 pl-6 hover:border-cyan-500 transition-colors">
                                        <div>
                                            <h4 className="text-xl font-bold text-white mb-1">{item.title}</h4>
                                            <p className="text-slate-400 text-sm">{item.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {dynamicContent['innovation-achievement'] ? (
                <section className="py-20 bg-white">
                    <div className="max-w-[1440px] mx-auto px-4 md:px-8 prose prose-lg max-w-none text-slate-600" dangerouslySetInnerHTML={{ __html: dynamicContent['innovation-achievement'] }} />
                </section>
            ) : (
                <section className="py-20 bg-white">
                    <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                            {[
                                { num: '50+', label: '发明专利', color: 'text-blue-600' },
                                { num: '20+', label: '软件著作权', color: 'text-cyan-500' },
                                { num: '10+', label: '制定标准', color: 'text-purple-600' },
                                { num: '5', label: '省级科技进步奖', color: 'text-orange-500' }
                            ].map((stat, i) => (
                                <div key={i} className="text-center p-6 rounded-2xl hover:bg-slate-50 transition-colors">
                                    <div className={`text-5xl font-bold mb-2 ${stat.color}`}>{stat.num}</div>
                                    <div className="text-slate-500 font-medium">{stat.label}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {dynamicContent['innovation-team'] && (
                <section className="py-20 bg-slate-50">
                    <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                        <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">科研团队</h2>
                        <div className="prose prose-lg max-w-none text-slate-600" dangerouslySetInnerHTML={{ __html: dynamicContent['innovation-team'] }} />
                    </div>
                </section>
            )}

            {/* 合作伙伴 - Logo Wall */}
            <section className="py-20 bg-slate-50 border-t border-slate-100">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8 text-center">
                    <h3 className="text-slate-400 font-bold uppercase tracking-widest text-sm mb-12">Trusted Research Partners</h3>
                    <div className="flex flex-wrap justify-center gap-12 opacity-60 grayscale hover:grayscale-0 transition-all duration-500">
                        {/* Placeholder logos - using text for now, but styled like logos */}
                        {['清华大学', '中国科学院', '中国环科院', '环境部机动车中心', '四川大学'].map((partner, i) => (
                            <div key={i} className="text-xl font-black text-slate-800 flex items-center gap-2">
                                <div className="w-8 h-8 bg-slate-300 rounded-full"></div>
                                {partner}
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </WebsiteLayout>
    );
}
