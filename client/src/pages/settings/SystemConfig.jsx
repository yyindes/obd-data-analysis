import { useState, useEffect } from 'react';
import {
  Settings, Save, RefreshCw, Server, Shield, Upload, Bot,
  Globe, Mail, Database, Clock, Check, AlertCircle, Info
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from 'axios';
import { uploadAPI } from '../../services/api';

// API
const http = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' }
});
http.interceptors.request.use(config => {
  const token = localStorage.getItem('oa_token_prod');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const api = {
  getConfig: () => http.get('/settings/config').then(r => r.data),
  updateConfig: (configs) => http.put('/settings/config', configs).then(r => r.data),
  getSystemInfo: () => http.get('/settings/info').then(r => r.data)
};

// 配置分类
const categoryConfig = {
  general: { label: '基本设置', icon: Globe, color: 'from-blue-500 to-cyan-500' },
  security: { label: '安全设置', icon: Shield, color: 'from-red-500 to-pink-500' },
  upload: { label: '上传设置', icon: Upload, color: 'from-green-500 to-emerald-500' },
  ai: { label: 'AI 设置', icon: Bot, color: 'from-purple-500 to-violet-500' },
  email: { label: '邮件设置', icon: Mail, color: 'from-orange-500 to-amber-500' },
};

export default function SystemConfig() {
  const [configs, setConfigs] = useState({});
  const [systemInfo, setSystemInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [modified, setModified] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [configData, infoData] = await Promise.all([
        api.getConfig(),
        api.getSystemInfo()
      ]);
      setConfigs(configData);
      setSystemInfo(infoData);
    } catch (error) {
      console.error('Load config error:', error);
      toast.error('加载配置失败');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (key, value) => {
    setModified(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (Object.keys(modified).length === 0) {
      toast.error('没有修改');
      return;
    }
    try {
      setSaving(true);
      await api.updateConfig(modified);
      toast.success('配置已保存');
      setModified({});
      loadData();
    } catch (error) {
      toast.error('保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (e, key) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      setUploading(true);
      const res = await uploadAPI.uploadFile(file);
      handleChange(key, res.data.url);
      toast.success('图片上传成功');
    } catch (error) {
      toast.error('上传失败');
    } finally {
      setUploading(false);
    }
  };

  const getValue = (key, defaultValue = '') => {
    if (key in modified) return modified[key];
    // 从 configs 中查找
    for (const category of Object.values(configs)) {
      const item = category.find(c => c.key === key);
      if (item) return item.value;
    }
    return defaultValue;
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatUptime = (seconds) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (days > 0) return `${days}天 ${hours}小时`;
    if (hours > 0) return `${hours}小时 ${mins}分钟`;
    return `${mins}分钟`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  const renderConfigItem = (item) => {
    // Special case for system_logo (Logo Upload)
    if (item.key === 'system_logo' || item.description === '系统Logo') {
      return (
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-slate-100 rounded-lg border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
            <img
              src={getValue(item.key) ? `${getValue(item.key)}?t=${Date.now()}` : '/logo.png'}
              alt="Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex-1">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleUpload(e, item.key)}
              className="hidden"
              id={`upload-${item.key}`}
            />
            <label
              htmlFor={`upload-${item.key}`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50 cursor-pointer transition-colors"
            >
              <Upload size={16} />
              {uploading ? '上传中...' : '更换 Logo'}
            </label>
            <input
              type="text"
              value={getValue(item.key)}
              onChange={(e) => handleChange(item.key, e.target.value)}
              className="mt-2 w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="或输入图片地址"
            />
            <p className="text-xs text-gray-400 mt-1">支持 JPG, PNG. 上传后自动覆盖现有设置。</p>
          </div>
        </div>
      );
    }

    if (item.key === 'enable_registration') {
      return (
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name={item.key}
              checked={getValue(item.key) === 'true'}
              onChange={() => handleChange(item.key, 'true')}
              className="w-4 h-4 text-blue-600"
            />
            <span className="text-sm text-gray-600">允许</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name={item.key}
              checked={getValue(item.key) === 'false'}
              onChange={() => handleChange(item.key, 'false')}
              className="w-4 h-4 text-blue-600"
            />
            <span className="text-sm text-gray-600">禁止</span>
          </label>
        </div>
      );
    }

    if (item.key === 'max_upload_size') {
      return (
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={Math.round(getValue(item.key) / 1024 / 1024)}
            onChange={(e) => handleChange(item.key, String(e.target.value * 1024 * 1024))}
            className="w-24 px-3 py-2 border rounded-lg text-sm"
          />
          <span className="text-sm text-gray-500">MB</span>
          <span className="text-xs text-gray-400">
            (当前: {formatBytes(getValue(item.key))})
          </span>
        </div>
      );
    }

    if (item.key === 'session_timeout') {
      return (
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={Math.round(getValue(item.key) / 60)}
            onChange={(e) => handleChange(item.key, String(e.target.value * 60))}
            className="w-24 px-3 py-2 border rounded-lg text-sm"
          />
          <span className="text-sm text-gray-500">分钟</span>
        </div>
      );
    }

    // Default Text Input
    return (
      <input
        type="text"
        value={getValue(item.key)}
        onChange={(e) => handleChange(item.key, e.target.value)}
        className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
        placeholder={item.key}
      />
    );
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="relative overflow-hidden bg-gradient-to-r from-gray-600 via-slate-600 to-zinc-600 rounded-2xl p-6 text-white">
        <div className="absolute inset-0 bg-grid-white/10" />
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
              <Settings size={32} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">系统配置</h1>
              <p className="text-white/80 mt-1">管理系统参数和配置项</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-all"
            >
              <RefreshCw size={18} />
              刷新
            </button>
            <button
              onClick={handleSave}
              disabled={Object.keys(modified).length === 0 || saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-white text-gray-700 rounded-xl hover:shadow-lg transition-all font-medium disabled:opacity-50"
            >
              <Save size={18} />
              {saving ? '保存中...' : '保存配置'}
            </button>
          </div>
        </div>
      </div>

      {/* 系统信息 */}
      {systemInfo && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <h3 className="font-bold text-gray-900 mb-4 flex items-center">
            <Server size={18} className="mr-2 text-gray-500" />
            系统信息
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className="p-3 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500">系统版本</p>
              <p className="font-medium text-gray-900">{systemInfo.version}</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500">数据库</p>
              <p className="font-medium text-gray-900">{systemInfo.database?.toUpperCase()}</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500">Node 版本</p>
              <p className="font-medium text-gray-900">{systemInfo.node_version}</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500">运行时间</p>
              <p className="font-medium text-gray-900">{formatUptime(systemInfo.uptime)}</p>
            </div>
            <div className="p-3 bg-blue-50 rounded-xl">
              <p className="text-xs text-blue-600">用户数</p>
              <p className="font-medium text-blue-700">{systemInfo.users}</p>
            </div>
            <div className="p-3 bg-green-50 rounded-xl">
              <p className="text-xs text-green-600">文档数</p>
              <p className="font-medium text-green-700">{systemInfo.documents}</p>
            </div>
          </div>
        </div>
      )}

      {/* 配置分类 */}
      <div className="grid lg:grid-cols-2 gap-6">
        {Object.entries(categoryConfig).map(([category, config]) => {
          const Icon = config.icon;
          const items = configs[category] || [];

          return (
            <div key={category} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className={`px-5 py-4 bg-gradient-to-r ${config.color}`}>
                <h3 className="font-bold text-white flex items-center">
                  <Icon size={18} className="mr-2" />
                  {config.label}
                </h3>
              </div>
              <div className="p-5 space-y-4">
                {items.length > 0 ? items.map((item) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 flex items-center gap-1">
                        {item.description || item.key}
                        {item.key in modified && (
                          <span className="text-xs text-orange-500">(已修改)</span>
                        )}
                      </label>
                    </div>
                    {renderConfigItem(item)}
                  </div>
                )) : (
                  <div className="text-center py-8 text-gray-400">
                    <Info size={24} className="mx-auto mb-2" />
                    <p className="text-sm">暂无配置项</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 修改提示 */}
      {Object.keys(modified).length > 0 && (
        <div className="fixed bottom-6 right-24 bg-orange-500 text-white px-6 py-3 rounded-xl shadow-lg flex items-center gap-3 z-40">
          <AlertCircle size={20} />
          <span>有 {Object.keys(modified).length} 项配置已修改</span>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-1.5 bg-white text-orange-600 rounded-lg font-medium hover:bg-orange-50 transition-colors"
          >
            保存
          </button>
        </div>
      )}
    </div>
  );
}
