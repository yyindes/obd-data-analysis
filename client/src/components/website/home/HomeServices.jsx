import { Link } from 'react-router-dom';
import { ArrowRight, Microscope, FlaskConical, Building2 } from 'lucide-react';
import SectionTitle from '../ui/SectionTitle';
import { GridSkeleton } from '../WebsiteSkeleton';

export default function HomeServices({ services, loading }) {
    // Icon Mapping
    const iconMap = { Microscope, FlaskConical, Building2 };

    if (loading) {
        return (
            <section className="py-12 bg-slate-50 relative overflow-hidden">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                    <SectionTitle
                        tag="Business"
                        title="核心业务体系"
                        align="left"
                        italic
                        decorativeLine
                    />
                    <GridSkeleton count={3} cols={3} />
                </div>
            </section>
        );
    }
    if (!services || services.length === 0) return null;

    return (
        <section className="py-12 bg-slate-50 relative overflow-hidden">
            {/* Background Tech Elements */}
            <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-200 to-transparent" />
            <div className="absolute top-20 left-10 w-64 h-64 bg-blue-100/50 rounded-full blur-3xl -z-10" />
            <div className="absolute bottom-20 right-10 w-96 h-96 bg-emerald-50/50 rounded-full blur-3xl -z-10" />

            <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                <SectionTitle
                    tag="Business"
                    title="核心业务体系"
                    align="left"
                    italic
                    decorativeLine
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {services.map((service, index) => (
                        <Link
                            key={index}
                            to={service.link}
                            className="group relative bg-white rounded-[2rem] overflow-hidden shadow-xl shadow-slate-200/50 hover:shadow-2xl hover:shadow-blue-900/10 transition-all duration-500 hover:-translate-y-2 flex flex-col"
                        >
                            {/* Upper Image Area */}
                            <div className="relative h-64 overflow-hidden">
                                <div className="absolute inset-0 bg-blue-900/10 group-hover:bg-transparent transition-colors z-10" />
                                <img
                                    src={service.image}
                                    alt={service.title}
                                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                                    loading="lazy"
                                />
                                {/* Tech Overlay */}
                                <div className="absolute inset-0 bg-gradient-to-t from-blue-900/60 to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />

                                {/* Floating Icon */}
                                {(() => {
                                    const IconComponent = iconMap[service.icon] || Microscope;
                                    return (
                                        <div className={`absolute -bottom-8 right-8 w-16 h-16 bg-white rounded-2xl shadow-lg flex items-center justify-center z-20 group-hover:scale-110 transition-transform duration-500 text-blue-600`}>
                                            <IconComponent size={32} strokeWidth={1.5} />
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Lower Content Area */}
                            <div className="p-8 pt-12 flex-1 flex flex-col relative">
                                {/* Index Watermark */}
                                <div className="absolute top-4 left-8 text-8xl font-black text-slate-50 -z-0 select-none group-hover:text-blue-50 transition-colors">
                                    0{index + 1}
                                </div>

                                <div className="relative z-10">
                                    <h3 className="text-2xl font-black text-slate-800 mb-4 group-hover:text-blue-600 transition-colors">{service.title}</h3>
                                    <p className="text-slate-500 leading-relaxed mb-8 min-h-[48px]">
                                        {service.desc}
                                    </p>

                                    <div className="mt-4 inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl group-hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/20">
                                        <span className="font-bold tracking-wider">探索服务</span>
                                        <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                    </div>
                                </div>
                            </div>

                            {/* Bottom Accent Border */}
                            <div className={`absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r ${service.color} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left`} />
                        </Link>
                    ))}
                </div>
            </div>
        </section>
    );
}
