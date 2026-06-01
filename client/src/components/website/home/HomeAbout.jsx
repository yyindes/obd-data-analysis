import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Microscope, Users, Award, Activity } from 'lucide-react';
import SectionTitle from '../ui/SectionTitle';

export default function HomeAbout() {
    return (
        <section className="py-16 bg-slate-50 relative overflow-hidden">
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 relative z-10">
                <SectionTitle
                    tag="About Us"
                    title="关于我们"
                    align="left"
                    italic
                    decorativeLine
                />

                <div className="flex flex-col lg:flex-row items-center gap-16 lg:gap-24">
                    {/* Left: Content */}
                    <div className="flex-1 space-y-8">
                        <div>
                            <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight mb-6">
                                成都机动车<br className="hidden md:block" />环保技术有限公司
                            </h2>
                            <p className="text-lg text-slate-600 leading-relaxed font-medium">
                                作为西南地区唯一的<strong className="text-blue-600">国家级移动源污染控制重点实验室</strong>，我们致力于打造集检验认证、模拟研发、产业孵化于一体的专业化平台。
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            {[
                                { icon: ShieldCheck, title: "CMA & CNAS", desc: "双重资质认证" },
                                { icon: Microscope, title: "国家级实验室", desc: "重点研发平台" },
                                { icon: Users, title: "专业团队", desc: "硕博占比 60%+" },
                                { icon: Award, title: "行业标杆", desc: "参与多项国标制定" }
                            ].map((item, idx) => (
                                <div key={idx} className="flex items-start gap-4 p-4 rounded-xl bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-100 transition-all group">
                                    <div className="w-12 h-12 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                        <item.icon size={24} strokeWidth={1.5} />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-slate-900 mb-1">{item.title}</h4>
                                        <p className="text-sm text-slate-500">{item.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="pt-4">
                            <Link to="/website/about" className="inline-flex items-center gap-3 px-8 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/20 group">
                                <span className="font-bold tracking-wider">了解更多概况</span>
                                <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                            </Link>
                        </div>
                    </div>

                    {/* Right: Visual Composition */}
                    <div className="flex-1 relative w-full aspect-square lg:aspect-[4/3]">
                        {/* Decorative Background blob */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-blue-100/50 rounded-full blur-3xl -z-10" />

                        {/* Main Image */}
                        <div className="relative w-[90%] h-[90%] rounded-[2.5rem] overflow-hidden shadow-2xl shadow-blue-900/20 z-10 mx-auto">
                            <img src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1200" alt="Headquarters" className="w-full h-full object-cover" loading="lazy" />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/40 to-transparent" />
                        </div>

                        {/* Floating Stat Card 1 */}
                        <div className="absolute -bottom-6 left-4 md:left-0 z-20 bg-white p-6 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 animate-bounce-slow">
                            <div className="flex items-baseline gap-2">
                                <span className="text-4xl font-black text-blue-600">131</span>
                                <span className="text-sm font-bold text-slate-400 uppercase">亩占地</span>
                            </div>
                            <div className="w-full h-1 bg-slate-100 mt-3 rounded-full overflow-hidden">
                                <div className="w-3/4 h-full bg-blue-500 rounded-full" />
                            </div>
                        </div>

                        {/* Floating Stat Card 2 */}
                        <div className="absolute top-8 -right-4 md:right-0 z-20 bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-xl shadow-blue-500/10 border border-white/50">
                            <div className="flex items-center gap-4 mb-3">
                                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                    <Activity size={20} />
                                </div>
                                <div>
                                    <div className="text-2xl font-black text-slate-800">17亿+</div>
                                    <div className="text-xs font-bold text-slate-400">总投资额</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
