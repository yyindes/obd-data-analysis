import { useState, useEffect } from 'react';
import { Save, Loader2, Plus, Trash2, ImageIcon, Globe, Sparkles, Building2, Upload, X, GripVertical, Microscope, FlaskConical, Target } from 'lucide-react';
import { websiteAPI, uploadAPI } from '../../../services/api';
import toast from 'react-hot-toast';

/**
 * 首页配置管理
 * 管理核心业务模块和关于我们模块的展示内容
 */
export default function HomeConfigManage() {
    const [activeTab, setActiveTab] = useState('services');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(null);

    // 核心业务模块数据
    const [services, setServices] = useState([]);
    // 关于我们亮点数据
    const [highlights, setHighlights] = useState([]);
    // 统计数据
    const [stats, setStats] = useState([]);

    const tabs = [
        { id: 'services', label: '核心业务', icon: Target },
        { id: 'highlights', label: '亮点展示', icon: Sparkles },
        { id: 'stats', label: '数据统计', icon: Building2 },
    ];

    // 默认模板数据
    const defaultServices = [
        {
            title: '轻型车测试中心',
            desc: '具备国六及以下排放标准的轻型车全项检测能力',
            link: '/website/testing#light',
            image: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800',
            icon: 'Microscope'
        },
        {
            title: '重型车测试中心',
            desc: '拥有国内领先的重型发动机与整车排放测试平台',
            link: '/website/testing#heavy',
            image: 'https://images.unsplash.com/photo-1580983218765-f663bec07b37?w=800',
            icon: 'FlaskConical'
        },
        {
            title: '光化学烟雾箱',
            desc: '西南地区首个大型大气环境模拟研究舱',
            link: '/website/innovation#platform',
            image: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800',
            icon: 'Building2'
        }
    ];

    const defaultHighlights = [
        { icon: 'ShieldCheck', title: 'CMA & CNAS', desc: '双重资质认证' },
        { icon: 'Microscope', title: '国家级实验室', desc: '重点研发平台' },
        { icon: 'Users', title: '专业团队', desc: '硕博占比 60%+' },
        { icon: 'Award', title: '行业标杆', desc: '参与多项国标制定' }
    ];

    const defaultStats = [
        { value: '131', unit: '亩', label: '占地面积' },
        { value: '17', unit: '亿+', label: '总投资额' }
    ];

    useEffect(() => {
        fetchData();
    }, [activeTab]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const slug = `home-${activeTab}`;
            const res = await websiteAPI.getPage(slug);
            if (res.data && res.data.content) {
                try {
                    const parsed = JSON.parse(res.data.content);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        if (activeTab === 'services') setServices(parsed);
                        else if (activeTab === 'highlights') setHighlights(parsed);
                        else if (activeTab === 'stats') setStats(parsed);
                    } else {
                        loadDefaults();
                    }
                } catch {
                    loadDefaults();
                }
            } else {
                loadDefaults();
            }
        } catch {
            loadDefaults();
        } finally {
            setLoading(false);
        }
    };

    const loadDefaults = () => {
        if (activeTab === 'services') setServices(defaultServices);
        else if (activeTab === 'highlights') setHighlights(defaultHighlights);
        else if (activeTab === 'stats') setStats(defaultStats);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const slug = `home-${activeTab}`;
            let dataToSave;
            if (activeTab === 'services') dataToSave = services;
            else if (activeTab === 'highlights') dataToSave = highlights;
            else if (activeTab === 'stats') dataToSave = stats;

            await websiteAPI.savePage(slug, {
                title: `首页${tabs.find(t => t.id === activeTab)?.label}配置`,
                content: JSON.stringify(dataToSave)
            });
            toast.success('保存成功');
        } catch {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const handleImageUpload = async (e, index) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(index);
        try {
            const res = await uploadAPI.uploadFile(file);
            const newServices = [...services];
            newServices[index].image = res.data.url;
            setServices(newServices);
            toast.success('图片上传成功');
        } catch {
            toast.error('上传失败');
        } finally {
            setUploading(null);
        }
    };

    const renderServicesEditor = () => (
        <div className="space-y-6">
            {services.map((item, index) => (
                <div key={index} className="bg-slate-50 p-6 rounded-xl border border-slate-200 relative group">
                    <button
                        onClick={() => setServices(services.filter((_, i) => i !== index))}
                        className="absolute top-3 right-3 p-1.5 bg-white rounded-full text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                    >
                        <Trash2 size={16} />
                    </button>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* 图片 */}
                        <div className="relative">
                            <label className="block text-sm font-bold text-slate-700 mb-2">封面图片</label>
                            <div className="aspect-video bg-slate-200 rounded-lg overflow-hidden relative">
                                {item.image ? (
                                    <img src={item.image} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="flex items-center justify-center h-full text-slate-400">
                                        <ImageIcon size={32} />
                                    </div>
                                )}
                                <label className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 hover:opacity-100 transition-opacity cursor-pointer">
                                    {uploading === index ? (
                                        <Loader2 className="animate-spin text-white" />
                                    ) : (
                                        <Upload className="text-white" />
                                    )}
                                    <input type="file" accept="image/*" className="hidden" onChange={e => handleImageUpload(e, index)} />
                                </label>
                            </div>
                        </div>

                        {/* 文本信息 */}
                        <div className="lg:col-span-2 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">标题</label>
                                    <input
                                        type="text"
                                        value={item.title}
                                        onChange={e => {
                                            const newServices = [...services];
                                            newServices[index].title = e.target.value;
                                            setServices(newServices);
                                        }}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg"
                                        placeholder="业务名称"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">链接地址</label>
                                    <input
                                        type="text"
                                        value={item.link}
                                        onChange={e => {
                                            const newServices = [...services];
                                            newServices[index].link = e.target.value;
                                            setServices(newServices);
                                        }}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg"
                                        placeholder="/website/xxx"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">描述</label>
                                <textarea
                                    value={item.desc}
                                    onChange={e => {
                                        const newServices = [...services];
                                        newServices[index].desc = e.target.value;
                                        setServices(newServices);
                                    }}
                                    rows={2}
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg"
                                    placeholder="简要描述..."
                                />
                            </div>
                        </div>
                    </div>
                </div>
            ))}

            <button
                onClick={() => setServices([...services, { title: '', desc: '', link: '', image: '', icon: 'Target' }])}
                className="w-full py-3 border-2 border-dashed border-blue-200 text-blue-600 rounded-xl hover:bg-blue-50 flex items-center justify-center gap-2 font-bold"
            >
                <Plus size={18} /> 添加业务模块
            </button>
        </div>
    );

    const renderHighlightsEditor = () => (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {highlights.map((item, index) => (
                <div key={index} className="bg-white p-4 rounded-xl border border-slate-200 relative group">
                    <button
                        onClick={() => setHighlights(highlights.filter((_, i) => i !== index))}
                        className="absolute top-2 right-2 p-1 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100"
                    >
                        <X size={14} />
                    </button>
                    <div className="space-y-3">
                        <div>
                            <label className="text-xs font-bold text-slate-500">图标名称</label>
                            <input
                                type="text"
                                value={item.icon}
                                onChange={e => {
                                    const newItems = [...highlights];
                                    newItems[index].icon = e.target.value;
                                    setHighlights(newItems);
                                }}
                                className="w-full px-3 py-1.5 border rounded-lg text-sm"
                                placeholder="ShieldCheck"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500">标题</label>
                            <input
                                type="text"
                                value={item.title}
                                onChange={e => {
                                    const newItems = [...highlights];
                                    newItems[index].title = e.target.value;
                                    setHighlights(newItems);
                                }}
                                className="w-full px-3 py-1.5 border rounded-lg text-sm font-bold"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500">描述</label>
                            <input
                                type="text"
                                value={item.desc}
                                onChange={e => {
                                    const newItems = [...highlights];
                                    newItems[index].desc = e.target.value;
                                    setHighlights(newItems);
                                }}
                                className="w-full px-3 py-1.5 border rounded-lg text-sm"
                            />
                        </div>
                    </div>
                </div>
            ))}
            <button
                onClick={() => setHighlights([...highlights, { icon: 'Star', title: '', desc: '' }])}
                className="h-40 border-2 border-dashed border-blue-200 rounded-xl flex items-center justify-center text-blue-600 hover:bg-blue-50"
            >
                <Plus size={24} />
            </button>
        </div>
    );

    const renderStatsEditor = () => (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stats.map((item, index) => (
                <div key={index} className="bg-white p-5 rounded-xl border border-slate-200 relative group">
                    <button
                        onClick={() => setStats(stats.filter((_, i) => i !== index))}
                        className="absolute top-2 right-2 p-1 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100"
                    >
                        <X size={14} />
                    </button>
                    <div className="grid grid-cols-3 gap-3">
                        <div>
                            <label className="text-xs font-bold text-slate-500">数值</label>
                            <input
                                type="text"
                                value={item.value}
                                onChange={e => {
                                    const newItems = [...stats];
                                    newItems[index].value = e.target.value;
                                    setStats(newItems);
                                }}
                                className="w-full px-3 py-2 border rounded-lg text-2xl font-black text-blue-600 text-center"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500">单位</label>
                            <input
                                type="text"
                                value={item.unit}
                                onChange={e => {
                                    const newItems = [...stats];
                                    newItems[index].unit = e.target.value;
                                    setStats(newItems);
                                }}
                                className="w-full px-3 py-2 border rounded-lg text-center"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500">标签</label>
                            <input
                                type="text"
                                value={item.label}
                                onChange={e => {
                                    const newItems = [...stats];
                                    newItems[index].label = e.target.value;
                                    setStats(newItems);
                                }}
                                className="w-full px-3 py-2 border rounded-lg text-center"
                            />
                        </div>
                    </div>
                </div>
            ))}
            <button
                onClick={() => setStats([...stats, { value: '', unit: '', label: '' }])}
                className="h-24 border-2 border-dashed border-blue-200 rounded-xl flex items-center justify-center text-blue-600 hover:bg-blue-50"
            >
                <Plus size={24} />
            </button>
        </div>
    );

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <Globe className="text-blue-600" />
                        首页配置管理
                    </h1>
                    <p className="text-slate-500">管理官网首页核心业务模块和亮点展示</p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-70"
                >
                    {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    保存配置
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-6 bg-slate-100 p-1.5 rounded-xl w-fit">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all ${activeTab === tab.id
                                ? 'bg-white text-blue-600 shadow-sm'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                    >
                        <tab.icon size={18} />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                {loading ? (
                    <div className="flex justify-center py-12">
                        <Loader2 className="animate-spin text-blue-600" size={32} />
                    </div>
                ) : (
                    <>
                        {activeTab === 'services' && renderServicesEditor()}
                        {activeTab === 'highlights' && renderHighlightsEditor()}
                        {activeTab === 'stats' && renderStatsEditor()}
                    </>
                )}
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-xl border border-blue-100">
                <p className="text-sm text-blue-700">
                    <strong>提示：</strong>保存后需刷新官网首页查看效果。如需恢复默认配置，可清空数据后保存，系统将自动使用默认模板。
                </p>
            </div>
        </div>
    );
}
