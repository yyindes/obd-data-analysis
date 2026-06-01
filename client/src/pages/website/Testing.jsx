import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Microscope, FlaskConical, Gauge, CheckCircle, Award, Shield, Zap, Clock, Users, ArrowRight } from 'lucide-react';

import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import SectionTitle from '../../components/website/ui/SectionTitle';
import GlassCard from '../../components/website/ui/GlassCard';
import FeatureGrid from '../../components/website/ui/FeatureGrid';
import { ArticleDetailSkeleton } from '../../components/website/WebsiteSkeleton';
import { websiteAPI } from '../../services/api';

export default function WebsiteTesting() {
    const [content, setContent] = useState({});
    const [loading, setLoading] = useState(true);

    // Data Mapping for UI
    const defaultLabs = [
        {
            title: '轻型整车试验室',
            desc: '配备先进的底盘测功机和排放分析系统，可进行轻型汽车全项目排放测试。',
            specs: ['底盘测功机：4WD', '排放分析仪：HORIBA MEXA系列', '测试标准：国六a/b'],
            image: 'https://images.unsplash.com/photo-1581093458791-9f3c3ac7f1be?w=600'
        },
        {
            title: '密闭蒸发试验室',
            desc: '专业进行汽车燃油蒸发排放测试，符合国六标准要求。',
            specs: ['容积：30m³', '温度控制精度：±0.5℃', '测试标准：GB18352.6'],
            image: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=600'
        },
        {
            title: '发动机试验室',
            desc: '重型柴油发动机排放检测与研发，配备AVL发动机测试台架。',
            specs: ['测功机功率：500kW', '排放分析：AVL AMA i60', '测试标准：国六'],
            image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600'
        },
        {
            title: '重型整车试验室',
            desc: '专业进行重型商用车整车排放检测与认证。',
            specs: ['PEMS设备：HORIBA OBS-ONE', '测试道路：符合国标要求', '监控平台：自主研发'],
            image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600'
        }
    ];

    const defaultEquipment = ['底盘测功机 48 inches', '全流稀释取样系统', '五组分排放分析仪', '颗粒物计数器(PN)', 'HORIBA OBS-ONE', '环境模拟舱'].map(name => ({ name, desc: 'Professional Equipment' }));

    const qualifications = [
        { icon: Award, title: 'CNAS认可实验室', desc: '中国合格评定国家认可委员会认可' },
        { icon: Shield, title: 'CMA资质认定', desc: '检验检测机构资质认定证书' },
        { icon: Gauge, title: '环保部认证', desc: '机动车排放检验机构资质' },
        { icon: Zap, title: '高新技术企业', desc: '国家高新技术企业认定' },
    ];

    useEffect(() => {
        const load = async () => {
            const slugs = ['testing-scope', 'testing-equipment', 'testing-standard'];
            const map = {};
            await Promise.all(slugs.map(async (slug) => {
                try {
                    const res = await websiteAPI.getPage(slug);
                    if (res.data?.content) {
                        try {
                            // Defensive parsing until backend fully handles it
                            map[slug] = typeof res.data.content === 'string' ? JSON.parse(res.data.content) : res.data.content;
                        } catch {
                            map[slug] = res.data.content; // Fallback to raw string (rich text)
                        }
                    }
                } catch (e) { }
            }));
            setContent(map);
            setLoading(false);
        };
        load();
    }, []);

    // Get Data safely
    const getList = (slug, fallback) => {
        const data = content[slug];
        if (Array.isArray(data) && data.length > 0) return data;
        return fallback;
    };

    const isRichText = (slug) => {
        const data = content[slug];
        return typeof data === 'string' && data.length > 0 && data !== '[]';
    };

    return (
        <WebsiteLayout>
            <HeroSection
                title="检验检测服务"
                subtitle="依托国家级重点实验室，提供全类别、全流程的机动车排放检测与认证服务。"
                backgroundImage="https://images.unsplash.com/photo-1581093458791-9f3c3ac7f1be?w=1600"
                breadcrumbs={[{ label: '检验检测' }]}
            />

            {/* Scope Section */}
            <section className="py-20 bg-white">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                    <SectionTitle
                        title="核心检测能力"
                        subtitle="Our Capabilities"
                    />

                    {loading ? (
                        <ArticleDetailSkeleton />
                    ) : isRichText('testing-scope') ? (
                        <div className="prose prose-lg max-w-none mx-auto" dangerouslySetInnerHTML={{ __html: content['testing-scope'] }} />
                    ) : (
                        <FeatureGrid
                            columns={2}
                            items={getList('testing-scope', defaultLabs)}
                            renderItem={(lab, i) => (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.1 }}
                                    className="group rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-500 bg-white border border-gray-100"
                                >
                                    <div className="h-64 relative overflow-hidden">
                                        <img src={lab.image || defaultLabs[0].image} alt={lab.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                                        <div className="absolute bottom-6 left-6 text-white">
                                            <h3 className="text-2xl font-bold mb-1">{lab.title}</h3>
                                            <p className="text-blue-200 text-sm">Laboratory & Testing</p>
                                        </div>
                                    </div>
                                    <div className="p-8">
                                        <p className="text-gray-600 mb-6 leading-relaxed h-12 line-clamp-2">{lab.desc}</p>
                                        <div className="space-y-2">
                                            {lab.specs && lab.specs.slice(0, 3).map((spec, idx) => (
                                                <div key={idx} className="flex items-center gap-2 text-sm text-gray-500">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                                    {spec}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        />
                    )}
                </div>
            </section>

            {/* Equipment Section */}
            <section className="py-20 bg-slate-50">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                    <SectionTitle title="先进设备展示" subtitle="Professional Equipment" />

                    {isRichText('testing-equipment') ? (
                        <div className="prose prose-lg max-w-none mx-auto" dangerouslySetInnerHTML={{ __html: content['testing-equipment'] }} />
                    ) : (
                        <FeatureGrid
                            items={getList('testing-equipment', defaultEquipment)}
                            renderItem={(item, i) => (
                                <GlassCard key={i} delay={i} className="flex items-start gap-4">
                                    <div className="mt-1 p-3 bg-blue-50 text-blue-600 rounded-xl">
                                        <Gauge size={24} />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-gray-800 text-lg mb-1">{item.name || item}</h4>
                                        <p className="text-gray-400 text-sm">{item.desc || 'High Precision Tool'}</p>
                                    </div>
                                </GlassCard>
                            )}
                        />
                    )}
                </div>
            </section>

            {/* Qualifications Section */}
            <section className="py-24 bg-gradient-to-br from-slate-900 to-blue-900 text-white relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
                <div className="max-w-[1440px] mx-auto px-4 md:px-8 relative z-10">
                    <SectionTitle title="资质与标准" subtitle="Qualifications" light />

                    <FeatureGrid
                        columns={4}
                        items={qualifications}
                        renderItem={(qual, i) => {
                            const Icon = qual.icon;
                            return (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    whileInView={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: i * 0.1 }}
                                    className="bg-white/5 backdrop-blur-sm p-8 rounded-2xl border border-white/10 text-center hover:bg-white/10 transition-colors"
                                >
                                    <div className="w-16 h-16 mx-auto mb-6 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-2xl flex items-center justify-center text-blue-300">
                                        <Icon size={32} />
                                    </div>
                                    <h4 className="font-bold text-lg mb-2">{qual.title}</h4>
                                    <p className="text-sm text-blue-200/60">{qual.desc}</p>
                                </motion.div>
                            );
                        }}
                    />
                </div>
            </section>

            {/* CTA */}
            <section className="py-20 text-center">
                <div className="max-w-3xl mx-auto px-4">
                    <h2 className="text-3xl font-bold mb-6">需要检测服务？</h2>
                    <p className="text-gray-600 mb-8 text-lg">我们的专业团队随时为您提供咨询和服务。</p>
                    <div className="flex justify-center gap-4">
                        <Link to="/website/cooperation" className="px-8 py-3 bg-blue-600 text-white rounded-full font-bold hover:bg-blue-700 transition-colors flex items-center gap-2">
                            立即预约 <ArrowRight size={18} />
                        </Link>
                        <button className="px-8 py-3 border border-gray-300 rounded-full font-bold hover:bg-gray-50 transition-colors">
                            下载服务指南
                        </button>
                    </div>
                </div>
            </section>
        </WebsiteLayout>
    );
}
