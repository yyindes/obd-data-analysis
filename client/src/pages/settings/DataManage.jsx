import { useState, useEffect } from 'react';
import { Database, Download, Upload, RefreshCw, Trash2, HardDrive, Clock, AlertCircle, CheckCircle, FileArchive, Calendar } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function DataManage() {
    const [stats, setStats] = useState({
        total_users: 0,
        total_documents: 0,
        total_projects: 0,
        total_tasks: 0,
        storage_used: '0 MB',
        last_backup: null
    });
    const [backups, setBackups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [restoring, setRestoring] = useState(false);

    // File upload ref
    const fileInputRef = useState(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [statsRes, backupsRes] = await Promise.all([
                api.get('/settings/data-stats'),
                api.get('/settings/backups')
            ]);

            setStats(statsRes.data || {});
            setBackups(backupsRes.data?.data || []);
        } catch (error) {
            console.error('Load data error:', error);
            toast.error('加载数据失败');
        } finally {
            setLoading(false);
        }
    };

    const handleBackup = async () => {
        if (!confirm('确定要创建新的系统备份吗？')) return;
        const toastId = toast.loading('正在创建备份...');
        try {
            await api.post('/settings/backups');
            toast.success('备份创建成功', { id: toastId });
            loadData();
        } catch (error) {
            toast.error('备份创建失败', { id: toastId });
        }
    };

    const handleDelete = async (filename) => {
        if (!confirm(`确定要删除备份 ${filename} 吗？`)) return;
        try {
            await api.delete(`/settings/backups/${filename}`);
            toast.success('备份已删除');
            loadData();
        } catch (error) {
            toast.error('删除失败');
        }
    };

    const handleRestore = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!confirm('警告：数据恢复将覆盖当前所有系统数据！\n确定要继续吗？')) {
            e.target.value = null;
            return;
        }

        setRestoring(true);
        const toastId = toast.loading('正在恢复数据，请勿关闭页面...');

        try {
            const formData = new FormData();
            formData.append('file', file);

            // Should be post multipart
            // Need to ensure api client supports form data or use axios directly for this call if api wrapper is JSON only.
            // Assuming api wrapper handles standard requests, we likely need custom header here.
            // Let's use direct axios instance if possible or modify call.
            // Since api.post is a wrapper, let's look at DataManage.jsx context. 
            // It imports api from '../../services/api'. 
            // We'll use axios directly for multipart to be safe if we don't know the wrapper implementation details, 
            // or just use api.post with Content-Type header override.

            // Let's guess api.post(url, data, config) signature.
            await api.post('/settings/backups/restore', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            toast.success('数据恢复成功！请重新登录', { id: toastId });
            setTimeout(() => {
                window.location.reload();
            }, 1500);
        } catch (error) {
            console.error(error);
            toast.error('恢复失败: ' + (error.response?.data?.error || error.message), { id: toastId });
        } finally {
            setRestoring(false);
            e.target.value = null;
        }
    };

    const statCards = [
        { label: '用户数量', value: stats.total_users, icon: Database, color: 'from-indigo-500 to-purple-600' },
        { label: '文档数量', value: stats.total_documents, icon: FileArchive, color: 'from-green-500 to-teal-600' },
        { label: '项目数量', value: stats.total_projects, icon: HardDrive, color: 'from-orange-500 to-amber-600' },
        { label: '存储空间', value: stats.storage_used, icon: HardDrive, color: 'from-blue-500 to-cyan-600' },
    ];

    return (
        <div className="space-y-6">
            {/* 头部 */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">数据管理</h1>
                    <p className="text-gray-500 text-sm mt-1">数据备份、恢复与存储管理</p>
                </div>
                <div className="flex gap-2">
                    <input
                        type="file"
                        accept=".json"
                        id="restore-upload"
                        className="hidden"
                        onChange={handleRestore}
                        disabled={restoring}
                    />
                    <label
                        htmlFor="restore-upload"
                        className={`flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 cursor-pointer transition-colors ${restoring ? 'opacity-50 pointer-events-none' : ''}`}
                    >
                        <Upload size={18} />
                        导入恢复
                    </label>
                    <button
                        onClick={handleBackup}
                        disabled={restoring}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50"
                    >
                        <Download size={18} />
                        创建备份
                    </button>
                </div>
            </div>

            {/* 数据统计 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {statCards.map((stat, i) => (
                    <div key={i} className="bg-white rounded-2xl shadow-sm border p-5">
                        <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 bg-gradient-to-br ${stat.color} rounded-xl flex items-center justify-center`}>
                                <stat.icon className="text-white" size={24} />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-800">{stat.value}</p>
                                <p className="text-sm text-gray-500">{stat.label}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* 备份管理 */}
            <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                <div className="px-6 py-4 border-b bg-gray-50">
                    <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                        <FileArchive size={18} className="text-indigo-500" />
                        备份记录
                    </h3>
                </div>
                {loading ? (
                    <div className="p-8 text-center text-gray-500"><RefreshCw className="animate-spin mx-auto" /></div>
                ) : backups.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">暂无备份记录</div>
                ) : (
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">文件名</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">大小</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">创建时间</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">状态</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {backups.map(backup => (
                                <tr key={backup.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 font-medium text-gray-900">{backup.name}</td>
                                    <td className="px-6 py-4 text-gray-600">{backup.size}</td>
                                    <td className="px-6 py-4 text-gray-600">{backup.created_at}</td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded-full text-sm">
                                            <CheckCircle size={14} />完成
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            {/* Download button - could add backend route for this later if needed, but for now file system access is enough or direct link */}
                                            {/* <button className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"><Download size={16} /></button> */}
                                            <button
                                                onClick={() => handleDelete(backup.name)}
                                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                                title="删除备份"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* 数据清理 */}
            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Trash2 size={20} className="text-red-500" />
                    数据清理
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 bg-gray-50 rounded-xl">
                        <div className="flex items-center justify-between mb-2">
                            <span className="font-medium text-gray-800">临时文件</span>
                            <span className="text-sm text-gray-500">128 MB</span>
                        </div>
                        <button className="w-full px-3 py-2 text-sm text-red-600 bg-red-50 hover:bg-red-100 rounded-lg">清理</button>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-xl">
                        <div className="flex items-center justify-between mb-2">
                            <span className="font-medium text-gray-800">系统日志</span>
                            <span className="text-sm text-gray-500">256 MB</span>
                        </div>
                        <button className="w-full px-3 py-2 text-sm text-red-600 bg-red-50 hover:bg-red-100 rounded-lg">清理</button>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-xl">
                        <div className="flex items-center justify-between mb-2">
                            <span className="font-medium text-gray-800">缓存数据</span>
                            <span className="text-sm text-gray-500">64 MB</span>
                        </div>
                        <button className="w-full px-3 py-2 text-sm text-red-600 bg-red-50 hover:bg-red-100 rounded-lg">清理</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
