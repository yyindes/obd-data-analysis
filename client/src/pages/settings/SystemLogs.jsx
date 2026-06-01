import { useState, useEffect } from 'react';
import {
  FileText, Search, Filter, RefreshCw, User, Calendar,
  LogIn, LogOut, Settings, Edit2, Trash2, Eye, Download,
  ChevronLeft, ChevronRight, Activity, TrendingUp
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from 'axios';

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
  getLogs: (params) => http.get('/settings/logs', { params }).then(r => r.data),
  getStats: () => http.get('/settings/logs/stats').then(r => r.data)
};

// 日志类型配置
const logTypes = {
  login: { label: '登录', icon: LogIn, color: 'bg-green-100 text-green-700' },
  logout: { label: '登出', icon: LogOut, color: 'bg-gray-100 text-gray-700' },
  create: { label: '创建', icon: Edit2, color: 'bg-blue-100 text-blue-700' },
  update: { label: '更新', icon: Edit2, color: 'bg-yellow-100 text-yellow-700' },
  delete: { label: '删除', icon: Trash2, color: 'bg-red-100 text-red-700' },
  view: { label: '查看', icon: Eye, color: 'bg-purple-100 text-purple-700' },
  config: { label: '配置', icon: Settings, color: 'bg-indigo-100 text-indigo-700' },
  export: { label: '导出', icon: Download, color: 'bg-cyan-100 text-cyan-700' },
};

export default function SystemLogs() {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({
    type: '',
    start_date: '',
    end_date: ''
  });
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadLogs();
    loadStats();
  }, [page, filters]);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const params = { page, limit: 20, ...filters };
      Object.keys(params).forEach(k => !params[k] && delete params[k]);
      const data = await api.getLogs(params);
      setLogs(data.data || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (error) {
      console.error('Load logs error:', error);
      toast.error('加载日志失败');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const data = await api.getStats();
      setStats(data);
    } catch (error) {
      console.error('Load stats error:', error);
    }
  };

  // 导出日志
  const handleExport = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (filters.type) params.append('type', filters.type);
      if (filters.start_date) params.append('start_date', filters.start_date);
      if (filters.end_date) params.append('end_date', filters.end_date);
      params.append('format', 'csv');

      const token = localStorage.getItem('oa_token_prod');
      const response = await fetch(`/api/settings/logs/export?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('导出失败');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `系统日志_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      toast.success('日志导出成功');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('导出失败');
    } finally {
      setExporting(false);
    }
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const getTypeConfig = (type) => {
    return logTypes[type] || { label: type, icon: Activity, color: 'bg-gray-100 text-gray-700' };
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="relative overflow-hidden bg-gradient-to-r from-gray-500 via-slate-500 to-zinc-500 rounded-2xl p-6 text-white">
        <div className="absolute inset-0 bg-grid-white/10" />
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
              <FileText size={32} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">系统日志</h1>
              <p className="text-white/80 mt-1">查看系统操作日志和审计追踪</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-all disabled:opacity-50"
            >
              <Download size={18} />
              {exporting ? '导出中...' : '导出日志'}
            </button>
            <button
              onClick={() => { loadLogs(); loadStats(); }}
              className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-all"
            >
              <RefreshCw size={18} />
              刷新
            </button>
          </div>
        </div>
      </div>

      {/* 统计卡片 */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">今日操作</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{stats.today_operations}</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl shadow-lg">
                <Activity className="text-white" size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">今日登录</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{stats.today_logins}</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl shadow-lg">
                <LogIn className="text-white" size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 col-span-2">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp size={18} className="text-gray-500" />
              <span className="text-sm font-medium text-gray-700">近7天趋势</span>
            </div>
            <div className="flex items-end justify-between h-16 gap-1">
              {stats.trend?.map((item, idx) => {
                const maxCount = Math.max(...stats.trend.map(t => t.count), 1);
                const height = (item.count / maxCount) * 100;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center">
                    <div
                      className="w-full bg-gradient-to-t from-blue-500 to-cyan-400 rounded-t"
                      style={{ height: `${Math.max(height, 5)}%` }}
                      title={`${item.date}: ${item.count}次`}
                    />
                    <span className="text-[10px] text-gray-400 mt-1">
                      {new Date(item.date).getDate()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 筛选条件 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-gray-400" />
            <span className="text-sm text-gray-600">筛选:</span>
          </div>
          <select
            value={filters.type}
            onChange={(e) => { setFilters({ ...filters, type: e.target.value }); setPage(1); }}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="">全部类型</option>
            {Object.entries(logTypes).map(([key, val]) => (
              <option key={key} value={key}>{val.label}</option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <Calendar size={16} className="text-gray-400" />
            <input
              type="date"
              value={filters.start_date}
              onChange={(e) => { setFilters({ ...filters, start_date: e.target.value }); setPage(1); }}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
            />
            <span className="text-gray-400">-</span>
            <input
              type="date"
              value={filters.end_date}
              onChange={(e) => { setFilters({ ...filters, end_date: e.target.value }); setPage(1); }}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
            />
          </div>
          {(filters.type || filters.start_date || filters.end_date) && (
            <button
              onClick={() => { setFilters({ type: '', start_date: '', end_date: '' }); setPage(1); }}
              className="text-sm text-blue-600 hover:text-blue-800"
            >
              清除筛选
            </button>
          )}
        </div>
      </div>

      {/* 日志列表 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
          <h2 className="font-bold text-gray-900 flex items-center">
            <FileText size={18} className="mr-2 text-gray-500" />
            操作日志
          </h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent" />
          </div>
        ) : logs.length > 0 ? (
          <>
            <div className="divide-y divide-gray-100">
              {logs.map((log, idx) => {
                const typeConfig = getTypeConfig(log.type);
                const Icon = typeConfig.icon;
                return (
                  <div key={log.id || idx} className="flex items-center gap-4 p-4 hover:bg-gray-50 transition-colors">
                    <div className={`p-2 rounded-lg ${typeConfig.color}`}>
                      <Icon size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">{log.action}</span>
                        <span className={`text-xs px-2 py-0.5 rounded ${typeConfig.color}`}>
                          {typeConfig.label}
                        </span>
                      </div>
                      {log.details && typeof log.details === 'object' && Object.keys(log.details).length > 0 && (
                        <p className="text-sm text-gray-500 mt-1 truncate">
                          {JSON.stringify(log.details).slice(0, 100)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <User size={14} />
                        <span>{log.real_name || log.username || '系统'}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar size={14} />
                        <span>{formatTime(log.created_at)}</span>
                      </div>
                      {log.ip && (
                        <span className="text-xs bg-gray-100 px-2 py-1 rounded">{log.ip}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 分页 */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 p-4 border-t">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg border hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="px-4 py-2 text-sm text-gray-600">
                  第 {page} / {totalPages} 页
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 rounded-lg border hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <FileText size={48} className="mb-4 opacity-50" />
            <p>暂无日志记录</p>
          </div>
        )}
      </div>
    </div>
  );
}
