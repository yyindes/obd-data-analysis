import { useState, useEffect } from 'react';
import { Image, Save, Loader2, Upload, Link as LinkIcon, Type, FileText, Eye } from 'lucide-react';
import { websiteAPI } from '../../services/api';
import toast from 'react-hot-toast';

/**
 * 页面头部配置组件
 * 用于在后台管理页面配置各栏目页的头部信息（背景图、标题、描述）
 * 
 * @param {string} pageName - 页面标识，如 'about', 'news', 'party' 等
 * @param {string} pageLabel - 页面显示名称，如 '关于我们', '新闻中心' 等
 */
export default function PageHeaderConfig({ pageName, pageLabel }) {
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [config, setConfig] = useState({
        backgroundImage: '',
        title: pageLabel || '',
        subtitle: '',
        breadcrumbLabel: pageLabel || ''
    });

    // 预设背景图选项
    const presetImages = [
        { url: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600', label: '办公楼' },
        { url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1600', label: '现代建筑' },
        { url: 'https://images.unsplash.com/photo-1560472355-536de3962603?w=1600', label: '会议室' },
        { url: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=1600', label: '实验室' },
        { url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=1600', label: '科技感' },
        { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=1600', label: '商务' },
        { url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=1600', label: '团队协作' },
        { url: 'https://images.unsplash.com/photo-1593642531955-b62e17bdaa9c?w=1600', label: '环保科技' },
    ];

    useEffect(() => {
        fetchConfig();
    }, [pageName]);

    const fetchConfig = async () => {
        setLoading(true);
        try {
            const res = await websiteAPI.getPage(`page-header-${pageName}`);
            if (res.data && res.data.content) {
                try {
                    const parsed = JSON.parse(res.data.content);
                    setConfig({
                        backgroundImage: parsed.backgroundImage || '',
                        title: parsed.title || pageLabel || '',
                        subtitle: parsed.subtitle || '',
                        breadcrumbLabel: parsed.breadcrumbLabel || pageLabel || ''
                    });
                } catch (e) {
                    console.warn('解析头部配置失败');
                }
            }
        } catch (error) {
            // 404 使用默认值
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await websiteAPI.savePage(`page-header-${pageName}`, {
                title: `${pageLabel} - 页面头部配置`,
                content: JSON.stringify(config)
            });
            toast.success('头部配置保存成功');
        } catch (error) {
            console.error(error);
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-blue-600" size={24} />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* 预览区域 */}
            <div className="relative h-48 rounded-2xl overflow-hidden bg-blue-900">
                {config.backgroundImage && (
                    <img
                        src={config.backgroundImage}
                        alt="背景预览"
                        className="absolute inset-0 w-full h-full object-cover"
                    />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-blue-900/90 via-blue-900/70 to-blue-800/60" />
                <div className="absolute inset-0 flex items-center px-8">
                    <div className="text-white">
                        <div className="flex items-center gap-2 text-blue-200 text-sm mb-3">
                            <span>首页</span>
                            <span>/</span>
                            <span className="text-white">{config.breadcrumbLabel || pageLabel}</span>
                        </div>
                        <h1 className="text-3xl font-bold mb-2">{config.title || pageLabel}</h1>
                        {config.subtitle && (
                            <p className="text-blue-100 text-sm opacity-90">{config.subtitle}</p>
                        )}
                    </div>
                </div>
                <div className="absolute top-4 right-4 px-3 py-1.5 bg-white/10 backdrop-blur-sm rounded-full text-white text-xs flex items-center gap-2">
                    <Eye size={14} />
                    预览效果
                </div>
            </div>

            {/* 配置表单 */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
                {/* 背景图片 */}
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-3 flex items-center gap-2">
                        <Image size={16} className="text-slate-400" />
                        背景图片
                    </label>

                    {/* 自定义URL输入 */}
                    <div className="flex gap-3 mb-4">
                        <div className="flex-1 relative">
                            <LinkIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={config.backgroundImage}
                                onChange={e => setConfig({ ...config, backgroundImage: e.target.value })}
                                placeholder="输入图片URL或从下方选择预设图片"
                                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        <button
                            onClick={() => setConfig({ ...config, backgroundImage: '' })}
                            className="px-4 py-2 text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        >
                            清空
                        </button>
                    </div>

                    {/* 预设图片选择 */}
                    <div className="grid grid-cols-4 gap-3">
                        {presetImages.map((img, idx) => (
                            <button
                                key={idx}
                                onClick={() => setConfig({ ...config, backgroundImage: img.url })}
                                className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all group ${config.backgroundImage === img.url
                                        ? 'border-blue-500 ring-2 ring-blue-200'
                                        : 'border-slate-200 hover:border-blue-300'
                                    }`}
                            >
                                <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <span className="text-white text-xs font-medium">{img.label}</span>
                                </div>
                                {config.backgroundImage === img.url && (
                                    <div className="absolute top-1 right-1 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {/* 标题和描述 */}
                <div className="grid grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                            <Type size={16} className="text-slate-400" />
                            页面标题
                        </label>
                        <input
                            type="text"
                            value={config.title}
                            onChange={e => setConfig({ ...config, title: e.target.value })}
                            placeholder={pageLabel}
                            className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                            <FileText size={16} className="text-slate-400" />
                            面包屑文字
                        </label>
                        <input
                            type="text"
                            value={config.breadcrumbLabel}
                            onChange={e => setConfig({ ...config, breadcrumbLabel: e.target.value })}
                            placeholder={pageLabel}
                            className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                        <FileText size={16} className="text-slate-400" />
                        副标题/描述（可选）
                    </label>
                    <textarea
                        value={config.subtitle}
                        onChange={e => setConfig({ ...config, subtitle: e.target.value })}
                        placeholder="输入页面副标题或简短描述..."
                        rows={2}
                        className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                </div>

                {/* 保存按钮 */}
                <div className="flex justify-end pt-4 border-t border-slate-100">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-70"
                    >
                        {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                        保存头部配置
                    </button>
                </div>
            </div>
        </div>
    );
}
