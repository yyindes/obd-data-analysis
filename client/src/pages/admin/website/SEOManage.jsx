import { useState, useEffect } from 'react';
import { Save, Loader2, Globe, Search, FileText, Sparkles, Plus, Trash2 } from 'lucide-react';
import { websiteAPI } from '../../../services/api';
import toast from 'react-hot-toast';

/**
 * SEO设置管理
 * 管理各页面的SEO Meta信息
 */
export default function SEOManage() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [seoData, setSeoData] = useState([]);

    // 预定义的页面列表
    const defaultPages = [
        { slug: 'home', name: '首页', path: '/website' },
        { slug: 'about', name: '关于我们', path: '/website/about' },
        { slug: 'news', name: '新闻中心', path: '/website/news' },
        { slug: 'testing', name: '检验检测', path: '/website/testing' },
        { slug: 'innovation', name: '科技创新', path: '/website/innovation' },
        { slug: 'disclosure', name: '信息公示', path: '/website/disclosure' },
        { slug: 'party', name: '党建引领', path: '/website/party' },
        { slug: 'cooperation', name: '招商合作', path: '/website/cooperation' },
    ];

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getPage('seo-settings');
            if (res.data && res.data.content) {
                try {
                    const parsed = JSON.parse(res.data.content);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        setSeoData(parsed);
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
        setSeoData(defaultPages.map(p => ({
            slug: p.slug,
            name: p.name,
            path: p.path,
            title: `${p.name} - 成都机动车环保技术有限公司`,
            description: '',
            keywords: ''
        })));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await websiteAPI.savePage('seo-settings', {
                title: 'SEO设置',
                content: JSON.stringify(seoData)
            });
            toast.success('SEO设置保存成功');
        } catch {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const updateField = (index, field, value) => {
        const newData = [...seoData];
        newData[index][field] = value;
        setSeoData(newData);
    };

    return (
        <div className="p-6 max-w-5xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <Search className="text-green-600" />
                        SEO设置
                    </h1>
                    <p className="text-slate-500">管理各页面的搜索引擎优化信息</p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-2.5 bg-green-600 text-white rounded-xl hover:bg-green-700 disabled:opacity-70"
                >
                    {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    保存设置
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="animate-spin text-green-600" size={32} />
                </div>
            ) : (
                <div className="space-y-4">
                    {seoData.map((page, index) => (
                        <div key={page.slug} className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="p-2 bg-green-50 text-green-600 rounded-lg">
                                    <Globe size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800">{page.name}</h3>
                                    <p className="text-xs text-slate-400">{page.path}</p>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 mb-1">页面标题 (title)</label>
                                    <input
                                        type="text"
                                        value={page.title}
                                        onChange={(e) => updateField(index, 'title', e.target.value)}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
                                        placeholder="页面标题"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 mb-1">页面描述 (description)</label>
                                    <textarea
                                        value={page.description}
                                        onChange={(e) => updateField(index, 'description', e.target.value)}
                                        rows={2}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
                                        placeholder="页面描述，建议155-160字符"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 mb-1">关键词 (keywords)</label>
                                    <input
                                        type="text"
                                        value={page.keywords}
                                        onChange={(e) => updateField(index, 'keywords', e.target.value)}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
                                        placeholder="关键词，用逗号分隔"
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <div className="mt-6 p-4 bg-green-50 rounded-xl border border-green-100">
                <p className="text-sm text-green-700">
                    <strong>提示：</strong>SEO设置保存后，需要前端页面集成读取这些配置才能生效。建议为每个页面设置独特的标题和描述。
                </p>
            </div>
        </div>
    );
}
