import { useState, useEffect } from 'react';
import { X, Tag, Plus, Edit2, Trash2 } from 'lucide-react';
import { categoriesAPI } from '../../services/api';
import toast from 'react-hot-toast';

// 分类图标选择器
const CATEGORY_ICONS = [
    '📁', '📄', '📖', '📚', '📈', '📋', '📅', '🔧',
    '💡', '🎯', '🚀', '🔒', '🌐', '🛠️', '📝', '📦'
];

// 分类颜色选择器
const CATEGORY_COLORS = [
    '#3B82F6', '#10B981', '#8B5CF6', '#F59E0B', '#EF4444', '#EC4899',
    '#06B6D4', '#6366F1', '#84CC16', '#F97316', '#14B8A6', '#A855F7'
];

/**
 * 分类管理弹窗组件
 * @param {Object} props
 * @param {boolean} props.show - 是否显示
 * @param {Array} props.categories - 分类列表
 * @param {Object} props.editingCategory - 正在编辑的分类
 * @param {string} props.defaultParentId - 默认父分类ID
 * @param {function} props.onClose - 关闭回调
 * @param {function} props.onSave - 保存成功回调
 * @param {function} props.onDelete - 删除回调
 */
export default function CategoryModal({
    show,
    categories = [],
    editingCategory = null,
    defaultParentId = '',
    onClose,
    onSave,
    onDelete
}) {
    const [tab, setTab] = useState('list'); // 'list' 或 'form'
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: '' });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (editingCategory) {
            setEditing(editingCategory);
            setForm({
                name: editingCategory.name,
                icon: editingCategory.icon,
                color: editingCategory.color,
                description: editingCategory.description || '',
                parent_id: editingCategory.parent_id || ''
            });
            setTab('form');
        } else if (defaultParentId) {
            setEditing(null);
            setForm({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: defaultParentId });
            setTab('form');
        } else {
            setEditing(null);
            setForm({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: '' });
            setTab('list');
        }
    }, [editingCategory, defaultParentId, show]);

    if (!show) return null;

    // 获取分类层级前缀
    const getCategoryPrefix = (cat) => {
        if (!cat.parent_id) return '';
        let level = 0;
        let parentId = cat.parent_id;
        while (parentId) {
            level++;
            const parent = categories.find(c => c.id === parentId);
            if (!parent) break;
            parentId = parent.parent_id;
        }
        return '  '.repeat(level) + '└─ ';
    };

    // 获取父分类名称
    const getParentCategoryName = (parentId) => {
        const parent = categories.find(c => c.id === parentId);
        return parent ? parent.name : '';
    };

    // 按层级排序分类列表
    const getSortedCategories = () => {
        const result = [];
        const addWithChildren = (parentId, level = 0) => {
            const children = categories.filter(c => (c.parent_id || null) === parentId);
            children.forEach(cat => {
                result.push({ ...cat, level });
                addWithChildren(cat.id, level + 1);
            });
        };
        addWithChildren(null);
        return result;
    };

    const handleSave = async () => {
        if (!form.name.trim()) {
            toast.error('请输入分类名称');
            return;
        }
        try {
            setSaving(true);
            if (editing) {
                await categoriesAPI.update(editing.id, form);
                toast.success('分类更新成功');
            } else {
                await categoriesAPI.create(form);
                toast.success('分类创建成功');
            }
            onSave?.();
            onClose();
        } catch (error) {
            toast.error(error.response?.data?.error || '保存失败');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (catId) => {
        const cat = categories.find(c => c.id === catId);
        if (cat?.document_count > 0) {
            toast.error('该分类下有文档，无法删除');
            return;
        }
        onDelete?.(catId, cat?.name);
    };

    const openEditForm = (cat) => {
        setEditing(cat);
        setForm({
            name: cat.name,
            icon: cat.icon,
            color: cat.color,
            description: cat.description || '',
            parent_id: cat.parent_id || ''
        });
        setTab('form');
    };

    const openAddSubForm = (parentId) => {
        setEditing(null);
        setForm({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: parentId });
        setTab('form');
    };

    const sortedCategories = getSortedCategories();

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
            <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
                {/* 头部 + Tab切换 */}
                <div className="border-b">
                    <div className="flex items-center justify-between p-4 pb-0">
                        <h2 className="text-lg font-bold text-gray-800">分类管理</h2>
                        <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
                            <X size={20} />
                        </button>
                    </div>
                    {/* Tab导航 */}
                    <div className="flex mt-3">
                        <button
                            onClick={() => { setTab('list'); setEditing(null); }}
                            className={`flex-1 py-2.5 text-sm font-medium border-b-2 transition-all ${tab === 'list'
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            分类列表
                        </button>
                        <button
                            onClick={() => setTab('form')}
                            className={`flex-1 py-2.5 text-sm font-medium border-b-2 transition-all ${tab === 'form'
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            {editing ? '编辑分类' : '新建分类'}
                        </button>
                    </div>
                </div>

                {/* 分类列表Tab */}
                {tab === 'list' && (
                    <div className="p-4 max-h-[60vh] overflow-y-auto">
                        {categories.length === 0 ? (
                            <div className="text-center py-8 text-gray-400">
                                <Tag size={40} className="mx-auto mb-2 opacity-50" />
                                <p>暂无分类，点击"新建分类"创建</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {sortedCategories.map(cat => (
                                    <div
                                        key={cat.id}
                                        className="flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors"
                                        style={{ marginLeft: `${cat.level * 20}px` }}
                                    >
                                        <div className="flex items-center gap-2">
                                            {cat.level > 0 && <span className="text-gray-300">└─</span>}
                                            <span
                                                className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-medium"
                                                style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                                            >
                                                {cat.icon} {cat.name}
                                            </span>
                                            <span className="text-xs text-gray-400">{cat.document_count} 篇文档</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <button
                                                onClick={() => openAddSubForm(cat.id)}
                                                className="p-1.5 hover:bg-blue-100 rounded-lg text-blue-500"
                                                title="添加子分类"
                                            >
                                                <Plus size={16} />
                                            </button>
                                            <button
                                                onClick={() => openEditForm(cat)}
                                                className="p-1.5 hover:bg-gray-200 rounded-lg"
                                                title="编辑"
                                            >
                                                <Edit2 size={16} className="text-gray-500" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(cat.id)}
                                                className="p-1.5 hover:bg-red-100 rounded-lg"
                                                title="删除"
                                            >
                                                <Trash2 size={16} className="text-red-500" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        <button
                            onClick={() => { setTab('form'); setEditing(null); setForm({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: '' }); }}
                            className="w-full mt-4 py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-500 hover:border-blue-400 hover:text-blue-500 transition-colors flex items-center justify-center gap-2"
                        >
                            <Plus size={18} /> 新建分类
                        </button>
                    </div>
                )}

                {/* 新建/编辑分类Tab */}
                {tab === 'form' && (
                    <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
                        {/* 分类名称 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">分类名称 *</label>
                            <input
                                type="text"
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                                placeholder="输入分类名称"
                                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>

                        {/* 父分类选择 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">父分类</label>
                            <select
                                value={form.parent_id}
                                onChange={e => setForm({ ...form, parent_id: e.target.value })}
                                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">无（作为顶级分类）</option>
                                {sortedCategories
                                    .filter(cat => !editing || cat.id !== editing.id)
                                    .map(cat => (
                                        <option key={cat.id} value={cat.id}>
                                            {'  '.repeat(cat.level)}{cat.level > 0 ? '└─ ' : ''}{cat.icon} {cat.name}
                                        </option>
                                    ))
                                }
                            </select>
                            {form.parent_id && (
                                <p className="text-xs text-gray-500 mt-1">
                                    将创建为「{getParentCategoryName(form.parent_id)}」的子分类
                                </p>
                            )}
                        </div>

                        {/* 图标选择 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">图标</label>
                            <div className="flex flex-wrap gap-2">
                                {CATEGORY_ICONS.map(icon => (
                                    <button
                                        key={icon}
                                        type="button"
                                        onClick={() => setForm({ ...form, icon })}
                                        className={`w-10 h-10 rounded-lg text-xl flex items-center justify-center transition-all ${form.icon === icon ? 'bg-blue-100 ring-2 ring-blue-500' : 'bg-gray-100 hover:bg-gray-200'
                                            }`}
                                    >
                                        {icon}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 颜色选择 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">颜色</label>
                            <div className="flex flex-wrap gap-2">
                                {CATEGORY_COLORS.map(color => (
                                    <button
                                        key={color}
                                        type="button"
                                        onClick={() => setForm({ ...form, color })}
                                        className={`w-8 h-8 rounded-lg transition-all ${form.color === color ? 'ring-2 ring-offset-2 ring-gray-400' : ''
                                            }`}
                                        style={{ backgroundColor: color }}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* 描述 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
                            <textarea
                                value={form.description}
                                onChange={e => setForm({ ...form, description: e.target.value })}
                                placeholder="简要描述该分类（可选）"
                                rows={2}
                                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                            />
                        </div>

                        {/* 预览 */}
                        <div className="p-3 bg-gray-50 rounded-lg">
                            <div className="text-xs text-gray-500 mb-2">预览效果</div>
                            <span
                                className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-medium"
                                style={{ backgroundColor: `${form.color}20`, color: form.color }}
                            >
                                {form.icon} {form.name || '分类名称'}
                            </span>
                        </div>

                        {/* 操作按钮 */}
                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                onClick={() => setTab('list')}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                            >
                                取消
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                            >
                                {saving ? '保存中...' : (editing ? '更新' : '创建')}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
