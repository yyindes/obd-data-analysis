import { useState, useEffect, useRef } from 'react';
import { Plus, Edit2, Trash2, Save, X, ImageIcon, Loader2, GripVertical, Check } from 'lucide-react';
import { websiteAPI, uploadAPI } from '../../../services/api';
import toast from 'react-hot-toast';

export default function BannerManage() {
    const [banners, setBanners] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [currentBanner, setCurrentBanner] = useState(null);
    const [uploading, setUploading] = useState(false);

    // 拖拽排序状态
    const [draggedId, setDraggedId] = useState(null);
    const [hasOrderChanged, setHasOrderChanged] = useState(false);
    const [savingOrder, setSavingOrder] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        title: '',
        subtitle: '',
        image_url: '',
        link: '',
        sort_order: 0,
        is_active: 1
    });

    useEffect(() => {
        fetchBanners();
    }, []);

    const fetchBanners = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getBanners(true);
            setBanners(res.data);
        } catch (error) {
            toast.error('获取轮播图失败');
        } finally {
            setLoading(false);
        }
    };

    const demoBanners = [
        {
            title: '专注移动源污染防治',
            subtitle: '引领行业技术创新',
            image_url: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=1600',
            link: '/website/innovation',
            sort_order: 10,
            is_active: 1
        },
        {
            title: '国家级检验检测中心',
            subtitle: '专业·权威·公正',
            image_url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=1600',
            link: '/website/testing',
            sort_order: 20,
            is_active: 1
        }
    ];

    const handleLoadDemo = async () => {
        if (!confirm('确定要批两导入演示轮播图吗？')) return;
        setLoading(true);
        try {
            await Promise.all(demoBanners.map(b => websiteAPI.createBanner(b)));
            toast.success('演示数据导入成功');
            fetchBanners();
        } catch (e) {
            toast.error('导入失败');
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (banner) => {
        setCurrentBanner(banner);
        setFormData({
            title: banner.title || '',
            subtitle: banner.subtitle || '',
            image_url: banner.image_url || '',
            link: banner.link || '',
            sort_order: banner.sort_order || 0,
            is_active: banner.is_active
        });
        setIsEditing(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('确定要删除这个轮播图吗？')) return;
        try {
            await websiteAPI.deleteBanner(id);
            toast.success('删除成功');
            fetchBanners();
        } catch (error) {
            toast.error('删除失败');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (currentBanner) {
                await websiteAPI.updateBanner(currentBanner.id, formData);
                toast.success('更新成功');
            } else {
                await websiteAPI.createBanner(formData);
                toast.success('创建成功');
            }
            setIsEditing(false);
            setCurrentBanner(null);
            fetchBanners();
        } catch (error) {
            toast.error(currentBanner ? '更新失败' : '创建失败');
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

    // 拖拽排序处理
    const handleDragStart = (e, id) => {
        setDraggedId(id);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e, targetId) => {
        e.preventDefault();
        if (draggedId === targetId) return;

        const draggedIndex = banners.findIndex(b => b.id === draggedId);
        const targetIndex = banners.findIndex(b => b.id === targetId);

        const newBanners = [...banners];
        const [removed] = newBanners.splice(draggedIndex, 1);
        newBanners.splice(targetIndex, 0, removed);

        setBanners(newBanners);
        setHasOrderChanged(true);
    };

    const handleDragEnd = () => {
        setDraggedId(null);
    };

    const handleSaveOrder = async () => {
        setSavingOrder(true);
        try {
            const orders = banners.map((b, index) => ({ id: b.id, sort_order: index }));
            await websiteAPI.updateBannerSort(orders);
            toast.success('排序保存成功');
            setHasOrderChanged(false);
        } catch {
            toast.error('保存排序失败');
        } finally {
            setSavingOrder(false);
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">轮播图管理</h1>
                    <p className="text-slate-500">管理官网首页的轮播 Banner</p>
                </div>
                <div className="flex gap-2">
                    {hasOrderChanged && (
                        <button
                            onClick={handleSaveOrder}
                            disabled={savingOrder}
                            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                        >
                            {savingOrder ? <Loader2 className="animate-spin" size={20} /> : <Check size={20} />}
                            保存排序
                        </button>
                    )}
                    <button
                        onClick={handleLoadDemo}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                        加载演示
                    </button>
                    <button
                        onClick={() => {
                            setCurrentBanner(null);
                            setFormData({ title: '', subtitle: '', image_url: '', link: '', sort_order: 0, is_active: 1 });
                            setIsEditing(true);
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        <Plus size={20} />
                        新增轮播
                    </button>
                </div>
            </div>

            {/* List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading ? (
                    <div className="col-span-full flex justify-center py-12">
                        <Loader2 className="animate-spin text-blue-600" size={32} />
                    </div>
                ) : banners.length === 0 ? (
                    <div className="col-span-full text-center py-12 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                        暂无轮播图，请点击右上角新增
                    </div>
                ) : (
                    banners.map((banner) => (
                        <div
                            key={banner.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, banner.id)}
                            onDragOver={(e) => handleDragOver(e, banner.id)}
                            onDragEnd={handleDragEnd}
                            className={`bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden group hover:shadow-md transition-all cursor-move ${draggedId === banner.id ? 'opacity-50 scale-95' : ''}`}
                        >
                            <div className="relative h-48 bg-slate-100">
                                {/* 拖拽手柄 */}
                                <div className="absolute top-2 left-2 p-1.5 bg-white/80 rounded-lg text-slate-400 z-10">
                                    <GripVertical size={16} />
                                </div>
                                <img src={banner.image_url} alt={banner.title} className="w-full h-full object-cover" />
                                <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => handleEdit(banner)} className="p-2 bg-white/90 rounded-full text-slate-600 hover:text-blue-600 shadow-sm">
                                        <Edit2 size={16} />
                                    </button>
                                    <button onClick={() => handleDelete(banner.id)} className="p-2 bg-white/90 rounded-full text-slate-600 hover:text-red-600 shadow-sm">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                                {banner.is_active === 0 && (
                                    <div className="absolute inset-0 bg-white/50 flex items-center justify-center">
                                        <span className="px-3 py-1 bg-slate-800 text-white text-xs font-bold rounded-full">已禁用</span>
                                    </div>
                                )}
                            </div>
                            <div className="p-4">
                                <h3 className="font-bold text-slate-800 mb-1">{banner.title || '无标题'}</h3>
                                <p className="text-sm text-slate-500 mb-3 truncate">{banner.subtitle || '无副标题'}</p>
                                <div className="flex justify-between items-center text-xs text-slate-400">
                                    <span>排序: {banner.sort_order}</span>
                                    <span>{new Date(banner.created_at).toLocaleDateString()}</span>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Edit Modal */}
            {isEditing && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl animate-fade-in-up">
                        <div className="flex justify-between items-center p-6 border-b border-slate-100">
                            <h2 className="text-xl font-bold">{currentBanner ? '编辑轮播' : '新增轮播'}</h2>
                            <button onClick={() => setIsEditing(false)} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            {/* Image Upload */}
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-2">图片 (推荐 1920x800)</label>
                                <div className="flex items-center gap-4">
                                    <div className="w-32 h-20 bg-slate-100 rounded-lg border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                                        {formData.image_url ? (
                                            <img src={formData.image_url} className="w-full h-full object-cover" />
                                        ) : (
                                            <ImageIcon className="text-slate-400" />
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleImageUpload}
                                            className="hidden"
                                            id="banner-upload"
                                        />
                                        <label htmlFor="banner-upload" className="inline-block px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50 cursor-pointer">
                                            {uploading ? '上传中...' : '选择图片'}
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.image_url}
                                            onChange={e => setFormData({ ...formData, image_url: e.target.value })}
                                            placeholder="或输入图片地址"
                                            className="mt-2 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">标题</label>
                                <input
                                    type="text"
                                    value={formData.title}
                                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    placeholder="主标题"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">副标题</label>
                                <input
                                    type="text"
                                    value={formData.subtitle}
                                    onChange={e => setFormData({ ...formData, subtitle: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    placeholder="副标题描述"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">跳转链接</label>
                                    <input
                                        type="text"
                                        value={formData.link}
                                        onChange={e => setFormData({ ...formData, link: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        placeholder="/website/news/1"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">排序权重</label>
                                    <input
                                        type="number"
                                        value={formData.sort_order}
                                        onChange={e => setFormData({ ...formData, sort_order: parseInt(e.target.value) })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="is_active"
                                    checked={formData.is_active === 1}
                                    onChange={e => setFormData({ ...formData, is_active: e.target.checked ? 1 : 0 })}
                                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                                />
                                <label htmlFor="is_active" className="text-sm font-medium text-slate-700">启用显示</label>
                            </div>

                            <div className="pt-4 flex justify-end gap-3">
                                <button type="button" onClick={() => setIsEditing(false)} className="px-5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">取消</button>
                                <button
                                    type="submit"
                                    disabled={uploading || !formData.image_url}
                                    className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                                >
                                    <Save size={18} />
                                    保存
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
