import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar } from 'lucide-react';
import SectionTitle from '../ui/SectionTitle';
import { HomeNewsSkeleton } from '../WebsiteSkeleton';

export default function HomeNews({ news, loading }) {
    const [currentNewsSlide, setCurrentNewsSlide] = useState(0);

    if (loading) return <HomeNewsSkeleton />;
    if (!news || news.length === 0) return null;

    return (
        <section className="py-12 bg-white">
            <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                <div className="relative flex items-center justify-between">
                    <SectionTitle
                        tag="News"
                        title="新闻资讯中心"
                        align="left"
                        italic
                        decorativeLine
                    />
                    <Link to="/website/news" className="text-slate-500 hover:text-blue-600 font-bold text-sm flex items-center gap-1 transition-colors px-4">
                        查看更多 <ArrowRight size={16} />
                    </Link>
                </div>

                <div className="flex flex-col lg:flex-row gap-8 h-[450px]">
                    {/* Left Slide (65%) */}
                    <div className="lg:w-[50%] h-full relative rounded-3xl overflow-hidden shadow-lg group">
                        {news.slice(0, 4).map((item, idx) => (
                            <div
                                key={item.id}
                                className={`absolute inset-0 transition-all duration-700 ease-in-out ${idx === currentNewsSlide ? 'opacity-100 z-10 scale-100' : 'opacity-0 z-0 scale-105'}`}
                            >
                                <img src={item.image} alt={item.title} className="w-full h-full object-cover" loading="lazy" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                                <div className="absolute bottom-0 left-0 p-8 md:p-12 max-w-3xl">
                                    <div className="flex items-center gap-3 mb-3">
                                        <span className="px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded-md">{item.categoryLabel}</span>
                                        <span className="text-slate-300 text-sm font-mono flex items-center gap-1"><Calendar size={12} /> {item.date}</span>
                                    </div>
                                    <Link to={`/website/news/${item.id}`}>
                                        <h3 className="text-2xl md:text-4xl font-black text-white mb-3 hover:text-blue-300 transition-colors leading-tight">{item.title}</h3>
                                    </Link>
                                    <p className="text-slate-300 line-clamp-2 md:text-lg">{item.summary}</p>
                                </div>
                            </div>
                        ))}
                        {/* Slide Indicators */}
                        <div className="absolute bottom-8 right-8 z-20 flex gap-2">
                            {news.slice(0, 4).map((_, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setCurrentNewsSlide(idx)}
                                    className={`w-2.5 h-2.5 rounded-full transition-all ${idx === currentNewsSlide ? 'bg-blue-600 w-8' : 'bg-white/50 hover:bg-white'}`}
                                />
                            ))}
                        </div>
                    </div>

                    {/* Right List (35%) */}
                    <div className="lg:w-[50%] h-full">
                        <div className="h-full bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-100/60 p-8 flex flex-col justify-between divide-y divide-dashed divide-slate-100">
                            {news.slice(4, 9).map((item) => (
                                <Link
                                    to={`/website/news/${item.id}`}
                                    key={item.id}
                                    className="group w-full py-3 first:pt-0 last:pb-0 block"
                                >
                                    <div className="flex items-start justify-between gap-4 mb-2">
                                        <h4 className="font-bold text-lg text-slate-800 line-clamp-1 group-hover:text-blue-600 transition-colors flex-1" title={item.title}>
                                            <span className="mr-2 text-blue-600 font-black">·</span>{item.title}
                                        </h4>
                                        <span className="shrink-0 text-sm font-mono text-slate-400 group-hover:text-blue-500 whitespace-nowrap pt-1 transition-colors">
                                            {item.date}
                                        </span>
                                    </div>
                                    <p className="text-sm text-slate-500 line-clamp-1 leading-relaxed group-hover:text-slate-600 pr-12">
                                        {item.summary}
                                    </p>
                                </Link>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
