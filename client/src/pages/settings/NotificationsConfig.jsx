import { useState, useEffect } from 'react';
import { Bell, Mail, MessageSquare, Smartphone, Save, Clock, CheckCircle, Volume2, VolumeX } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function NotificationsConfig() {
    const [config, setConfig] = useState({
        email_enabled: true,
        email_digest: 'daily',
        push_enabled: true,
        push_types: ['task', 'approval', 'announcement'],
        quiet_hours_enabled: false,
        quiet_start: '22:00',
        quiet_end: '08:00',
        reminder_before: 30
    });
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        try {
            setSaving(true);
            await api.put('/settings/notifications-config', config);
            toast.success('配置已保存');
        } catch (error) {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const togglePushType = (type) => {
        setConfig(prev => ({
            ...prev,
            push_types: prev.push_types.includes(type)
                ? prev.push_types.filter(t => t !== type)
                : [...prev.push_types, type]
        }));
    };

    const pushTypes = [
        { id: 'task', label: '任务通知', desc: '任务分配、状态变更' },
        { id: 'approval', label: '审批通知', desc: '审批请求、结果反馈' },
        { id: 'announcement', label: '公告通知', desc: '新公告发布' },
        { id: 'schedule', label: '日程提醒', desc: '日程开始前提醒' },
        { id: 'email', label: '邮件通知', desc: '新邮件到达' },
    ];

    return (
        <div className="space-y-6">
            {/* 头部 */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">通知设置</h1>
                    <p className="text-gray-500 text-sm mt-1">配置系统通知和提醒方式</p>
                </div>
                <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50">
                    <Save size={18} />
                    {saving ? '保存中...' : '保存配置'}
                </button>
            </div>

            {/* 邮件通知 */}
            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Mail size={20} className="text-indigo-500" />
                    邮件通知
                </h3>
                <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                        <div>
                            <h4 className="font-medium text-gray-800">启用邮件通知</h4>
                            <p className="text-sm text-gray-500">重要消息通过邮件发送</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" checked={config.email_enabled} onChange={(e) => setConfig(prev => ({ ...prev, email_enabled: e.target.checked }))} className="sr-only peer" />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                    </div>
                    {config.email_enabled && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">邮件摘要频率</label>
                            <select
                                value={config.email_digest}
                                onChange={(e) => setConfig(prev => ({ ...prev, email_digest: e.target.value }))}
                                className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                            >
                                <option value="realtime">实时发送</option>
                                <option value="daily">每日摘要</option>
                                <option value="weekly">每周摘要</option>
                            </select>
                        </div>
                    )}
                </div>
            </div>

            {/* 推送通知 */}
            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Bell size={20} className="text-yellow-500" />
                    推送通知
                </h3>
                <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                        <div>
                            <h4 className="font-medium text-gray-800">启用推送通知</h4>
                            <p className="text-sm text-gray-500">在系统内接收实时通知</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" checked={config.push_enabled} onChange={(e) => setConfig(prev => ({ ...prev, push_enabled: e.target.checked }))} className="sr-only peer" />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                    </div>
                    {config.push_enabled && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {pushTypes.map(type => (
                                <div
                                    key={type.id}
                                    onClick={() => togglePushType(type.id)}
                                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${config.push_types.includes(type.id)
                                            ? 'border-indigo-500 bg-indigo-50'
                                            : 'border-gray-200 bg-white hover:border-gray-300'
                                        }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${config.push_types.includes(type.id) ? 'border-indigo-500 bg-indigo-500' : 'border-gray-300'
                                            }`}>
                                            {config.push_types.includes(type.id) && <CheckCircle size={12} className="text-white" />}
                                        </div>
                                        <span className="font-medium text-gray-800">{type.label}</span>
                                    </div>
                                    <p className="text-sm text-gray-500 mt-1 ml-7">{type.desc}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* 免打扰 */}
            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <VolumeX size={20} className="text-gray-500" />
                    免打扰时间
                </h3>
                <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                        <div>
                            <h4 className="font-medium text-gray-800">启用免打扰</h4>
                            <p className="text-sm text-gray-500">在指定时间段内暂停通知</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" checked={config.quiet_hours_enabled} onChange={(e) => setConfig(prev => ({ ...prev, quiet_hours_enabled: e.target.checked }))} className="sr-only peer" />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                    </div>
                    {config.quiet_hours_enabled && (
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">开始时间</label>
                                <input type="time" value={config.quiet_start} onChange={(e) => setConfig(prev => ({ ...prev, quiet_start: e.target.value }))} className="w-full px-4 py-2 border rounded-xl" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">结束时间</label>
                                <input type="time" value={config.quiet_end} onChange={(e) => setConfig(prev => ({ ...prev, quiet_end: e.target.value }))} className="w-full px-4 py-2 border rounded-xl" />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* 提醒设置 */}
            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Clock size={20} className="text-blue-500" />
                    提醒设置
                </h3>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">日程提前提醒（分钟）</label>
                    <select
                        value={config.reminder_before}
                        onChange={(e) => setConfig(prev => ({ ...prev, reminder_before: parseInt(e.target.value) }))}
                        className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value={5}>5分钟前</option>
                        <option value={15}>15分钟前</option>
                        <option value={30}>30分钟前</option>
                        <option value={60}>1小时前</option>
                    </select>
                </div>
            </div>
        </div>
    );
}
