import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    UserPlus, Search, Users, Calendar, FileText, Check, X,
    Clock, Eye, MoreHorizontal, Filter, GraduationCap
} from 'lucide-react';
import toast from 'react-hot-toast';

// 发展阶段
const DEVELOPMENT_STAGES = {
    applicant: { label: '入党申请人', color: 'bg-gray-100 text-gray-600', order: 1 },
    activist: { label: '入党积极分子', color: 'bg-blue-100 text-blue-600', order: 2 },
    candidate: { label: '发展对象', color: 'bg-purple-100 text-purple-600', order: 3 },
    probationary: { label: '预备党员', color: 'bg-orange-100 text-orange-600', order: 4 },
    full: { label: '正式党员', color: 'bg-red-100 text-red-600', order: 5 }
};

export default function PartyDevelopment() {
    const { user } = useAuth();
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterStage, setFilterStage] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            setMembers([
                {
                    id: 1,
                    name: '张三',
                    department: '技术部',
                    stage: 'activist',
                    apply_date: '2023-06-15',
                    current_stage_date: '2023-09-20',
                    mentor: '李四',
                    training_hours: 24
                },
                {
                    id: 2,
                    name: '王五',
                    department: '市场部',
                    stage: 'candidate',
                    apply_date: '2022-12-01',
                    current_stage_date: '2023-10-15',
                    mentor: '赵六',
                    training_hours: 48
                },
                {
                    id: 3,
                    name: '刘七',
                    department: '财务部',
                    stage: 'probationary',
                    apply_date: '2022-03-10',
                    current_stage_date: '2023-12-01',
                    mentor: '孙八',
                    training_hours: 72
                },
                {
                    id: 4,
                    name: '陈九',
                    department: '人事部',
                    stage: 'applicant',
                    apply_date: '2024-01-05',
                    current_stage_date: '2024-01-05',
                    mentor: '-',
                    training_hours: 0
                }
            ]);
        } catch (error) {
            toast.error('加载失败');
        } finally {
            setLoading(false);
        }
    };

    const handlePromote = async (id, nextStage) => {
        try {
            toast.success('阶段更新成功');
            loadData();
        } catch (error) {
            toast.error('操作失败');
        }
    };

    const filteredMembers = members.filter(m => {
        const matchSearch = m.name.includes(searchQuery) || m.department.includes(searchQuery);
        const matchStage = !filterStage || m.stage === filterStage;
        return matchSearch && matchStage;
    });

    // 统计
    const stats = Object.keys(DEVELOPMENT_STAGES).reduce((acc, stage) => {
        acc[stage] = members.filter(m => m.stage === stage).length;
        return acc;
    }, {});

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="relative bg-gradient-to-r from-red-600 via-red-500 to-orange-500 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
                            <UserPlus size={32} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold">发展党员</h1>
                            <p className="text-white/80 mt-1">入党培养、阶段晋升、转正管理</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* 阶段统计 */}
            <div className="flex gap-3 overflow-x-auto pb-2">
                {Object.entries(DEVELOPMENT_STAGES).map(([key, val]) => (
                    <button
                        key={key}
                        onClick={() => setFilterStage(filterStage === key ? '' : key)}
                        className={`flex-shrink-0 px-4 py-3 rounded-xl border transition-all ${filterStage === key ? 'ring-2 ring-red-500 border-red-500' : 'bg-white hover:shadow'
                            }`}
                    >
                        <div className="text-2xl font-bold text-gray-800">{stats[key] || 0}</div>
                        <div className={`text-sm ${filterStage === key ? 'text-red-600' : 'text-gray-500'}`}>
                            {val.label}
                        </div>
                    </button>
                ))}
            </div>

            {/* 搜索 */}
            <div className="relative max-w-md">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索姓名或部门..."
                    className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                />
            </div>

            {/* 成员列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-red-500 border-t-transparent" />
                </div>
            ) : (
                <div className="bg-white rounded-xl border overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-red-50 border-b">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">姓名</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">部门</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">当前阶段</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">入党申请日期</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">培养联系人</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">培训学时</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">操作</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filteredMembers.map(member => {
                                const stage = DEVELOPMENT_STAGES[member.stage];
                                return (
                                    <tr key={member.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 font-medium">{member.name}</td>
                                        <td className="px-4 py-3 text-gray-600">{member.department}</td>
                                        <td className="text-center px-4 py-3">
                                            <span className={`px-2 py-1 text-xs rounded-full ${stage.color}`}>
                                                {stage.label}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-500">{member.apply_date}</td>
                                        <td className="px-4 py-3 text-gray-600">{member.mentor}</td>
                                        <td className="text-center px-4 py-3">
                                            <span className="flex items-center justify-center gap-1 text-sm">
                                                <GraduationCap size={14} className="text-gray-400" />
                                                {member.training_hours}h
                                            </span>
                                        </td>
                                        <td className="text-center px-4 py-3">
                                            {member.stage !== 'full' && (
                                                <button
                                                    onClick={() => handlePromote(member.id)}
                                                    className="px-3 py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600"
                                                >
                                                    阶段晋升
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {filteredMembers.length === 0 && (
                        <div className="text-center py-12 text-gray-500">
                            暂无数据
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
