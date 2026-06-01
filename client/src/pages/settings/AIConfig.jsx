import { useState, useEffect } from 'react';
import { Bot, Save, RefreshCw, Cpu, Database, Zap, Settings, AlertCircle, CheckCircle, Sliders } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function AIConfig() {
    const [config, setConfig] = useState({
        model_name: 'qwen2.5:14b',
        api_base_url: 'http://localhost:11434',
        max_tokens: 4096,
        temperature: 0.7,
        rag_enabled: true,
        rag_top_k: 5,
        rag_threshold: 0.6,
        tools_enabled: true
    });
    const [status, setStatus] = useState({ ollama: 'unknown', rag: 'unknown' });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadConfig();
        checkStatus();
    }, []);

    const loadConfig = async () => {
        try {
            const res = await api.get('/settings/ai-config');
            if (res.data) setConfig(prev => ({ ...prev, ...res.data }));
        } catch (error) {
            console.error('Load config error:', error);
        } finally {
            setLoading(false);
        }
    };

    const checkStatus = async () => {
        try {
            const res = await api.get('/ai/health');
            setStatus({
                ollama: res.data?.ollama === 'connected' ? 'connected' : 'disconnected',
                rag: res.data?.rag === 'enabled' ? 'enabled' : 'disabled'
            });
        } catch (error) {
            setStatus({ ollama: 'disconnected', rag: 'disabled' });
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            await api.put('/settings/ai-config', config);
            toast.success('配置已保存');
        } catch (error) {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const statusColors = { connected: 'text-green-500', enabled: 'text-green-500', disconnected: 'text-red-500', disabled: 'text-gray-400', unknown: 'text-gray-400' };
    const statusLabels = { connected: '已连接', enabled: '已启用', disconnected: '未连接', disabled: '已禁用', unknown: '检测中...' };

    if (loading) return <div className="flex items-center justify-center h-64"><RefreshCw className="animate-spin text-indigo-500" /></div>;

    return (
        <div className="space-y-6">
            {/* 头部 */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">AI配置</h1>
                    <p className="text-gray-500 text-sm mt-1">配置AI模型和智能分析参数</p>
                </div>
                <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50">
                    <Save size={18} />
                    {saving ? '保存中...' : '保存配置'}
                </button>
            </div>

            {/* 状态卡片 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl shadow-sm border p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
                                <Bot className="text-white" size={24} />
                            </div>
                            <div>
                                <h3 className="font-semibold text-gray-800">Ollama 服务</h3>
                                <p className="text-sm text-gray-500">{config.model_name}</p>
                            </div>
                        </div>
                        <div className={`flex items-center gap-1 ${statusColors[status.ollama]}`}>
                            {status.ollama === 'connected' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
                            <span className="text-sm font-medium">{statusLabels[status.ollama]}</span>
                        </div>
                    </div>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-teal-600 rounded-xl flex items-center justify-center">
                                <Database className="text-white" size={24} />
                            </div>
                            <div>
                                <h3 className="font-semibold text-gray-800">RAG 知识库</h3>
                                <p className="text-sm text-gray-500">向量检索增强</p>
                            </div>
                        </div>
                        <div className={`flex items-center gap-1 ${statusColors[status.rag]}`}>
                            {status.rag === 'enabled' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
                            <span className="text-sm font-medium">{statusLabels[status.rag]}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* 模型配置 */}
            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Cpu size={20} className="text-indigo-500" />
                    模型配置
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">模型名称</label>
                        <input
                            type="text"
                            value={config.model_name}
                            onChange={(e) => setConfig(prev => ({ ...prev, model_name: e.target.value }))}
                            className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">API地址</label>
                        <input
                            type="text"
                            value={config.api_base_url}
                            onChange={(e) => setConfig(prev => ({ ...prev, api_base_url: e.target.value }))}
                            className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">最大Token数</label>
                        <input
                            type="number"
                            value={config.max_tokens}
                            onChange={(e) => setConfig(prev => ({ ...prev, max_tokens: parseInt(e.target.value) }))}
                            className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">温度 (0-1)</label>
                        <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="1"
                            value={config.temperature}
                            onChange={(e) => setConfig(prev => ({ ...prev, temperature: parseFloat(e.target.value) }))}
                            className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                </div>
            </div>

            {/* RAG配置 */}
            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Database size={20} className="text-green-500" />
                    RAG 知识库配置
                </h3>
                <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                        <div>
                            <h4 className="font-medium text-gray-800">启用RAG检索</h4>
                            <p className="text-sm text-gray-500">在回答问题时检索知识库</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={config.rag_enabled}
                                onChange={(e) => setConfig(prev => ({ ...prev, rag_enabled: e.target.checked }))}
                                className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Top K (检索数量)</label>
                            <input
                                type="number"
                                value={config.rag_top_k}
                                onChange={(e) => setConfig(prev => ({ ...prev, rag_top_k: parseInt(e.target.value) }))}
                                className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">相似度阈值</label>
                            <input
                                type="number"
                                step="0.1"
                                min="0"
                                max="1"
                                value={config.rag_threshold}
                                onChange={(e) => setConfig(prev => ({ ...prev, rag_threshold: parseFloat(e.target.value) }))}
                                className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* 工具配置 */}
            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Zap size={20} className="text-yellow-500" />
                    工具配置
                </h3>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                    <div>
                        <h4 className="font-medium text-gray-800">启用AI工具</h4>
                        <p className="text-sm text-gray-500">允许AI调用系统工具（日程、任务、查询等）</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input
                            type="checkbox"
                            checked={config.tools_enabled}
                            onChange={(e) => setConfig(prev => ({ ...prev, tools_enabled: e.target.checked }))}
                            className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                </div>
            </div>
        </div>
    );
}
