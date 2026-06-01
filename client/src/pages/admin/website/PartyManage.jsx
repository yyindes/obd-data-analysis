import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Save, X, ImageIcon, Loader2, Eye, Flag, Shield, BookOpen, Sparkles, Image } from 'lucide-react';
import { websiteAPI, uploadAPI } from '../../../services/api';
import toast from 'react-hot-toast';
import RichEditor from '../../../components/common/RichEditor';
import PageHeaderConfig from '../../../components/admin/PageHeaderConfig';

/**
 * 党建引领管理页面
 * 管理廉洁文化、党建活动、理论学习三个分类的新闻
 */
export default function PartyManage() {
    const [activeTab, setActiveTab] = useState('integrity');
    const [newsList, setNewsList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [currentNews, setCurrentNews] = useState(null);
    const [uploading, setUploading] = useState(false);

    const tabs = [
        { id: 'header', label: '页面头部', icon: Image, color: 'blue' },
        { id: 'integrity', label: '廉洁文化', icon: Shield, color: 'red' },
        { id: 'activities', label: '党建活动', icon: Flag, color: 'red' },
        { id: 'learning', label: '理论学习', icon: BookOpen, color: 'red' },
    ];

    const [formData, setFormData] = useState({
        title: '',
        category: 'integrity',
        summary: '',
        content: '',
        image_url: '',
        is_published: 1,
        publish_date: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        fetchNews();
    }, [activeTab]);

    const fetchNews = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getAdminNews({ category: activeTab, limit: 100 });
            setNewsList(Array.isArray(res.data) ? res.data : (res.data.data || []));
        } catch (error) {
            toast.error('获取列表失败');
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (news) => {
        setCurrentNews(news);
        setFormData({
            title: news.title || '',
            category: news.category || activeTab,
            summary: news.summary || '',
            content: news.content || '',
            image_url: news.image_url || '',
            is_published: news.is_published ?? 1,
            publish_date: news.publish_date ? new Date(news.publish_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
        });
        setIsEditing(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('确定要删除这条资讯吗？')) return;
        try {
            await websiteAPI.deleteNews(id);
            toast.success('删除成功');
            fetchNews();
        } catch (error) {
            toast.error('删除失败');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = { ...formData, category: activeTab };
            if (currentNews) {
                await websiteAPI.updateNews(currentNews.id, payload);
                toast.success('更新成功');
            } else {
                await websiteAPI.createNews(payload);
                toast.success('发布成功');
            }
            setIsEditing(false);
            setCurrentNews(null);
            fetchNews();
        } catch (error) {
            toast.error('操作失败');
        }
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const res = await uploadAPI.uploadFile(file);
            setFormData({ ...formData, image_url: res.data.url });
            toast.success('图片上传成功');
        } catch (err) {
            toast.error('图片上传失败');
        } finally {
            setUploading(false);
        }
    };

    const currentTabLabel = tabs.find(t => t.id === activeTab)?.label;

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <Flag className="text-red-600" />
                        党建引领管理
                    </h1>
                    <p className="text-slate-500">管理官网党建栏目的所有内容</p>
                </div>
                <button
                    onClick={() => {
                        setCurrentNews(null);
                        setFormData({
                            title: '',
                            category: activeTab,
                            summary: '',
                            content: '',
                            image_url: '',
                            is_published: 1,
                            publish_date: new Date().toISOString().split('T')[0]
                        });
                        setIsEditing(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                    <Plus size={20} />
                    发布{currentTabLabel}
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-6 bg-slate-100 p-1.5 rounded-xl w-fit">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all ${activeTab === tab.id
                            ? 'bg-white text-red-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700'
                            }`}
                    >
                        <tab.icon size={18} />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            {activeTab === 'header' ? (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                    <PageHeaderConfig pageName="party" pageLabel="党建引领" />
                </div>
            ) : (
                /* List */
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    {loading ? (
                        <div className="flex justify-center py-12">
                            <Loader2 className="animate-spin text-red-600" size={32} />
                        </div>
                    ) : newsList.length === 0 ? (
                        <div className="text-center py-16 text-slate-400">
                            <Sparkles size={48} className="mx-auto mb-4 opacity-50" />
                            <p className="font-medium">暂无{currentTabLabel}内容</p>
                            <p className="text-sm mt-1">点击上方按钮发布第一条资讯</p>
                        </div>
                    ) : (
                        <table className="w-full">
                            <thead className="bg-slate-50 text-slate-600 text-sm">
                                <tr>
                                    <th className="text-left p-4 font-semibold">标题</th>
                                    <th className="text-left p-4 font-semibold w-28">发布日期</th>
                                    <th className="text-center p-4 font-semibold w-20">浏览</th>
                                    <th className="text-center p-4 font-semibold w-20">状态</th>
                                    <th className="text-right p-4 font-semibold w-28">操作</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {newsList.map(news => (
                                    <tr key={news.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                {news.image_url ? (
                                                    <img src={news.image_url} alt="" className="w-12 h-12 object-cover rounded-lg" />
                                                ) : (
                                                    <div className="w-12 h-12 bg-red-50 rounded-lg flex items-center justify-center text-red-300">
                                                        <ImageIcon size={20} />
                                                    </div>
                                                )}
                                                <div className="flex-1 min-w-0">
                                                    <h4 className="font-medium text-slate-800 truncate">{news.title}</h4>
                                                    <p className="text-sm text-slate-400 truncate">{news.summary}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 text-sm text-slate-500">
                                            {news.publish_date ? new Date(news.publish_date).toLocaleDateString() : '-'}
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className="flex items-center justify-center gap-1 text-sm text-slate-500">
                                                <Eye size={14} /> {news.views || 0}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded text-xs font-medium ${news.is_published ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                                                }`}>
                                                {news.is_published ? '已发布' : '草稿'}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => handleEdit(news)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded">
                                                    <Edit2 size={16} />
                                                </button>
                                                <button onClick={() => handleDelete(news.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded">
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {/* Edit Modal */}
            {isEditing && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] shadow-2xl flex flex-col">
                        <div className="flex justify-between items-center p-6 border-b border-slate-100 shrink-0">
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <Flag className="text-red-600" size={20} />
                                {currentNews ? '编辑资讯' : `发布${currentTabLabel}`}
                            </h2>
                            <button onClick={() => setIsEditing(false)} className="text-slate-400 hover:text-slate-600">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">标题</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.title}
                                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
                                    placeholder="请输入标题"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">发布日期</label>
                                    <input
                                        type="date"
                                        value={formData.publish_date}
                                        onChange={e => setFormData({ ...formData, publish_date: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">发布状态</label>
                                    <select
                                        value={formData.is_published}
                                        onChange={e => setFormData({ ...formData, is_published: parseInt(e.target.value) })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500 outline-none bg-white"
                                    >
                                        <option value={1}>立即发布</option>
                                        <option value={0}>存为草稿</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">摘要</label>
                                <textarea
                                    rows={2}
                                    value={formData.summary}
                                    onChange={e => setFormData({ ...formData, summary: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
                                    placeholder="简要描述内容（可选）"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-2">封面图片</label>
                                <div className="flex gap-4 items-center">
                                    {formData.image_url ? (
                                        <img src={formData.image_url} alt="封面" className="w-32 h-20 object-cover rounded-lg border" />
                                    ) : (
                                        <div className="w-32 h-20 bg-slate-100 rounded-lg flex items-center justify-center text-slate-300">
                                            <ImageIcon size={24} />
                                        </div>
                                    )}
                                    <label className="cursor-pointer px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50">
                                        {uploading ? <Loader2 size={16} className="animate-spin" /> : '上传图片'}
                                        <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                                    </label>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-2">正文内容</label>
                                <RichEditor
                                    value={formData.content}
                                    onChange={val => setFormData({ ...formData, content: val })}
                                    style={{ height: '300px' }}
                                />
                            </div>
                        </form>

                        <div className="p-6 border-t border-slate-100 flex justify-end gap-3 shrink-0">
                            <button type="button" onClick={() => setIsEditing(false)} className="px-5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">
                                取消
                            </button>
                            <button
                                onClick={handleSubmit}
                                className="px-5 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2"
                            >
                                <Save size={18} />
                                {currentNews ? '保存修改' : '发布'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
