import { Edit3 } from 'lucide-react';

export default function TaskEditForm({
    editForm,
    setEditForm,
    handleCancelEdit,
    handleSaveEdit
}) {
    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 space-y-5">
            <div className="flex items-center gap-2 mb-2 pb-4 border-b border-gray-100">
                <div className="p-1.5 bg-blue-100 text-blue-600 rounded-lg">
                    <Edit3 size={18} />
                </div>
                <h3 className="font-bold text-gray-800">编辑任务</h3>
            </div>

            <div className="space-y-4">
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">任务标题</label>
                    <input
                        type="text"
                        value={editForm.title}
                        onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-medium text-gray-800"
                    />
                </div>
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">任务描述</label>
                    <textarea
                        value={editForm.description}
                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                        rows={8}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm text-gray-700 resize-none"
                    />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">截止日期</label>
                        <input
                            type="date"
                            value={editForm.due_date}
                            onChange={(e) => setEditForm({ ...editForm, due_date: e.target.value })}
                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">优先级</label>
                        <select
                            value={editForm.priority}
                            onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl"
                        >
                            <option value="low">低</option>
                            <option value="medium">中</option>
                            <option value="high">高</option>
                            <option value="urgent">紧急</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="flex gap-3 pt-6 border-t border-gray-100">
                <button onClick={handleCancelEdit} className="px-6 py-2.5 bg-white border border-gray-200 text-gray-600 rounded-xl font-bold flex-1">取消</button>
                <button onClick={handleSaveEdit} className="flex-[2] py-2.5 bg-blue-600 text-white rounded-xl font-bold">保存修改</button>
            </div>
        </div>
    );
}
