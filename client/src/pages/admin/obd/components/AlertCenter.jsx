import React, { useState, useEffect, useCallback } from 'react';
import { Bell, AlertTriangle, AlertCircle, CheckCircle, X, RefreshCw, Settings, Filter, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';

/**
 * AlertCenter - 告警中心组件
 * 显示车辆异常告警，支持筛选、标记已读、清除
 */
const AlertCenter = ({ isOpen, onClose }) => {
    const { vehicles, config } = useOBD();
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState('all'); // 'all' | 'critical' | 'warning' | 'info'

    // 模拟获取告警数据（实际应从后端 API 获取）
    const fetchAlerts = useCallback(async () => {
        setLoading(true);
        try {
            // TODO: 替换为实际 API 调用
            // const res = await fetch('/api/obd/alerts', { headers: { 'Authorization': `Bearer ${token}` } });

            // 模拟数据
            const mockAlerts = [
                { id: 1, vin: vehicles[0] || 'DEMO_VIN', type: 'critical', title: 'SCR 效率过低', message: 'SCR 转化效率低于 50%，需检查尿素系统', time: new Date().toISOString(), read: false },
                { id: 2, vin: vehicles[1] || 'DEMO_VIN2', type: 'warning', title: 'NOx 排放超标', message: '瞬时 NOx 排放超过 400ppm', time: new Date(Date.now() - 3600000).toISOString(), read: false },
                { id: 3, vin: vehicles[0] || 'DEMO_VIN', type: 'info', title: '保养提醒', message: '距离下次保养还有 500km', time: new Date(Date.now() - 7200000).toISOString(), read: true },
                { id: 4, vin: vehicles[2] || 'DEMO_VIN3', type: 'warning', title: '水温异常', message: '发动机水温持续高于 95°C', time: new Date(Date.now() - 86400000).toISOString(), read: false },
            ];

            setAlerts(mockAlerts);
        } catch (error) {
            console.error('获取告警失败:', error);
            toast.error('获取告警失败');
        } finally {
            setLoading(false);
        }
    }, [vehicles]);

    useEffect(() => {
        if (isOpen) fetchAlerts();
    }, [isOpen, fetchAlerts]);

    // 标记已读
    const markAsRead = (id) => {
        setAlerts(prev => prev.map(a => a.id === id ? { ...a, read: true } : a));
    };

    // 清除告警
    const dismissAlert = (id) => {
        setAlerts(prev => prev.filter(a => a.id !== id));
    };

    // 清除全部
    const clearAll = () => {
        setAlerts([]);
        toast.success('已清除所有告警');
    };

    // 筛选后的告警
    const filteredAlerts = filter === 'all'
        ? alerts
        : alerts.filter(a => a.type === filter);

    const unreadCount = alerts.filter(a => !a.read).length;

    const typeStyles = {
        critical: { bg: 'bg-rose-500/10', border: 'border-rose-500/30', text: 'text-rose-400', icon: AlertTriangle },
        warning: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', icon: AlertCircle },
        info: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', text: 'text-blue-400', icon: Bell },
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-end p-4 animate-in fade-in duration-200" onClick={onClose}>
            <div
                className="w-full max-w-md h-[calc(100vh-32px)] bg-slate-900 rounded-2xl border border-white/10 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300"
                onClick={e => e.stopPropagation()}
            >
                {/* 头部 */}
                <div className="shrink-0 p-4 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-rose-500/10 rounded-lg border border-rose-500/20">
                            <Bell size={18} className="text-rose-400" />
                        </div>
                        <div>
                            <h3 className="font-bold text-white">告警中心</h3>
                            <p className="text-[10px] text-slate-500 font-mono">
                                {unreadCount > 0 ? `${unreadCount} 条未读` : '暂无未读告警'}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={fetchAlerts} className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5" title="刷新">
                            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button onClick={clearAll} className="p-2 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-rose-500/10" title="清除全部">
                            <Trash2 size={16} />
                        </button>
                        <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5" title="关闭">
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* 筛选器 */}
                <div className="shrink-0 p-3 border-b border-white/5 flex gap-2">
                    {[
                        { key: 'all', label: '全部' },
                        { key: 'critical', label: '严重' },
                        { key: 'warning', label: '警告' },
                        { key: 'info', label: '提示' },
                    ].map(f => (
                        <button
                            key={f.key}
                            onClick={() => setFilter(f.key)}
                            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${filter === f.key
                                    ? 'bg-cyan-500/20 text-cyan-400'
                                    : 'text-slate-500 hover:text-white hover:bg-white/5'
                                }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>

                {/* 告警列表 */}
                <div className="flex-1 overflow-y-auto">
                    {loading ? (
                        <div className="flex items-center justify-center h-32">
                            <div className="w-8 h-8 border-2 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin" />
                        </div>
                    ) : filteredAlerts.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-32 text-slate-500">
                            <CheckCircle size={32} className="mb-2 opacity-50" />
                            <p className="text-sm">暂无告警</p>
                        </div>
                    ) : (
                        <div className="p-3 space-y-2">
                            {filteredAlerts.map(alert => {
                                const style = typeStyles[alert.type] || typeStyles.info;
                                const IconComponent = style.icon;
                                return (
                                    <div
                                        key={alert.id}
                                        className={`p-3 rounded-xl border ${style.bg} ${style.border} ${!alert.read ? 'ring-1 ring-white/10' : 'opacity-70'}`}
                                        onClick={() => markAsRead(alert.id)}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <IconComponent size={14} className={style.text} />
                                                <span className={`text-xs font-bold ${style.text}`}>{alert.title}</span>
                                            </div>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); dismissAlert(alert.id); }}
                                                className="text-slate-600 hover:text-white"
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                        <p className="text-[11px] text-slate-400 mt-1 pl-6">{alert.message}</p>
                                        <div className="flex items-center justify-between mt-2 pl-6">
                                            <span className="text-[9px] text-slate-600 font-mono">{alert.vin?.substring(0, 12)}</span>
                                            <span className="text-[9px] text-slate-600">{new Date(alert.time).toLocaleString()}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AlertCenter;
