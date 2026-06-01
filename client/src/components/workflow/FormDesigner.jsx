import React, { useState } from 'react';
import {
    Plus, Trash2, GripVertical, Type, Hash, Calendar, CheckSquare, List, FileText,
    AlignLeft, ChevronUp, ChevronDown, Settings, Eye, Save
} from 'lucide-react';

// Field type configurations
const fieldTypes = [
    { type: 'text', label: '单行文本', icon: Type },
    { type: 'textarea', label: '多行文本', icon: AlignLeft },
    { type: 'number', label: '数字', icon: Hash },
    { type: 'date', label: '日期', icon: Calendar },
    { type: 'select', label: '下拉选择', icon: List },
    { type: 'checkbox', label: '复选框', icon: CheckSquare },
    { type: 'file', label: '文件上传', icon: FileText },
];

// Field type to default props
const getDefaultField = (type) => ({
    id: `field_${Date.now()}`,
    type,
    label: fieldTypes.find(f => f.type === type)?.label || '新字段',
    placeholder: '',
    required: false,
    options: type === 'select' ? ['选项1', '选项2', '选项3'] : [],
    defaultValue: '',
});

export default function FormDesigner({ formFields = [], onChange, readOnly = false }) {
    const [fields, setFields] = useState(formFields);
    const [selectedFieldId, setSelectedFieldId] = useState(null);
    const [previewMode, setPreviewMode] = useState(false);

    const updateFields = (newFields) => {
        setFields(newFields);
        onChange?.(newFields);
    };

    const addField = (type) => {
        const newField = getDefaultField(type);
        updateFields([...fields, newField]);
        setSelectedFieldId(newField.id);
    };

    const removeField = (id) => {
        updateFields(fields.filter(f => f.id !== id));
        if (selectedFieldId === id) setSelectedFieldId(null);
    };

    const updateField = (id, updates) => {
        updateFields(fields.map(f => f.id === id ? { ...f, ...updates } : f));
    };

    const moveField = (index, direction) => {
        const newIndex = index + direction;
        if (newIndex < 0 || newIndex >= fields.length) return;
        const newFields = [...fields];
        [newFields[index], newFields[newIndex]] = [newFields[newIndex], newFields[index]];
        updateFields(newFields);
    };

    const selectedField = fields.find(f => f.id === selectedFieldId);

    const renderPreview = (field) => {
        switch (field.type) {
            case 'text':
                return <input type="text" placeholder={field.placeholder || field.label} className="w-full px-3 py-2 border rounded-lg" disabled />;
            case 'textarea':
                return <textarea placeholder={field.placeholder || field.label} className="w-full px-3 py-2 border rounded-lg" rows={3} disabled />;
            case 'number':
                return <input type="number" placeholder={field.placeholder || '0'} className="w-full px-3 py-2 border rounded-lg" disabled />;
            case 'date':
                return <input type="date" className="w-full px-3 py-2 border rounded-lg" disabled />;
            case 'select':
                return (
                    <select className="w-full px-3 py-2 border rounded-lg" disabled>
                        <option>{field.placeholder || '请选择'}</option>
                        {field.options?.map((opt, i) => <option key={i}>{opt}</option>)}
                    </select>
                );
            case 'checkbox':
                return (
                    <label className="flex items-center gap-2">
                        <input type="checkbox" className="w-4 h-4" disabled />
                        <span className="text-sm">{field.label}</span>
                    </label>
                );
            case 'file':
                return <input type="file" className="w-full text-sm" disabled />;
            default:
                return <input type="text" className="w-full px-3 py-2 border rounded-lg" disabled />;
        }
    };

    if (readOnly) {
        return (
            <div className="space-y-4 p-4 bg-gray-50 rounded-xl">
                {fields.map((field, idx) => (
                    <div key={field.id} className="bg-white p-4 rounded-lg border">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {field.label} {field.required && <span className="text-red-500">*</span>}
                        </label>
                        {renderPreview(field)}
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="flex gap-4 h-full">
            {/* Field Palette */}
            <div className="w-48 bg-white rounded-xl border p-3 space-y-2 shrink-0">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">添加字段</h4>
                {fieldTypes.map(ft => {
                    const Icon = ft.icon;
                    return (
                        <button
                            key={ft.type}
                            onClick={() => addField(ft.type)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-colors text-left"
                        >
                            <Icon size={16} />
                            {ft.label}
                        </button>
                    );
                })}
            </div>

            {/* Form Canvas */}
            <div className="flex-1 bg-white rounded-xl border overflow-hidden flex flex-col">
                {/* Toolbar */}
                <div className="px-4 py-2 border-b bg-gray-50 flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">表单字段 ({fields.length})</span>
                    <button
                        onClick={() => setPreviewMode(!previewMode)}
                        className={`px-3 py-1 text-xs rounded-lg flex items-center gap-1 transition-colors ${previewMode ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                    >
                        <Eye size={14} />
                        {previewMode ? '编辑模式' : '预览模式'}
                    </button>
                </div>

                {/* Fields List */}
                <div className="flex-1 overflow-auto p-4 space-y-3">
                    {fields.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400">
                            <FileText size={48} className="mb-2 opacity-30" />
                            <p className="text-sm">点击左侧添加字段</p>
                        </div>
                    ) : previewMode ? (
                        fields.map((field) => (
                            <div key={field.id} className="bg-gray-50 p-4 rounded-lg">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    {field.label} {field.required && <span className="text-red-500">*</span>}
                                </label>
                                {renderPreview(field)}
                            </div>
                        ))
                    ) : (
                        fields.map((field, idx) => (
                            <div
                                key={field.id}
                                onClick={() => setSelectedFieldId(field.id)}
                                className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${selectedFieldId === field.id
                                        ? 'border-blue-500 bg-blue-50'
                                        : 'border-gray-200 hover:border-gray-300 bg-white'
                                    }`}
                            >
                                <GripVertical size={16} className="text-gray-400 cursor-move" />
                                <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                        {React.createElement(fieldTypes.find(f => f.type === field.type)?.icon || Type, { size: 14, className: 'text-gray-400' })}
                                        <span className="font-medium text-gray-800">{field.label}</span>
                                        {field.required && <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded">必填</span>}
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1">{fieldTypes.find(f => f.type === field.type)?.label}</p>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button onClick={(e) => { e.stopPropagation(); moveField(idx, -1); }} className="p-1 hover:bg-gray-100 rounded" disabled={idx === 0}>
                                        <ChevronUp size={14} className={idx === 0 ? 'text-gray-300' : 'text-gray-500'} />
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); moveField(idx, 1); }} className="p-1 hover:bg-gray-100 rounded" disabled={idx === fields.length - 1}>
                                        <ChevronDown size={14} className={idx === fields.length - 1 ? 'text-gray-300' : 'text-gray-500'} />
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); removeField(field.id); }} className="p-1 hover:bg-red-50 text-red-500 rounded">
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Property Panel */}
            {selectedField && !previewMode && (
                <div className="w-64 bg-white rounded-xl border p-4 shrink-0 space-y-4">
                    <div className="flex items-center gap-2 pb-2 border-b">
                        <Settings size={16} className="text-gray-400" />
                        <h4 className="text-sm font-bold text-gray-700">字段属性</h4>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">字段标签</label>
                        <input
                            type="text"
                            value={selectedField.label}
                            onChange={(e) => updateField(selectedField.id, { label: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">占位文本</label>
                        <input
                            type="text"
                            value={selectedField.placeholder || ''}
                            onChange={(e) => updateField(selectedField.id, { placeholder: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg text-sm"
                        />
                    </div>

                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={selectedField.required}
                            onChange={(e) => updateField(selectedField.id, { required: e.target.checked })}
                            className="w-4 h-4 rounded"
                        />
                        必填字段
                    </label>

                    {selectedField.type === 'select' && (
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">选项 (每行一个)</label>
                            <textarea
                                value={(selectedField.options || []).join('\n')}
                                onChange={(e) => updateField(selectedField.id, { options: e.target.value.split('\n').filter(Boolean) })}
                                className="w-full px-3 py-2 border rounded-lg text-sm"
                                rows={4}
                            />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
