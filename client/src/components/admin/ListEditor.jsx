import React from 'react';
import { Plus, Trash2, Edit2, GripVertical } from 'lucide-react';

/**
 * 通用列表编辑器
 * 用于管理结构化数组数据 (e.g. 实验室列表, 合作领域, 研究方向)
 * 
 * @param {Array} items - 数据项数组
 * @param {Function} onChange - (newItems) => void
 * @param {Function} renderItem - (item, updateItem, index) => ReactNode
 * @param {Function} onAdd - () => void
 * @param {string} emptyText - 空状态提示文本
 */
const ListEditor = ({ items, onChange, renderItem, onAdd, emptyText = "暂无数据" }) => {

    const handleDelete = (index) => {
        if (!window.confirm('确定要删除此项吗？')) return;
        const newItems = items.filter((_, i) => i !== index);
        onChange(newItems);
    };

    return (
        <div className="space-y-4">
            {items && items.length > 0 ? (
                items.map((item, index) => (
                    <div key={index} className="bg-slate-50 p-4 rounded-xl border border-slate-200 relative group transition-all hover:border-blue-200 hover:shadow-sm">
                        <button
                            onClick={() => handleDelete(index)}
                            className="absolute top-2 right-2 p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                            title="删除"
                        >
                            <Trash2 size={16} />
                        </button>

                        {renderItem(item, (newItem) => {
                            const newItems = [...items];
                            newItems[index] = newItem;
                            onChange(newItems);
                        }, index)}
                    </div>
                ))
            ) : (
                <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 text-slate-400">
                    {emptyText}
                </div>
            )}

            <button
                onClick={onAdd}
                className="w-full py-3 border-2 border-dashed border-blue-200 text-blue-600 rounded-xl hover:bg-blue-50 transition-colors flex items-center justify-center gap-2 font-bold"
            >
                <Plus size={18} /> 添加项目
            </button>
        </div>
    );
};

export default ListEditor;
