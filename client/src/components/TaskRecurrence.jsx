/**
 * TaskRecurrence - 周期任务设置组件
 */

import { useState, useEffect } from 'react';
import { Repeat, Calendar, X, Check } from 'lucide-react';
import api from '../services/api';

const PRESETS = [
    { key: 'daily', label: '每天', description: '每天生成一个任务' },
    { key: 'weekdays', label: '工作日', description: '周一到周五' },
    { key: 'weekly', label: '每周', description: '每周一' },
    { key: 'biweekly', label: '每两周', description: '隔周执行' },
    { key: 'monthly', label: '每月', description: '每月1日' },
    { key: 'quarterly', label: '每季度', description: '每3个月' },
    { key: 'yearly', label: '每年', description: '每年1月1日' }
];

export default function TaskRecurrence({ taskId, currentRule = null, canEdit = false, onUpdate }) {
    const [isActive, setIsActive] = useState(!!currentRule);
    const [selectedPreset, setSelectedPreset] = useState('');
    const [endDate, setEndDate] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        // Detect current preset from rule
        if (currentRule) {
            const preset = PRESETS.find(p => currentRule.includes(p.key.toUpperCase()));
            if (preset) setSelectedPreset(preset.key);
        }
    }, [currentRule]);

    const handleSave = async () => {
        if (!selectedPreset) return;

        setSaving(true);
        try {
            await api.post(`/tasks/${taskId}/recurrence`, {
                preset: selectedPreset,
                end_date: endDate || null
            });
            setIsActive(true);
            setShowModal(false);
            onUpdate?.();
        } catch (error) {
            alert(error.response?.data?.error || '设置周期失败');
        } finally {
            setSaving(false);
        }
    };

    const handleRemove = async () => {
        if (!confirm('确定移除周期设置？已生成的任务不会被删除。')) return;

        try {
            await api.delete(`/tasks/${taskId}/recurrence`);
            setIsActive(false);
            setSelectedPreset('');
            onUpdate?.();
        } catch (error) {
            alert('移除周期失败');
        }
    };

    if (!canEdit && !isActive) return null;

    return (
        <>
            {/* Status Badge */}
            <div className="flex items-center gap-2">
                {isActive ? (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-purple-100 text-purple-700 rounded-full text-sm">
                        <Repeat className="w-4 h-4" />
                        <span>周期任务</span>
                        {canEdit && (
                            <button onClick={handleRemove} className="ml-1 hover:text-purple-900">
                                <X className="w-3 h-3" />
                            </button>
                        )}
                    </div>
                ) : canEdit ? (
                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-2 px-3 py-1.5 border border-gray-300 text-gray-600 rounded-full text-sm hover:bg-gray-50"
                    >
                        <Repeat className="w-4 h-4" />
                        <span>设为周期</span>
                    </button>
                ) : null}
            </div>

            {/* Settings Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
                        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                            <h3 className="font-semibold flex items-center gap-2">
                                <Repeat className="w-5 h-5 text-purple-500" />
                                设置周期任务
                            </h3>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-4 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    重复周期
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    {PRESETS.map(preset => (
                                        <button
                                            key={preset.key}
                                            onClick={() => setSelectedPreset(preset.key)}
                                            className={`p-3 text-left border rounded-lg transition-colors ${selectedPreset === preset.key
                                                ? 'border-purple-500 bg-purple-50 text-purple-700'
                                                : 'border-gray-200 hover:border-purple-300'
                                                }`}
                                        >
                                            <div className="font-medium text-sm">{preset.label}</div>
                                            <div className="text-xs text-gray-500">{preset.description}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    结束日期 (可选)
                                </label>
                                <div className="relative">
                                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                                    />
                                </div>
                                <p className="text-xs text-gray-500 mt-1">不设置则持续重复</p>
                            </div>
                        </div>

                        <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
                            <button
                                onClick={() => setShowModal(false)}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                            >
                                取消
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={!selectedPreset || saving}
                                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 flex items-center gap-2"
                            >
                                {saving ? '保存中...' : (
                                    <>
                                        <Check className="w-4 h-4" />
                                        确认
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
