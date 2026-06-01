import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Calendar, User, DollarSign, FileText, List, Hash, Clock } from 'lucide-react';

/**
 * DynamicForm Component
 * Renders form fields based on template configuration
 */
const DynamicForm = ({ fields, value, onChange, disabled }) => {
    const { user } = useAuth();

    const handleFieldChange = (name, fieldValue) => {
        onChange({
            ...value,
            [name]: fieldValue
        });
    };

    if (!fields || fields.length === 0) {
        return (
            <div className="bg-gray-50 rounded-2xl p-6 border border-dashed border-gray-200 text-center text-gray-400">
                <p className="text-sm italic">此流程未定义自定义表单字段，将使用默认说明文本。</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {fields.map((field) => {
                const Icon = field.icon ? (Hash) : FileText; // Default fallback
                const isRequired = field.required;

                return (
                    <div key={field.name} className={field.type === 'textarea' ? 'md:col-span-2' : ''}>
                        <label className="block text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
                            {field.label}
                            {isRequired && <span className="text-red-500">*</span>}
                        </label>

                        <div className="relative">
                            {field.type === 'text' && (
                                <input
                                    type="text"
                                    disabled={disabled}
                                    required={isRequired}
                                    value={value[field.name] || ''}
                                    onChange={(e) => handleFieldChange(field.name, e.target.value)}
                                    className="w-full px-5 py-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-medium"
                                    placeholder={field.placeholder || `请输入${field.label}`}
                                />
                            )}

                            {field.type === 'number' && (
                                <>
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                        <Hash size={16} />
                                    </div>
                                    <input
                                        type="number"
                                        disabled={disabled}
                                        required={isRequired}
                                        value={value[field.name] || ''}
                                        onChange={(e) => handleFieldChange(field.name, e.target.value)}
                                        className="w-full pl-12 pr-5 py-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-medium"
                                        placeholder={field.placeholder || '0'}
                                    />
                                </>
                            )}

                            {field.type === 'date' && (
                                <>
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                        <Calendar size={16} />
                                    </div>
                                    <input
                                        type="date"
                                        disabled={disabled}
                                        required={isRequired}
                                        value={value[field.name] || ''}
                                        onChange={(e) => handleFieldChange(field.name, e.target.value)}
                                        className="w-full pl-12 pr-5 py-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-medium"
                                    />
                                </>
                            )}

                            {field.type === 'select' && (
                                <select
                                    disabled={disabled}
                                    required={isRequired}
                                    value={value[field.name] || ''}
                                    onChange={(e) => handleFieldChange(field.name, e.target.value)}
                                    className="w-full px-5 py-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-medium appearance-none"
                                >
                                    <option value="">请选择{field.label}</option>
                                    {(field.options || []).map(opt => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                </select>
                            )}

                            {field.type === 'textarea' && (
                                <textarea
                                    disabled={disabled}
                                    required={isRequired}
                                    rows={4}
                                    value={value[field.name] || ''}
                                    onChange={(e) => handleFieldChange(field.name, e.target.value)}
                                    className="w-full px-5 py-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-medium"
                                    placeholder={field.placeholder || `请输入详细说明...`}
                                />
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default DynamicForm;
