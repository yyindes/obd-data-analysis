import { useState, useEffect } from 'react';
import RichEditor from '../../../components/common/RichEditor';
import Pagination from '../../../components/common/Pagination';
import { PreviewableImage } from '../../../components/common/ImagePreview';
import NewsPreview from '../../../components/common/NewsPreview';
import PageHeaderConfig from '../../../components/admin/PageHeaderConfig';

import { Plus, Edit2, Trash2, Save, X, ImageIcon, Loader2, Search, Eye, CheckSquare, Square, Trash, FileSearch, Image } from 'lucide-react';
import { websiteAPI, uploadAPI } from '../../../services/api';
import toast from 'react-hot-toast';
import { NEWS_CATEGORIES as categories } from '../../../config/website';

export default function NewsManage({ title = "新闻资讯管理", fixedCategory = null }) {
    const [newsList, setNewsList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [currentNews, setCurrentNews] = useState(null);
    const [uploading, setUploading] = useState(false);

    // 分页状态
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 20;

    // 搜索状态
    const [searchTerm, setSearchTerm] = useState('');
    const [searchInput, setSearchInput] = useState('');

    // 批量选择状态
    const [selectedIds, setSelectedIds] = useState([]);
    const [batchLoading, setBatchLoading] = useState(false);

    // 预览状态
    const [previewNews, setPreviewNews] = useState(null);

    // 视图状态：list 或 header
    const [activeView, setActiveView] = useState('list');

    // Form State
    const [formData, setFormData] = useState({
        title: '',
        category: fixedCategory || 'company',
        summary: '',
        content: '',
        image_url: '',
        is_published: 1,
        publish_date: new Date().toISOString().split('T')[0]
    });



    useEffect(() => {
        fetchNews();
    }, [fixedCategory, page, searchTerm]);

    const fetchNews = async () => {
        try {
            setLoading(true);
            setSelectedIds([]); // 清空选择
            const res = await websiteAPI.getAdminNews({
                category: fixedCategory,
                page,
                limit,
                search: searchTerm || undefined
            });
            // 适配分页API响应
            if (res.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
                setNewsList(res.data.data || []);
                setTotal(res.data.total || 0);
                setTotalPages(res.data.totalPages || 1);
            } else {
                setNewsList(Array.isArray(res.data) ? res.data : []);
                setTotal(res.data?.length || 0);
                setTotalPages(1);
            }
        } catch (error) {
            toast.error('获取列表失败');
        } finally {
            setLoading(false);
        }
    };

    // 搜索处理
    const handleSearch = () => {
        setPage(1);
        setSearchTerm(searchInput);
    };

    // 批量删除
    // 批量更新状态
    const handleBatchStatus = async (status) => {
        if (selectedIds.length === 0) return;
        if (!window.confirm(`确定要批量${status === 1 ? '发布' : '下架'}选中的 ${selectedIds.length} 条新闻吗？`)) return;

        setBatchLoading(true);
        try {
            // 使用专用批量 API
            await websiteAPI.batchUpdateNewsStatus(selectedIds, status);
            toast.success(`批量${status === 1 ? '发布' : '下架'}成功`);
            setSelectedIds([]);
            fetchNews();
        } catch (error) {
            toast.error('批量操作失败');
        } finally {
            setBatchLoading(false);
        }
    };

    // 批量删除 (安全确认)
    const handleBatchDelete = async () => {
        if (selectedIds.length === 0) return;
        const confirmStr = prompt(`⚠️ 高风险操作！\n\n您即将永久删除 ${selectedIds.length} 条新闻记录。\n此操作不可恢复！\n\n请输入 "DELETE" 以确认删除：`);
        if (confirmStr !== 'DELETE') {
            if (confirmStr !== null) toast.error('确认码错误，操作已取消');
            return;
        }

        setBatchLoading(true);
        try {
            await websiteAPI.batchDeleteNews(selectedIds);
            toast.success(`成功删除 ${selectedIds.length} 条`);
            setSelectedIds([]);
            fetchNews();
        } catch (error) {
            toast.error('批量删除失败');
        } finally {
            setBatchLoading(false);
        }
    };

    // 全选/取消全选
    const toggleSelectAll = () => {
        if (selectedIds.length === newsList.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(newsList.map(n => n.id));
        }
    };

    // 单项选择
    const toggleSelect = (id) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const demoNews = [
        {
            title: '公司举办"人人讲安全、个个会应急"防灾减灾及消防安全培训',
            category: 'company',
            summary: '2025年6月12日，公司举办了以"查找身边安全隐患"为主题的防灾减灾及消防安全培训，进一步提升全员安全意识与应急处置能力。',
            is_published: 1,
            publish_date: '2025-06-12',
            image_url: 'https://images.unsplash.com/photo-1568864761405-c419357497d3?w=600'
        },
        {
            title: '公司在成都基地开展2025年机动车执法业务培训班现场实训',
            category: 'industry',
            summary: '5月，公司受相关部门委托，在成都基地成功开展2025年机动车执法业务培训班现场实训，助力提升执法人员专业技术水平。',
            is_published: 1,
            publish_date: '2025-05-20',
            image_url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b955?w=600'
        },
        {
            title: 'Intertek（天祥集团）实验室专家莅临成都基地调研交流',
            category: 'innovation',
            summary: '4月，国际知名检测认证机构Intertek专家团队莅临国家环境保护机动车污染控制与模拟重点实验室（成都基地）进行技术调研与深度交流。',
            is_published: 1,
            publish_date: '2025-04-15',
            image_url: 'https://images.unsplash.com/photo-1581093588401-fbb62a02f120?w=600'
        },
        {
            title: '公司举行"五四精神耀青春，演讲赛场展风采"主题活动',
            category: 'party',
            summary: '为纪念五四运动，弘扬爱国主义精神，公司团支部组织开展了"五四精神耀青春"主题演讲比赛，展现青年员工风采。',
            is_published: 1,
            publish_date: '2025-04-04',
            image_url: 'https://images.unsplash.com/photo-1526634338902-5a4847e11438?w=600'
        },
        {
            title: '专业会务服务赋能生态环保技术交流，共赴绿色会议新平台',
            category: 'company',
            summary: '公司通过提供专业化、高标准的会务服务，成功保障多场生态环保技术交流会议召开，展现了国企担当与服务实力。',
            is_published: 1,
            publish_date: '2025-05-10',
            image_url: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=600'
        }
    ];

    const handleLoadDemo = async () => {
        if (!confirm('确定要批量导入演示新闻吗？')) return;
        setLoading(true);
        try {
            // Filter demo news if fixedCategory is set
            const toAdd = fixedCategory ? demoNews.filter(n => n.category === fixedCategory) : demoNews;

            if (toAdd.length === 0 && fixedCategory) {
                // Add a generic one if specific category missing in demo
                await websiteAPI.createNews({
                    title: '演示新闻内容',
                    category: fixedCategory,
                    summary: '这是一条自动生成的演示新闻',
                    is_published: 1,
                    publish_date: new Date().toISOString().split('T')[0]
                });
            } else {
                await Promise.all(toAdd.map(n => websiteAPI.createNews(n)));
            }
            toast.success('演示数据导入成功');
            fetchNews();
        } catch (e) {
            toast.error('导入失败');
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (news) => {
        setCurrentNews(news);
        setFormData({
            title: news.title || '',
            category: news.category || fixedCategory || 'company',
            summary: news.summary || '',
            content: news.content || '',
            image_url: news.image_url || '',
            is_published: news.is_published,
            publish_date: news.publish_date ? new Date(news.publish_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
        });
        setIsEditing(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('确定要删除这条记录吗？')) return;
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
            const dataToSubmit = { ...formData };
            if (fixedCategory) dataToSubmit.category = fixedCategory; // Enforce category

            if (currentNews) {
                await websiteAPI.updateNews(currentNews.id, dataToSubmit);
                toast.success('更新成功');
            } else {
                await websiteAPI.createNews(dataToSubmit);
                toast.success('发布成功');
            }
            setIsEditing(false);
            setCurrentNews(null);
            fetchNews();
        } catch (error) {
            toast.error(currentNews ? '更新失败' : '发布失败');
        }
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            setUploading(true);
            const res = await uploadAPI.uploadFile(file);
            setFormData({ ...formData, image_url: res.data.url });
            toast.success('图片上传成功');
        } catch (error) {
            toast.error('图片上传失败');
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">{title}</h1>
                    <p className="text-slate-500">管理{title}内容</p>
                </div>
                <div className="flex gap-2">
                    {/* Tab 切换按钮 */}
                    <button
                        onClick={() => setActiveView('header')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${activeView === 'header' ? 'bg-white text-blue-600 shadow-md border border-blue-100' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                    >
                        <Image size={18} />
                        页面头部
                    </button>
                    <button
                        onClick={() => setActiveView('list')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${activeView === 'list' ? 'bg-white text-blue-600 shadow-md border border-blue-100' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                    >
                        <ImageIcon size={18} />
                        内容管理
                    </button>
                    <button
                        onClick={handleLoadDemo}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                        加载演示
                    </button>
                    <button
                        onClick={() => {
                            setCurrentNews(null);
                            setFormData({
                                title: '',
                                category: fixedCategory || 'company',
                                summary: '',
                                content: '',
                                image_url: '',
                                is_published: 1,
                                publish_date: new Date().toISOString().split('T')[0]
                            });
                            setIsEditing(true);
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        <Plus size={20} />
                        发布内容
                    </button>
                </div>
            </div>

            {/* 根据 activeView 显示不同内容 */}
            {activeView === 'header' ? (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                    <PageHeaderConfig pageName="news" pageLabel="新闻中心" />
                </div>
            ) : (
                <>
                    {/* 搜索栏和批量操作 */}
                    <div className="flex items-center justify-between mb-4 gap-4">
                        <div className="flex items-center gap-2 flex-1">
                            <div className="relative flex-1 max-w-md">
                                <input
                                    type="text"
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                    placeholder="搜索标题..."
                                    className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            </div>
                            <button
                                onClick={handleSearch}
                                className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
                            >
                                搜索
                            </button>
                            {searchTerm && (
                                <button
                                    onClick={() => { setSearchInput(''); setSearchTerm(''); setPage(1); }}
                                    className="px-3 py-2 text-slate-500 hover:text-slate-700"
                                >
                                    清除
                                </button>
                            )}
                        </div>

                        {selectedIds.length > 0 && (
                            <div className="flex items-center gap-2 animate-fade-in">
                                <span className="text-sm text-slate-500 mr-2">已选 {selectedIds.length} 项</span>
                                <button
                                    onClick={() => handleBatchStatus(1)}
                                    disabled={batchLoading}
                                    className="px-3 py-1.5 bg-green-50 text-green-600 border border-green-200 rounded-lg hover:bg-green-100 transition-colors text-sm font-medium"
                                >
                                    批量发布
                                </button>
                                <button
                                    onClick={() => handleBatchStatus(0)}
                                    disabled={batchLoading}
                                    className="px-3 py-1.5 bg-amber-50 text-amber-600 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors text-sm font-medium"
                                >
                                    批量下架
                                </button>
                                <div className="w-px h-6 bg-slate-200 mx-2"></div>
                                <button
                                    onClick={handleBatchDelete}
                                    disabled={batchLoading}
                                    className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors text-sm font-medium"
                                >
                                    <Trash size={16} />
                                    批量删除
                                </button>
                            </div>
                        )}
                    </div>

                    {/* List */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        {loading ? (
                            <div className="flex justify-center py-12">
                                <Loader2 className="animate-spin text-blue-600" size={32} />
                            </div>
                        ) : newsList.length === 0 ? (
                            <div className="text-center py-12 text-slate-400">暂无新闻数据</div>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 text-slate-600 font-semibold text-sm border-b border-slate-200">
                                        <th className="p-4 w-12">
                                            <button onClick={toggleSelectAll} className="text-slate-400 hover:text-blue-600">
                                                {selectedIds.length === newsList.length && newsList.length > 0 ? <CheckSquare size={18} /> : <Square size={18} />}
                                            </button>
                                        </th>
                                        <th className="p-4 w-16">封面</th>
                                        <th className="p-4">标题</th>
                                        <th className="p-4 w-32">分类</th>
                                        <th className="p-4 w-32">发布日期</th>
                                        <th className="p-4 w-24">状态</th>
                                        <th className="p-4 w-24">浏览量</th>
                                        <th className="p-4 w-32 text-right">操作</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {newsList.map((news) => (
                                        <tr key={news.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.includes(news.id) ? 'bg-blue-50' : ''}`}>
                                            <td className="p-4">
                                                <button onClick={() => toggleSelect(news.id)} className="text-slate-400 hover:text-blue-600">
                                                    {selectedIds.includes(news.id) ? <CheckSquare size={18} className="text-blue-600" /> : <Square size={18} />}
                                                </button>
                                            </td>
                                            <td className="p-4">
                                                <div className="w-10 h-10 bg-slate-100 rounded-md overflow-hidden cursor-pointer">
                                                    {news.image_url ? (
                                                        <PreviewableImage src={news.image_url} alt="" className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                                                            <ImageIcon size={16} />
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="font-medium text-slate-800 line-clamp-1">{news.title}</div>
                                                <div className="text-xs text-slate-400 line-clamp-1">{news.summary || '无摘要'}</div>
                                            </td>
                                            <td className="p-4">
                                                <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs">
                                                    {categories.find(c => c.id === news.category)?.label || news.category}
                                                </span>
                                            </td>
                                            <td className="p-4 text-sm text-slate-600">
                                                {news.publish_date ? new Date(news.publish_date).toLocaleDateString() : '-'}
                                            </td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 rounded text-xs font-medium ${news.is_published === 1
                                                    ? 'bg-green-100 text-green-700'
                                                    : 'bg-slate-100 text-slate-500'
                                                    }`}>
                                                    {news.is_published === 1 ? '已发布' : '草稿'}
                                                </span>
                                            </td>
                                            <td className="p-4 text-sm text-slate-500">
                                                <div className="flex items-center gap-1">
                                                    <Eye size={14} />
                                                    {news.views || 0}
                                                </div>
                                            </td>
                                            <td className="p-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        onClick={() => setPreviewNews(news)}
                                                        className="p-1.5 text-slate-500 hover:bg-slate-100 rounded transition-colors"
                                                        title="预览"
                                                    >
                                                        <FileSearch size={16} />
                                                    </button>
                                                    <button onClick={() => handleEdit(news)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors" title="编辑">
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button onClick={() => handleDelete(news.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors" title="删除">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}

                        {/* 分页 */}
                        {!loading && totalPages > 0 && (
                            <Pagination
                                page={page}
                                totalPages={totalPages}
                                total={total}
                                limit={limit}
                                onPageChange={setPage}
                                showTotal
                            />
                        )}
                    </div>
                </>
            )}

            {/* Edit Modal */}
            {isEditing && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] shadow-2xl animate-fade-in-up flex flex-col">
                        <div className="flex justify-between items-center p-6 border-b border-slate-100 shrink-0">
                            <h2 className="text-xl font-bold">{currentNews ? '编辑新闻' : '发布新闻'}</h2>
                            <button onClick={() => setIsEditing(false)} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Left Column: Meta */}
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-bold text-slate-700 mb-1">封面图片</label>
                                        <div className="w-full aspect-video bg-slate-100 rounded-lg border border-slate-200 overflow-hidden relative group">
                                            {formData.image_url ? (
                                                <img src={formData.image_url} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400">
                                                    <ImageIcon size={32} />
                                                    <span className="text-xs mt-2">点击上传 (16:9)</span>
                                                </div>
                                            )}
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handleImageUpload}
                                                className="absolute inset-0 opacity-0 cursor-pointer"
                                            />
                                            {uploading && (
                                                <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                                                    <Loader2 className="animate-spin text-blue-600" />
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-bold text-slate-700 mb-1">标题</label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.title}
                                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                                            className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-bold text-slate-700 mb-1">分类</label>
                                            <select
                                                value={formData.category}
                                                onChange={e => setFormData({ ...formData, category: e.target.value })}
                                                disabled={!!fixedCategory}
                                                className={`w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white ${fixedCategory ? 'bg-slate-100 text-slate-500' : ''}`}
                                            >
                                                {categories.map(c => (
                                                    <option key={c.id} value={c.id}>{c.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-bold text-slate-700 mb-1">发布日期</label>
                                            <input
                                                type="date"
                                                value={formData.publish_date}
                                                onChange={e => setFormData({ ...formData, publish_date: e.target.value })}
                                                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-bold text-slate-700 mb-1">摘要</label>
                                        <textarea
                                            rows={3}
                                            value={formData.summary}
                                            onChange={e => setFormData({ ...formData, summary: e.target.value })}
                                            className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                                            placeholder="简要描述内容..."
                                        />
                                    </div>
                                </div>

                                {/* Right Column: Content */}
                                <div className="flex flex-col h-full">
                                    <label className="block text-sm font-bold text-slate-700 mb-1">正文内容 (支持所见即所得)</label>
                                    <div className="flex-1 overflow-y-auto">
                                        <RichEditor
                                            value={formData.content}
                                            onChange={(content) => setFormData({ ...formData, content })}
                                            placeholder="请输入文章内容..."
                                            style={{ height: '400px', marginBottom: 0 }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </form>

                        <div className="p-6 border-t border-slate-100 flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="is_published"
                                    checked={formData.is_published === 1}
                                    onChange={e => setFormData({ ...formData, is_published: e.target.checked ? 1 : 0 })}
                                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                                />
                                <label htmlFor="is_published" className="text-sm font-medium text-slate-700">立即发布</label>
                            </div>
                            <div className="flex gap-3">
                                <button type="button" onClick={() => setIsEditing(false)} className="px-5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">取消</button>
                                <button
                                    onClick={handleSubmit}
                                    disabled={uploading}
                                    className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                                >
                                    <Save size={18} />
                                    {currentNews ? '保存修改' : '确认发布'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* 预览模态框 */}
            {previewNews && (
                <NewsPreview news={previewNews} onClose={() => setPreviewNews(null)} />
            )}
        </div>
    );
}
