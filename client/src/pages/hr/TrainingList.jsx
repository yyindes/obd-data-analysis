import { useState, useEffect } from 'react';
import { hrAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import {
    GraduationCap, Plus, Search, Filter, Calendar, Users, Clock,
    BookOpen, Award, Video, FileText, ChevronRight, MoreHorizontal,
    Edit, Trash2, Eye, CheckCircle, AlertCircle, Play, X
} from 'lucide-react';
import toast from 'react-hot-toast';

// 培训状态配置
const TRAINING_STATUS = {
    draft: { label: '草稿', color: 'bg-gray-100 text-gray-600' },
    scheduled: { label: '已排期', color: 'bg-blue-100 text-blue-600' },
    ongoing: { label: '进行中', color: 'bg-green-100 text-green-600' },
    completed: { label: '已完成', color: 'bg-purple-100 text-purple-600' },
    cancelled: { label: '已取消', color: 'bg-red-100 text-red-600' }
};

// 培训类型配置
const TRAINING_TYPES = {
    onsite: { label: '线下培训', icon: Users },
    online: { label: '线上培训', icon: Video },
    mixed: { label: '混合培训', icon: BookOpen }
};

export default function TrainingList() {
    const { user } = useAuth();
    const [trainings, setTrainings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingTraining, setEditingTraining] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [activeTab, setActiveTab] = useState('list'); // list, my, certificates

    // 表单状态
    const [form, setForm] = useState({
        title: '',
        description: '',
        type: 'onsite',
        start_date: '',
        end_date: '',
        location: '',
        trainer: '',
        max_participants: 50,
        status: 'draft'
    });

    // 我的培训记录
    const [myTrainings, setMyTrainings] = useState([]);
    const [certificates, setCertificates] = useState([]);

    useEffect(() => {
        loadData();
    }, [activeTab]);

    const loadData = async () => {
        setLoading(true);
        try {
            if (activeTab === 'list') {
                // 模拟数据 - 实际应从API获取
                setTrainings([
                    {
                        id: 1,
                        title: '新员工入职培训',
                        description: '公司文化、规章制度、基础技能培训',
                        type: 'onsite',
                        start_date: '2024-01-15',
                        end_date: '2024-01-17',
                        location: '3楼培训室',
                        trainer: '人力资源部',
                        max_participants: 30,
                        current_participants: 25,
                        status: 'scheduled'
                    },
                    {
                        id: 2,
                        title: '项目管理专项培训',
                        description: 'PMP项目管理知识体系培训',
                        type: 'online',
                        start_date: '2024-01-20',
                        end_date: '2024-01-25',
                        location: '线上平台',
                        trainer: '外部讲师',
                        max_participants: 100,
                        current_participants: 68,
                        status: 'ongoing'
                    },
                    {
                        id: 3,
                        title: '安全生产培训',
                        description: '年度安全生产知识培训与考核',
                        type: 'mixed',
                        start_date: '2024-02-01',
                        end_date: '2024-02-03',
                        location: '会议中心',
                        trainer: '安全部门',
                        max_participants: 200,
                        current_participants: 0,
                        status: 'draft'
                    }
                ]);
            } else if (activeTab === 'my') {
                setMyTrainings([
                    { id: 1, training_title: '新员工入职培训', enrolled_at: '2024-01-10', status: 'enrolled', progress: 0 },
                    { id: 2, training_title: '项目管理专项培训', enrolled_at: '2024-01-18', status: 'in_progress', progress: 45 }
                ]);
            } else if (activeTab === 'certificates') {
                setCertificates([
                    { id: 1, name: '项目管理(PMP)', issued_date: '2023-06-15', expires_date: '2026-06-15', issuer: 'PMI' },
                    { id: 2, name: '信息安全意识', issued_date: '2023-12-01', expires_date: null, issuer: '公司内部' }
                ]);
            }
        } catch (error) {
            toast.error('加载数据失败');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (training = null) => {
        if (training) {
            setEditingTraining(training);
            setForm({
                title: training.title,
                description: training.description || '',
                type: training.type,
                start_date: training.start_date,
                end_date: training.end_date,
                location: training.location || '',
                trainer: training.trainer || '',
                max_participants: training.max_participants,
                status: training.status
            });
        } else {
            setEditingTraining(null);
            setForm({
                title: '',
                description: '',
                type: 'onsite',
                start_date: '',
                end_date: '',
                location: '',
                trainer: '',
                max_participants: 50,
                status: 'draft'
            });
        }
        setShowModal(true);
    };

    const handleSave = async () => {
        if (!form.title || !form.start_date) {
            toast.error('请填写必填项');
            return;
        }
        try {
            // 模拟保存
            toast.success(editingTraining ? '培训更新成功' : '培训创建成功');
            setShowModal(false);
            loadData();
        } catch (error) {
            toast.error('保存失败');
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('确定删除此培训？')) return;
        try {
            toast.success('删除成功');
            loadData();
        } catch (error) {
            toast.error('删除失败');
        }
    };

    const handleEnroll = async (trainingId) => {
        try {
            toast.success('报名成功');
            loadData();
        } catch (error) {
            toast.error('报名失败');
        }
    };

    const filteredTrainings = trainings.filter(t => {
        const matchSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase());
        const matchStatus = !filterStatus || t.status === filterStatus;
        return matchSearch && matchStatus;
    });

    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="relative bg-gradient-to-r from-purple-600 via-violet-600 to-indigo-600 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />

                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
                            <GraduationCap size={32} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold">培训管理</h1>
                            <p className="text-white/80 mt-1">培训计划、在线学习、证书管理</p>
                        </div>
                    </div>
                    {isAdmin && (
                        <button
                            onClick={() => handleOpenModal()}
                            className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                        >
                            <Plus size={18} />
                            <span>创建培训</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Tab 切换 */}
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
                {[
                    { key: 'list', label: '培训课程', icon: BookOpen },
                    { key: 'my', label: '我的培训', icon: Users },
                    { key: 'certificates', label: '我的证书', icon: Award }
                ].map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.key
                                ? 'bg-white text-purple-600 shadow'
                                : 'text-gray-600 hover:text-gray-900'
                            }`}
                    >
                        <tab.icon size={16} />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* 搜索筛选 */}
            {activeTab === 'list' && (
                <div className="flex gap-3 flex-wrap">
                    <div className="flex-1 min-w-[200px] relative">
                        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="搜索培训..."
                            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                        />
                    </div>
                    <select
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                        className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                    >
                        <option value="">全部状态</option>
                        {Object.entries(TRAINING_STATUS).map(([key, val]) => (
                            <option key={key} value={key}>{val.label}</option>
                        ))}
                    </select>
                </div>
            )}

            {/* 内容区域 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent" />
                </div>
            ) : activeTab === 'list' ? (
                /* 培训列表 */
                <div className="grid gap-4">
                    {filteredTrainings.map(training => {
                        const TypeIcon = TRAINING_TYPES[training.type]?.icon || BookOpen;
                        return (
                            <div key={training.id} className="bg-white rounded-xl border p-5 hover:shadow-md transition-all">
                                <div className="flex items-start justify-between">
                                    <div className="flex gap-4">
                                        <div className={`p-3 rounded-xl ${training.type === 'online' ? 'bg-blue-100' :
                                                training.type === 'mixed' ? 'bg-purple-100' : 'bg-green-100'
                                            }`}>
                                            <TypeIcon size={24} className={
                                                training.type === 'online' ? 'text-blue-600' :
                                                    training.type === 'mixed' ? 'text-purple-600' : 'text-green-600'
                                            } />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="font-semibold text-gray-900">{training.title}</h3>
                                                <span className={`px-2 py-0.5 text-xs rounded-full ${TRAINING_STATUS[training.status]?.color}`}>
                                                    {TRAINING_STATUS[training.status]?.label}
                                                </span>
                                            </div>
                                            <p className="text-sm text-gray-500 mt-1">{training.description}</p>
                                            <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                                                <span className="flex items-center gap-1">
                                                    <Calendar size={14} />
                                                    {training.start_date} ~ {training.end_date}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <Users size={14} />
                                                    {training.current_participants}/{training.max_participants} 人
                                                </span>
                                                {training.location && (
                                                    <span>📍 {training.location}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {training.status === 'scheduled' && (
                                            <button
                                                onClick={() => handleEnroll(training.id)}
                                                className="px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 text-sm"
                                            >
                                                立即报名
                                            </button>
                                        )}
                                        {isAdmin && (
                                            <div className="relative group">
                                                <button className="p-2 hover:bg-gray-100 rounded-lg">
                                                    <MoreHorizontal size={18} className="text-gray-400" />
                                                </button>
                                                <div className="absolute right-0 top-full mt-1 bg-white shadow-lg rounded-lg border py-1 hidden group-hover:block z-10 min-w-[120px]">
                                                    <button
                                                        onClick={() => handleOpenModal(training)}
                                                        className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                                                    >
                                                        <Edit size={14} /> 编辑
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(training.id)}
                                                        className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2 text-red-600"
                                                    >
                                                        <Trash2 size={14} /> 删除
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    {filteredTrainings.length === 0 && (
                        <div className="text-center py-12 text-gray-500">
                            <GraduationCap size={48} className="mx-auto mb-4 text-gray-300" />
                            <p>暂无培训课程</p>
                        </div>
                    )}
                </div>
            ) : activeTab === 'my' ? (
                /* 我的培训 */
                <div className="space-y-4">
                    {myTrainings.map(item => (
                        <div key={item.id} className="bg-white rounded-xl border p-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h4 className="font-medium text-gray-900">{item.training_title}</h4>
                                    <p className="text-sm text-gray-500 mt-1">报名时间: {item.enrolled_at}</p>
                                </div>
                                <div className="text-right">
                                    {item.status === 'in_progress' ? (
                                        <div>
                                            <div className="text-sm text-gray-500 mb-1">学习进度 {item.progress}%</div>
                                            <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-purple-500 transition-all"
                                                    style={{ width: `${item.progress}%` }}
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <span className="px-3 py-1 bg-blue-100 text-blue-600 text-sm rounded-full">
                                            已报名
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                    {myTrainings.length === 0 && (
                        <div className="text-center py-12 text-gray-500">
                            暂无培训记录
                        </div>
                    )}
                </div>
            ) : (
                /* 我的证书 */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {certificates.map(cert => (
                        <div key={cert.id} className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border border-amber-200 p-5">
                            <div className="flex items-start gap-4">
                                <div className="p-3 bg-amber-100 rounded-xl">
                                    <Award size={24} className="text-amber-600" />
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-gray-900">{cert.name}</h4>
                                    <p className="text-sm text-gray-500 mt-1">颁发机构: {cert.issuer}</p>
                                    <div className="flex items-center gap-4 mt-2 text-sm">
                                        <span className="text-gray-500">获得: {cert.issued_date}</span>
                                        {cert.expires_date && (
                                            <span className="text-orange-600">有效期至: {cert.expires_date}</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                    {certificates.length === 0 && (
                        <div className="col-span-2 text-center py-12 text-gray-500">
                            暂无证书
                        </div>
                    )}
                </div>
            )}

            {/* 创建/编辑培训弹窗 */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b flex items-center justify-between">
                            <h2 className="text-xl font-bold">{editingTraining ? '编辑培训' : '创建培训'}</h2>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">培训名称 *</label>
                                <input
                                    type="text"
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                                    placeholder="请输入培训名称"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">培训类型</label>
                                <div className="flex gap-2">
                                    {Object.entries(TRAINING_TYPES).map(([key, val]) => (
                                        <button
                                            key={key}
                                            onClick={() => setForm({ ...form, type: key })}
                                            className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 border rounded-lg transition-all ${form.type === key ? 'border-purple-500 bg-purple-50 text-purple-600' : 'hover:bg-gray-50'
                                                }`}
                                        >
                                            <val.icon size={16} />
                                            {val.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">开始日期 *</label>
                                    <input
                                        type="date"
                                        value={form.start_date}
                                        onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">结束日期</label>
                                    <input
                                        type="date"
                                        value={form.end_date}
                                        onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">培训地点</label>
                                <input
                                    type="text"
                                    value={form.location}
                                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                                    placeholder="培训地点或线上平台"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">培训描述</label>
                                <textarea
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                                    rows={3}
                                    placeholder="培训内容简介"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">讲师/负责人</label>
                                    <input
                                        type="text"
                                        value={form.trainer}
                                        onChange={(e) => setForm({ ...form, trainer: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">最大人数</label>
                                    <input
                                        type="number"
                                        value={form.max_participants}
                                        onChange={(e) => setForm({ ...form, max_participants: parseInt(e.target.value) || 0 })}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="p-6 border-t flex justify-end gap-3">
                            <button
                                onClick={() => setShowModal(false)}
                                className="px-4 py-2 border rounded-lg hover:bg-gray-50"
                            >
                                取消
                            </button>
                            <button
                                onClick={handleSave}
                                className="px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600"
                            >
                                保存
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
