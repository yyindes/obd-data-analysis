import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import HeroSection from '../../components/website/ui/HeroSection';
import { Phone, Mail, MapPin, Clock, Send, CheckCircle, ChevronRight, MessageSquare, Briefcase, Building2, Globe, Microscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import { websiteAPI } from '../../services/api';

export default function WebsiteCooperation() {
    const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm();
    const [introContent, setIntroContent] = useState(null);
    const [areas, setAreas] = useState([]);

    useEffect(() => {
        const loadContent = async () => {
            // Load Intro
            try {
                const res = await websiteAPI.getPage('cooperation-intro');
                if (res.data && res.data.content) {
                    setIntroContent(res.data.content);
                }
            } catch (e) { }

            // Load Areas
            try {
                const res = await websiteAPI.getPage('cooperation-areas');
                if (res.data && res.data.content) {
                    setAreas(JSON.parse(res.data.content));
                }
            } catch (e) { }
        };
        loadContent();
    }, []);

    const onSubmit = async (data) => {
        try {
            await websiteAPI.submitMessage({
                name: data.name,
                phone: data.phone,
                company: data.company,
                content: `[${data.type || '未选择类型'}] ${data.message}`, // Combine type and message as content
                captcha: data.captcha
            });
            toast.success('提交成功，我们会尽快与您联系！');
            reset();
        } catch (error) {
            console.error(error);
            toast.error('提交失败，请稍后重试');
        }
    };

    const contactInfo = [
        { icon: Phone, label: '咨询热线', value: '028-12345678', sub: '周一至周五 9:00-17:00', color: 'bg-blue-50 text-blue-600' },
        { icon: Mail, label: '电子邮箱', value: 'business@vecc-sc.com', sub: '通常在1个工作日内回复', color: 'bg-indigo-50 text-indigo-600' },
        { icon: MapPin, label: '公司地址', value: '成都市成华区龙潭工业园', sub: '查看地图导航', color: 'bg-orange-50 text-orange-600' },
    ];

    return (
        <WebsiteLayout>
            {/* 页面头部 */}
            {/* 页面头部 */}
            <HeroSection
                title="携手共赢未来"
                subtitle="我们期待与您在机动车环保领域开展全方位合作，共同推动行业进步。"
                backgroundImage="https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1600"
                breadcrumbs={[{ label: '招商合作' }]}
            />

            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-20 bg-slate-50 min-h-screen">

                {/* 合作领域 Cards - Dynamic or Static */}
                {/* Cooperation Areas Cards - Hero Overlay */}
                <div className="grid md:grid-cols-3 gap-8 mb-16 -mt-32 relative z-10">
                    {(areas.length > 0 ? areas : [
                        { title: '检测业务合作', icon: Briefcase, desc: '委托检测、认证服务、实验室共建', color: 'text-blue-600' },
                        { title: '科研项目合作', icon: Microscope, desc: '联合申报课题、技术攻关、标准制定', color: 'text-cyan-600' },
                        { title: '产学研合作', icon: Building2, desc: '人才培养、实习基地、学术交流', color: 'text-purple-600' }
                    ]).map((area, index) => {
                        // Icon Resolver
                        let IconComponent = Briefcase;
                        if (typeof area.icon === 'string') {
                            const LucideIcons = { Briefcase, Microscope, Building2, Globe, CheckCircle, Clock, MessageSquare, Send, Phone, Mail, MapPin };
                            IconComponent = LucideIcons[area.icon] || Briefcase;
                        } else if (area.icon) {
                            IconComponent = area.icon;
                        }

                        return (
                            <div key={index} className="bg-white p-8 rounded-3xl shadow-xl shadow-slate-200/50 hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 border border-slate-100 group flex flex-col items-center text-center">
                                <div className={`p-4 rounded-2xl bg-slate-50 mb-6 group-hover:scale-110 transition-transform duration-500 ${area.color || 'text-blue-600'}`}>
                                    <IconComponent size={48} strokeWidth={1.5} />
                                </div>
                                <h3 className="text-xl font-bold text-slate-800 mb-4">{area.title}</h3>
                                <p className="text-slate-600 leading-relaxed text-sm mb-6 flex-1">
                                    {area.desc}
                                </p>
                                <div className={`mt-auto w-12 h-1 rounded-full ${area.color ? area.color.replace('text-', 'bg-') : 'bg-blue-600'} opacity-20 group-hover:opacity-100 group-hover:w-24 transition-all duration-500`}></div>
                            </div>
                        );
                    })}
                </div>

                {/* Rich Text Intro Content (if exists) */}
                {introContent && (
                    <div className="mb-24 bg-white p-8 md:p-12 rounded-3xl shadow-sm border border-slate-100 prose prose-lg max-w-none text-slate-600 animate-fade-in-up">
                        <div dangerouslySetInnerHTML={{ __html: introContent }} />
                    </div>
                )}

                <div className="grid lg:grid-cols-2 gap-16">
                    {/* Left: Contact Info & Map */}
                    <div className="space-y-12 flex flex-col h-full">
                        <div>
                            <h2 className="text-3xl font-bold text-slate-900 mb-6">联系方式</h2>
                            <p className="text-slate-500 text-lg mb-8">
                                无论您有任何疑问或合作意向，都欢迎随时与我们联系。
                            </p>

                            <div className="space-y-6">
                                {contactInfo.map((info, i) => (
                                    <div key={i} className="flex items-start gap-4 p-4 bg-white rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${info.color}`}>
                                            <info.icon size={24} />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wide mb-1">{info.label}</h4>
                                            <p className="text-lg font-bold text-slate-900">{info.value}</p>
                                            <p className="text-sm text-slate-500 mt-1">{info.sub}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Map Placeholder */}
                        <div className="bg-slate-200 rounded-2xl overflow-hidden relative border border-slate-300 flex-1 min-h-[16rem]">
                            <div className="absolute inset-0 bg-slate-300 flex items-center justify-center">
                                <div className="text-center">
                                    <MapPin className="mx-auto text-slate-500 mb-2" size={32} />
                                    <p className="text-slate-600 font-bold">Map Component Placeholder</p>
                                    <p className="text-slate-500 text-xs">Interactivate Map API would go here</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Modern Form */}
                    <div className="bg-white p-8 md:p-10 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100">
                        <div className="mb-10">
                            <h2 className="text-2xl font-bold text-slate-900 mb-2">在线留言</h2>
                            <p className="text-slate-500">
                                请填写以下信息，我们的工作人员将在收到后第一时间与您联系。
                            </p>
                        </div>

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                            <div className="grid md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-slate-700">您的姓名 <span className="text-red-500">*</span></label>
                                    <input
                                        type="text"
                                        {...register('name', { required: '请输入您的姓名' })}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all font-medium"
                                        placeholder="怎么称呼您？"
                                    />
                                    {errors.name && <span className="text-red-500 text-xs flex items-center gap-1"><span className="w-1 h-1 bg-red-500 rounded-full"></span>{errors.name.message}</span>}
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-slate-700">联系电话 <span className="text-red-500">*</span></label>
                                    <input
                                        type="tel"
                                        {...register('phone', { required: '请输入联系电话', pattern: { value: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' } })}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all font-medium"
                                        placeholder="您的手机号码"
                                    />
                                    {errors.phone && <span className="text-red-500 text-xs flex items-center gap-1"><span className="w-1 h-1 bg-red-500 rounded-full"></span>{errors.phone.message}</span>}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700">公司/单位名称</label>
                                <div className="relative">
                                    <Building2 className="absolute left-4 top-3.5 text-slate-400" size={18} />
                                    <input
                                        type="text"
                                        {...register('company')}
                                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all font-medium"
                                        placeholder="请输入您的单位名称"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700">合作意向</label>
                                <select
                                    {...register('type')}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all font-medium text-slate-600"
                                >
                                    <option value="">请选择合作类型</option>
                                    <option value="test">委托检测</option>
                                    <option value="research">科研合作</option>
                                    <option value="other">其他事项</option>
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700">留言内容 <span className="text-red-500">*</span></label>
                                <textarea
                                    {...register('message', { required: '请输入留言内容' })}
                                    rows="4"
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all font-medium resize-none"
                                    placeholder="请简要描述您的需求..."
                                ></textarea>
                                {errors.message && <span className="text-red-500 text-xs flex items-center gap-1"><span className="w-1 h-1 bg-red-500 rounded-full"></span>{errors.message.message}</span>}
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700">验证码 <span className="text-red-500">*</span></label>
                                <div className="flex gap-4">
                                    <input
                                        type="text"
                                        {...register('captcha', { required: '请输入验证码' })}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all font-medium uppercase"
                                        placeholder="请输入右侧验证码"
                                    />
                                    <div
                                        className="h-[50px] w-[140px] bg-slate-100 rounded-xl overflow-hidden cursor-pointer border border-slate-200 hover:shadow-md transition-all shrink-0"
                                        onClick={(e) => {
                                            const img = e.currentTarget.querySelector('img');
                                            img.src = `/api/website/captcha?t=${Date.now()}`;
                                        }}
                                        title="点击刷新验证码"
                                    >
                                        <img
                                            src="/api/website/captcha"
                                            alt="验证码"
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                </div>
                                {errors.captcha && <span className="text-red-500 text-xs flex items-center gap-1"><span className="w-1 h-1 bg-red-500 rounded-full"></span>{errors.captcha.message}</span>}
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full bg-slate-900 text-white py-4 rounded-xl font-bold text-lg hover:bg-slate-800 hover:shadow-lg hover:shadow-slate-300 active:transform active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        正在提交...
                                    </>
                                ) : (
                                    <>
                                        <Send size={20} />
                                        发送留言
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </WebsiteLayout>
    );
}
