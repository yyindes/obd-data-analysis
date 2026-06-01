import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { recruitmentAPI } from '../../services/api';
import {
    UserPlus, Search, Briefcase, MapPin, Clock, Users, Eye,
    Phone, Mail, FileText, Calendar, Bot, Sparkles, RefreshCw,
    CheckCircle, XCircle, AlertCircle, Filter, ChevronDown,
    User, Star, Building, DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';

// 候选人状态配置
const APPLICATION_STATUS = {
    pending: { label: '待处理', color: 'bg-gray-100 text-gray-600', dot: 'bg-gray-500' },
    screening: { label: '筛选中', color: 'bg-yellow-100 text-yellow-600', dot: 'bg-yellow-500' },
    interview: { label: '待面试', color: 'bg-blue-100 text-blue-600', dot: 'bg-blue-500' },
    offer: { label: '已发Offer', color: 'bg-green-100 text-green-600', dot: 'bg-green-500' },
    rejected: { label: '已拒绝', color: 'bg-red-100 text-red-600', dot: 'bg-red-500' },
    hired: { label: '已入职', color: 'bg-purple-100 text-purple-600', dot: 'bg-purple-500' }
};

export default function RecruitmentList() {
    const { user } = useAuth();
    const [applications, setApplications] = useState([]);
    const [stats, setStats] = useState({ total: 0, pending: 0, screening: 0, interview: 0, offer: 0, rejected: 0, hired: 0 });
    const [positions, setPositions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedApp, setSelectedApp] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [showInterviewModal, setShowInterviewModal] = useState(false);
    const [interviewForm, setInterviewForm] = useState({ interviewTime: '', interviewLocation: '' });

    // 筛选条件
    const [filters, setFilters] = useState({
        status: 'all',
        search: ''
    });

    useEffect(() => {
        loadData();
    }, [filters]);

    const loadData = async () => {
        setLoading(true);
        try {
            // 并行加载数据
            const [appsRes, statsRes, positionsRes] = await Promise.all([
                recruitmentAPI.getApplications({
                    status: filters.status !== 'all' ? filters.status : undefined,
                    search: filters.search || undefined,
                    page: 1,
                    limit: 1000 // 获取足够多的数据以进行前端分组
                }),
                recruitmentAPI.getStats(),
                recruitmentAPI.getJobPositions()
            ]);

            setApplications(appsRes.data?.data?.data || []);
            setStats(statsRes.data?.data || {});
            setPositions(positionsRes.data?.data || []);
        } catch (error) {
            console.error('Load data error:', error);
            toast.error('加载失败');
        } finally {
            setLoading(false);
        }
    };

    const handleStatusChange = async (id, newStatus) => {
        try {
            await recruitmentAPI.updateStatus(id, newStatus);
            toast.success('状态已更新');
            loadData();
        } catch (error) {
            toast.error('更新失败');
        }
    };

    const handleScheduleInterview = async () => {
        if (!selectedApp || !interviewForm.interviewTime) {
            toast.error('请选择面试时间');
            return;
        }
        try {
            await recruitmentAPI.scheduleInterview(selectedApp.id, interviewForm);
            toast.success('面试已安排');
            setShowInterviewModal(false);
            setInterviewForm({ interviewTime: '', interviewLocation: '' });
            loadData();
        } catch (error) {
            toast.error('安排失败');
        }
    };

    const openDetail = (app) => {
        setSelectedApp(app);
        setShowDetailModal(true);
    };

    const openInterviewModal = (app) => {
        setSelectedApp(app);
        setShowInterviewModal(true);
    };

    // 统计卡片配置
    const statCards = [
        { key: 'total', label: '总简历', value: stats.total || 0, color: 'from-blue-500 to-cyan-500', icon: FileText },
        { key: 'pending', label: '待处理', value: stats.pending || 0, color: 'from-gray-500 to-slate-500', icon: AlertCircle },
        { key: 'screening', label: '筛选中', value: stats.screening || 0, color: 'from-yellow-500 to-orange-500', icon: Search },
        { key: 'interview', label: '待面试', value: stats.interview || 0, color: 'from-blue-500 to-indigo-500', icon: Calendar },
        { key: 'offer', label: '已发Offer', value: stats.offer || 0, color: 'from-green-500 to-emerald-500', icon: CheckCircle },
        { key: 'hired', label: '已入职', value: stats.hired || 0, color: 'from-purple-500 to-pink-500', icon: Star }
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="relative bg-gradient-to-r from-pink-500 via-rose-500 to-red-500 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 rounded-xl"><UserPlus size={32} /></div>
                        <div>
                            <h1 className="text-2xl font-bold">招聘管理</h1>
                            <p className="text-white/80 mt-1">简历筛选、面试安排、Offer管理</p>
                        </div>
                    </div>
                    <button
                        onClick={loadData}
                        className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                    >
                        <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                        <span>刷新</span>
                    </button>
                </div>
            </div>

            {/* 统计卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {statCards.map(stat => (
                    <div
                        key={stat.key}
                        onClick={() => setFilters(f => ({ ...f, status: stat.key === 'total' ? 'all' : stat.key }))}
                        className={`bg-gradient-to-br ${stat.color} rounded-xl p-4 text-white cursor-pointer hover:scale-105 transition-transform ${(filters.status === stat.key || (stat.key === 'total' && filters.status === 'all'))
                            ? 'ring-4 ring-white/50' : ''
                            }`}
                    >
                        <div className="flex items-center justify-between">
                            <stat.icon size={20} className="opacity-80" />
                            <span className="text-2xl font-bold">{stat.value}</span>
                        </div>
                        <div className="mt-2 text-sm opacity-90">{stat.label}</div>
                    </div>
                ))}
            </div>

            {/* 筛选栏 */}
            <div className="bg-white rounded-xl border p-4 flex flex-wrap gap-4 items-center">
                <div className="flex items-center gap-2">
                    <Filter size={18} className="text-gray-400" />
                    <span className="text-gray-600 font-medium">筛选:</span>
                </div>

                {/* 项目筛选已移除，改为按项目分组展示 */}

                <div className="flex-1 max-w-xs">
                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="搜索姓名、电话..."
                            value={filters.search}
                            onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
                            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-pink-500"
                        />
                    </div>
                </div>
            </div>

            {/* 简历列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-pink-500 border-t-transparent" />
                </div>
            ) : (applications.length === 0 && positions.length === 0) ? (
                <div className="bg-white rounded-xl border p-12 text-center">
                    <FileText size={48} className="mx-auto text-gray-300 mb-4" />
                    <p className="text-gray-500">暂无简历数据</p>
                    <p className="text-gray-400 text-sm mt-1">
                        简历将从官网「信息公示 → 员工招聘」项目关联的投递入口自动同步
                    </p>
                </div>
            ) : (
                <div className="space-y-8">
                    {/* 简历列表 - 按项目分组 */}
                    {positions.concat([{ id: 'other', title: '其他/未归类项目' }]).map(project => {
                        const projectApps = applications.filter(app => {
                            if (project.id === 'other') {
                                return !app.project_id || !positions.find(p => p.id === app.project_id);
                            }
                            return app.project_id === project.id;
                        });

                        // 只有当有匹配的简历，或者不是"其他"类别时才显示（即显示所有正式项目，即使为空，方便知晓哪些项目没简历；但不显示空的"其他"）
                        if (project.id === 'other' && projectApps.length === 0) return null;

                        return (
                            <div key={project.id} className="bg-white rounded-xl border overflow-hidden shadow-sm">
                                <div className="px-6 py-4 border-b bg-gray-50 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <Briefcase className="text-pink-500" size={20} />
                                        <h3 className="font-bold text-gray-800 text-lg">{project.title}</h3>
                                        <span className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full text-xs font-semibold">
                                            {projectApps.length}
                                        </span>
                                    </div>
                                </div>

                                {projectApps.length === 0 ? (
                                    <div className="p-8 text-center text-gray-400">
                                        <p className="text-sm">该项目暂无投递记录</p>
                                    </div>
                                ) : (
                                    <table className="w-full">
                                        <thead className="bg-gray-50/50 border-b">
                                            <tr>
                                                <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500">候选人</th>
                                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">应聘岗位</th>
                                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">联系方式</th>
                                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">状态</th>
                                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">投递时间</th>
                                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">操作</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {projectApps.map(app => (
                                                <tr key={app.id} className="hover:bg-gray-50/80 transition-colors">
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-rose-500 rounded-full flex items-center justify-center text-white font-medium shadow-sm">
                                                                {app.name?.charAt(0) || '?'}
                                                            </div>
                                                            <div>
                                                                <div className="font-medium text-gray-900">{app.name}</div>
                                                                {app.expected_salary && (
                                                                    <div className="text-xs text-gray-500 mt-0.5">期望: {app.expected_salary}</div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-4">
                                                        <div className="text-gray-700 font-medium text-sm">{app.job_title || '-'}</div>
                                                    </td>
                                                    <td className="px-4 py-4">
                                                        <div className="text-sm text-gray-600 flex items-center gap-1.5">
                                                            <Phone size={14} className="text-gray-400" /> {app.phone}
                                                        </div>
                                                        {app.email && (
                                                            <div className="text-xs text-gray-500 flex items-center gap-1.5 mt-1.5">
                                                                <Mail size={14} className="text-gray-400" /> {app.email}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="text-center px-4 py-4">
                                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full ${APPLICATION_STATUS[app.status]?.color || 'bg-gray-100'}`}>
                                                            <span className={`w-1.5 h-1.5 rounded-full ${APPLICATION_STATUS[app.status]?.dot || 'bg-gray-500'}`}></span>
                                                            {APPLICATION_STATUS[app.status]?.label || app.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-4 text-sm text-gray-500">
                                                        {new Date(app.created_at).toLocaleDateString('zh-CN')}
                                                    </td>
                                                    <td className="text-center px-4 py-4">
                                                        <div className="flex items-center justify-center gap-2">
                                                            <button
                                                                onClick={() => openDetail(app)}
                                                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                                title="查看详情"
                                                            >
                                                                <Eye size={16} />
                                                            </button>
                                                            {app.status === 'pending' && (
                                                                <button
                                                                    onClick={() => handleStatusChange(app.id, 'screening')}
                                                                    className="px-2 py-1 text-xs bg-yellow-500 text-white rounded hover:bg-yellow-600 transition-colors shadow-sm"
                                                                >
                                                                    开始筛选
                                                                </button>
                                                            )}
                                                            {app.status === 'screening' && (
                                                                <>
                                                                    <button
                                                                        onClick={() => openInterviewModal(app)}
                                                                        className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors shadow-sm"
                                                                    >
                                                                        面试
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleStatusChange(app.id, 'rejected')}
                                                                        className="px-2 py-1 text-xs bg-red-400 text-white rounded hover:bg-red-500 transition-colors shadow-sm"
                                                                    >
                                                                        不合适
                                                                    </button>
                                                                </>
                                                            )}
                                                            {app.status === 'interview' && (
                                                                <>
                                                                    <button
                                                                        onClick={() => handleStatusChange(app.id, 'offer')}
                                                                        className="px-2 py-1 text-xs bg-green-500 text-white rounded hover:bg-green-600 transition-colors shadow-sm"
                                                                    >
                                                                        Offer
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleStatusChange(app.id, 'rejected')}
                                                                        className="px-2 py-1 text-xs bg-red-400 text-white rounded hover:bg-red-500 transition-colors shadow-sm"
                                                                    >
                                                                        淘汰
                                                                    </button>
                                                                </>
                                                            )}
                                                            {app.status === 'offer' && (
                                                                <button
                                                                    onClick={() => handleStatusChange(app.id, 'hired')}
                                                                    className="px-2 py-1 text-xs bg-purple-500 text-white rounded hover:bg-purple-600 transition-colors shadow-sm"
                                                                >
                                                                    入职
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* 详情弹窗 */}
            {showDetailModal && selectedApp && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b flex items-center justify-between">
                            <h2 className="text-xl font-bold">简历详情</h2>
                            <button onClick={() => setShowDetailModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">✕</button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="w-16 h-16 bg-gradient-to-br from-pink-500 to-rose-500 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                                    {selectedApp.name?.charAt(0)}
                                </div>
                                <div>
                                    <div className="text-xl font-bold">{selectedApp.name}</div>
                                    <div className="text-gray-500">{selectedApp.job_title}</div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div><span className="text-gray-500">电话：</span>{selectedApp.phone}</div>
                                <div><span className="text-gray-500">邮箱：</span>{selectedApp.email || '-'}</div>
                                <div><span className="text-gray-500">期望薪资：</span>{selectedApp.expected_salary || '-'}</div>
                                <div><span className="text-gray-500">投递时间：</span>{new Date(selectedApp.created_at).toLocaleString('zh-CN')}</div>
                            </div>

                            {selectedApp.introduction && (
                                <div>
                                    <div className="text-sm font-medium text-gray-700 mb-2">自我介绍</div>
                                    <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">{selectedApp.introduction}</div>
                                </div>
                            )}

                            {selectedApp.resume_url && (
                                <a
                                    href={selectedApp.resume_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 px-4 py-3 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100"
                                >
                                    <FileText size={20} />
                                    <span>查看简历附件</span>
                                    <span className="text-xs text-blue-400">({selectedApp.resume_filename || '简历'})</span>
                                </a>
                            )}

                            {selectedApp.interview_time && (
                                <div className="bg-green-50 rounded-lg p-4">
                                    <div className="text-green-700 font-medium flex items-center gap-2">
                                        <Calendar size={16} />
                                        面试安排
                                    </div>
                                    <div className="mt-2 text-sm text-green-600">
                                        时间：{new Date(selectedApp.interview_time).toLocaleString('zh-CN')}
                                    </div>
                                    {selectedApp.interview_location && (
                                        <div className="text-sm text-green-600">
                                            地点：{selectedApp.interview_location}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* 安排面试弹窗 */}
            {showInterviewModal && selectedApp && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md">
                        <div className="p-6 border-b">
                            <h2 className="text-xl font-bold">安排面试</h2>
                            <p className="text-gray-500 mt-1">候选人：{selectedApp.name}</p>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">面试时间 *</label>
                                <input
                                    type="datetime-local"
                                    value={interviewForm.interviewTime}
                                    onChange={(e) => setInterviewForm(f => ({ ...f, interviewTime: e.target.value }))}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-pink-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">面试地点</label>
                                <input
                                    type="text"
                                    placeholder="如：公司3楼会议室"
                                    value={interviewForm.interviewLocation}
                                    onChange={(e) => setInterviewForm(f => ({ ...f, interviewLocation: e.target.value }))}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-pink-500"
                                />
                            </div>
                        </div>
                        <div className="p-6 border-t flex justify-end gap-3">
                            <button
                                onClick={() => setShowInterviewModal(false)}
                                className="px-4 py-2 border rounded-lg hover:bg-gray-50"
                            >
                                取消
                            </button>
                            <button
                                onClick={handleScheduleInterview}
                                className="px-4 py-2 bg-pink-500 text-white rounded-lg hover:bg-pink-600"
                            >
                                确认
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
