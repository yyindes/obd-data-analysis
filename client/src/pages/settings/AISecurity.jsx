import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Shield,
    Eye,
    CheckCircle,
    XCircle,
    Trash2,
    AlertTriangle,
    Activity,
    Plus
} from 'lucide-react';
import { toast } from 'react-hot-toast';

export default function AISecurity() {
    const [activeTab, setActiveTab] = useState('approvals'); // 'approvals' | 'watcher'
    const [approvals, setApprovals] = useState([]);
    const [rules, setRules] = useState([]);
    const [loading, setLoading] = useState(false);

    // Load Data
    const loadData = async () => {
        setLoading(true);
        try {
            if (activeTab === 'approvals') {
                const res = await axios.get('/api/ai/approvals');
                setApprovals(res.data.data || []);
            } else {
                const res = await axios.get('/api/ai/watcher/rules');
                setRules(res.data.data || []);
            }
        } catch (error) {
            console.error('Failed to load data', error);
            toast.error('数据加载失败');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
        // Poll for updates if viewing approvals (to see real-time requests)
        let timer;
        if (activeTab === 'approvals') {
            timer = setInterval(loadData, 5000);
        }
        return () => clearInterval(timer);
    }, [activeTab]);

    // Handle Approval
    const handleApproval = async (id, action) => {
        try {
            await axios.post(`/api/ai/approvals/${id}/action`, { action });
            toast.success(action === 'approve' ? '已批准' : '已拒绝');
            loadData();
        } catch (error) {
            toast.error('操作失败');
        }
    };

    // Handle Delete Rule
    const handleDeleteRule = async (id) => {
        if (!window.confirm('确定要删除此规则吗？')) return;
        try {
            await axios.delete(`/api/ai/watcher/rules/${id}`);
            toast.success('规则已删除');
            loadData();
        } catch (error) {
            toast.error('删除失败');
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <Shield className="w-8 h-8 text-blue-600" />
                        AI 安全与监控中心
                    </h1>
                    <p className="text-gray-500 mt-1">管理智能体的敏感操作权限与自主监控规则</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-4 border-b border-gray-200">
                <button
                    className={`pb-3 px-4 font-medium flex items-center gap-2 border-b-2 transition-colors ${activeTab === 'approvals'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    onClick={() => setActiveTab('approvals')}
                >
                    <CheckCircle size={18} />
                    待办审批
                    {approvals.length > 0 && (
                        <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full ml-1">
                            {approvals.length}
                        </span>
                    )}
                </button>
                <button
                    className={`pb-3 px-4 font-medium flex items-center gap-2 border-b-2 transition-colors ${activeTab === 'watcher'
                            ? 'border-purple-500 text-purple-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    onClick={() => setActiveTab('watcher')}
                >
                    <Eye size={18} />
                    动态感知规则
                </button>
            </div>

            {/* Content */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 min-h-[400px]">
                {loading && <div className="p-8 text-center text-gray-400">加载中...</div>}

                {!loading && activeTab === 'approvals' && (
                    <div className="p-6 space-y-4">
                        {approvals.length === 0 ? (
                            <div className="text-center py-20 text-gray-400">
                                <CheckCircle className="w-16 h-16 mx-auto mb-4 opacity-20" />
                                <p>当前没有待审批的请求</p>
                            </div>
                        ) : (
                            approvals.map(req => (
                                <div key={req.id} className="border border-yellow-200 bg-yellow-50 rounded-lg p-4 flex items-start justify-between">
                                    <div>
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded text-sm font-bold border border-yellow-200">
                                                {req.toolName}
                                            </span>
                                            <span className="text-xs text-gray-400">ID: {req.id}</span>
                                            <span className="text-xs text-gray-400">{new Date(req.created_at).toLocaleString()}</span>
                                        </div>
                                        <div className="text-gray-800 font-mono text-sm whitespace-pre-wrap bg-white p-3 rounded border border-yellow-100">
                                            {JSON.stringify(req.params, null, 2)}
                                        </div>
                                        <div className="mt-2 text-sm text-yellow-800 flex items-center gap-1">
                                            <AlertTriangle size={14} />
                                            <span>此操作可能影响系统稳定性，请确认无误后批准。</span>
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-2 ml-4">
                                        <button
                                            onClick={() => handleApproval(req.id, 'approve')}
                                            className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg shadow-sm flex items-center justify-center gap-2 transition-colors"
                                        >
                                            <CheckCircle size={16} /> 批准
                                        </button>
                                        <button
                                            onClick={() => handleApproval(req.id, 'reject')}
                                            className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg shadow-sm flex items-center justify-center gap-2 transition-colors"
                                        >
                                            <XCircle size={16} /> 拒绝
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {!loading && activeTab === 'watcher' && (
                    <div className="p-6">
                        <div className="flex justify-between items-center mb-6">
                            <p className="text-sm text-gray-500">
                                这些规则由智能体根据您的自然语言指令自动创建。每 5 分钟评估一次。
                            </p>
                            {/* Add Rule Button for Manual? */}
                            {/* <button className="btn btn-primary sm">添加</button> */}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {rules.map(rule => (
                                <div key={rule.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow relative group">
                                    <div className="flex items-start justify-between mb-2">
                                        <h3 className="font-bold text-gray-800">{rule.name}</h3>
                                        <button
                                            onClick={() => handleDeleteRule(rule.id)}
                                            className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                    <p className="text-sm text-gray-600 mb-3 min-h-[40px]">{rule.description}</p>

                                    <div className="bg-gray-50 p-2 rounded text-xs font-mono text-gray-500 break-all mb-3">
                                        {rule.condition_script}
                                    </div>

                                    <div className="flex items-center justify-between text-xs text-gray-400 border-t pt-2">
                                        <span className="flex items-center gap-1">
                                            <Activity size={12} />
                                            {rule.last_triggered_at ? `上次触发: ${new Date(rule.last_triggered_at).toLocaleString()}` : '尚未触发'}
                                        </span>
                                        <span className={rule.is_active ? 'text-green-500' : 'text-gray-400'}>
                                            {rule.is_active ? '运行中' : '已暂停'}
                                        </span>
                                    </div>
                                </div>
                            ))}

                            {rules.length === 0 && (
                                <div className="col-span-full text-center py-20 text-gray-400 border-2 border-dashed border-gray-100 rounded-xl">
                                    <Eye className="w-12 h-12 mx-auto mb-3 opacity-20" />
                                    <p>暂无监控规则</p>
                                    <p className="text-sm mt-2">试试对 AI 说："如果待办任务超过 5 个就提醒我"</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
