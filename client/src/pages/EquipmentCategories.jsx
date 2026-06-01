import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { equipmentAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
    Box, Plus, Edit, Trash2, Settings, Folder, ChevronRight, Package
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function EquipmentCategories() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [form, setForm] = useState({ name: '', description: '', icon: '📦' });

    // Helper for checking permissions
    const hasPermission = (perm) => {
        if (user?.role === 'admin' || user?.role === 'superadmin') return true;
        return user?.permissions?.includes(perm);
    };

    useEffect(() => {
        loadCategories();
    }, []);

    const loadCategories = async () => {
        try {
            setLoading(true);
            const res = await equipmentAPI.getCategories();
            setCategories(res.data || []);
        } catch (error) {
            console.error('Load categories error:', error);
            toast.error('加载分类失败');
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = () => {
        setEditingCategory(null);
        setForm({ name: '', description: '', icon: '📦' });
        setShowModal(true);
    };

    const handleEdit = (cat, e) => {
        e.stopPropagation();
        setEditingCategory(cat);
        setForm({ name: cat.name || '', description: cat.description || '', icon: cat.icon || '📦' });
        setShowModal(true);
    };

    const handleSave = async () => {
        if (!form.name) {
            toast.error('请输入分类名称');
            return;
        }
        try {
            if (editingCategory) {
                await equipmentAPI.updateCategory(editingCategory.id, form);
                toast.success('分类已更新');
            } else {
                await equipmentAPI.createCategory(form);
                toast.success('分类已创建');
            }
            setShowModal(false);
            loadCategories();
        } catch (error) {
            toast.error(error.response?.data?.error || '操作失败');
        }
    };

    const handleDelete = async (cat, e) => {
        e.stopPropagation();
        if (!confirm(`确定要删除分类"${cat.name}"吗？`)) return;
        try {
            await equipmentAPI.deleteCategory(cat.id);
            toast.success('分类已删除');
            loadCategories();
        } catch (error) {
            toast.error(error.response?.data?.error || '删除失败');
        }
    };

    const handleCategoryClick = (cat) => {
        navigate(`/equipment/category/${cat.id}`);
    };

    const iconOptions = ['📦', '🔬', '💻', '🖥️', '📱', '🏢', '🏭', '🔧', '⚙️', '📡', '🚗', '✈️'];

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 rounded-2xl p-6 text-white">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
                <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />

                <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
                            <Box size={32} className="text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold">设备管理</h1>
                            <p className="text-white/80 mt-1">选择项目分类查看和管理设备</p>
                        </div>
                    </div>
                    {hasPermission('equipment:access') && (
                        <button
                            onClick={handleAdd}
                            className="flex items-center gap-2 px-5 py-2.5 bg-white text-indigo-600 rounded-xl font-medium hover:shadow-lg transition-all"
                        >
                            <Plus size={20} />
                            新建分类
                        </button>
                    )}
                </div>
            </div>

            {/* 分类列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-500 border-t-transparent"></div>
                </div>
            ) : categories.length > 0 ? (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {categories.map(cat => (
                        <div
                            key={cat.id}
                            onClick={() => handleCategoryClick(cat)}
                            className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 cursor-pointer hover:shadow-xl hover:border-indigo-200 transition-all duration-300 group"
                        >
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-xl flex items-center justify-center text-3xl group-hover:scale-110 transition-transform">
                                        {cat.icon || '📦'}
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">
                                            {cat.name}
                                        </h3>
                                        <p className="text-sm text-gray-500 mt-1 line-clamp-1">
                                            {cat.description || '暂无描述'}
                                        </p>
                                    </div>
                                </div>
                                <ChevronRight size={20} className="text-gray-300 group-hover:text-indigo-500 group-hover:translate-x-1 transition-all" />
                            </div>

                            {hasPermission('equipment:access') && (
                                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-100">
                                    <button
                                        onClick={(e) => handleEdit(cat, e)}
                                        className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                    >
                                        <Edit size={14} />
                                        编辑
                                    </button>
                                    <button
                                        onClick={(e) => handleDelete(cat, e)}
                                        className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                    >
                                        <Trash2 size={14} />
                                        删除
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center">
                    <div className="w-20 h-20 bg-indigo-100 rounded-full mx-auto flex items-center justify-center mb-4">
                        <Folder size={40} className="text-indigo-400" />
                    </div>
                    <p className="text-gray-500 mb-4">暂无设备分类</p>
                    <p className="text-sm text-gray-400 mb-6">创建分类来组织管理不同项目的设备</p>
                    {hasPermission('equipment:access') && (
                        <button
                            onClick={handleAdd}
                            className="px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                        >
                            创建第一个分类
                        </button>
                    )}
                </div>
            )}

            {/* 新建/编辑分类模态框 */}
            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
                        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 rounded-t-2xl flex items-center justify-between">
                            <h2 className="text-xl font-bold text-white">
                                {editingCategory ? '编辑分类' : '新建分类'}
                            </h2>
                            <button onClick={() => setShowModal(false)} className="text-white/80 hover:text-white text-2xl">
                                ×
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">分类图标</label>
                                <div className="flex flex-wrap gap-2">
                                    {iconOptions.map(icon => (
                                        <button
                                            key={icon}
                                            type="button"
                                            onClick={() => setForm({ ...form, icon })}
                                            className={`w-10 h-10 text-xl rounded-lg border-2 transition-all ${form.icon === icon
                                                    ? 'border-indigo-500 bg-indigo-50'
                                                    : 'border-gray-200 hover:border-indigo-300'
                                                }`}
                                        >
                                            {icon}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">分类名称 *</label>
                                <input
                                    type="text"
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                                    placeholder="如：烟雾箱实验室、办公室"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
                                <textarea
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                                    rows={2}
                                    placeholder="简要描述该分类的用途"
                                />
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-gray-50 rounded-b-2xl flex justify-end gap-3">
                            <button
                                onClick={() => setShowModal(false)}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                取消
                            </button>
                            <button
                                onClick={handleSave}
                                className="px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                            >
                                保存
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
