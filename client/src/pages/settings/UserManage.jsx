import { useState, useEffect } from 'react';
import { Search, Filter, UserPlus, Edit2, Trash2, Shield, Mail, Phone, Building2, CheckCircle, XCircle, MoreHorizontal, X, Save, Key, RefreshCw, Microscope, Bell, FileText, ChevronRight, ChevronDown, Network } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function UserManage({ isEmbedded = false }) {
    const [users, setUsers] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [serverOrgTree, setServerOrgTree] = useState([]);
    const [expandedDepts, setExpandedDepts] = useState({});
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterDept, setFilterDept] = useState('');
    const [filterStatus, setFilterStatus] = useState('');

    // 分管部门配置模态框
    const [showSupervisorModal, setShowSupervisorModal] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [supervisedDepts, setSupervisedDepts] = useState([]);
    const [savingDepts, setSavingDepts] = useState(false);

    // 用户编辑模态框
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [editForm, setEditForm] = useState({});
    const [savingEdit, setSavingEdit] = useState(false);



    // 可配置的专有权限列表
    const availablePermissions = [
        { key: 'equipment:access', label: '设备管理', icon: Microscope, description: '访问设备管理栏目' },
        { key: 'announcement:publish', label: '公告发布', icon: Bell, description: '发布、编辑、删除公告通知' },
        { key: 'knowledge:upload', label: '知识库上传', icon: FileText, description: '允许上传和新建知识库文档' },
        { key: 'knowledge:category', label: '知库分类', icon: Building2, description: '允许创建和管理知识库栏目' },
    ];

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [usersRes, deptsRes, rolesRes, treeRes] = await Promise.all([
                api.get('/settings/users', { params: { limit: 1000 } }),
                api.get('/organization/departments'),
                api.get('/settings/roles').catch(() => ({ data: [] })),
                api.get('/organization/tree').catch(() => ({ data: [] }))
            ]);
            setUsers(usersRes.data?.data || usersRes.data || []);
            setDepartments(deptsRes.data?.data || deptsRes.data || []);
            setRoles(rolesRes.data || []);
            setServerOrgTree(treeRes.data || []);

            // 默认展开所有部门
            const expanded = {};
            (deptsRes.data?.data || deptsRes.data || []).forEach(d => { expanded[d.id] = true; });
            setExpandedDepts(expanded);
        } catch (error) {
            console.error('Load data error:', error);
            toast.error('加载数据失败');
        } finally {
            setLoading(false);
        }
    };

    const toggleStatus = async (userId, currentStatus) => {
        try {
            await api.put(`/settings/users/${userId}/status`, { status: currentStatus === 'active' ? 'inactive' : 'active' });
            toast.success('状态已更新');
            loadData();
        } catch (error) {
            toast.error('更新失败');
        }
    };

    // 打开编辑模态框
    const openEditModal = (user) => {
        setEditingUser(user);
        setEditForm({
            real_name: user.real_name || '',
            email: user.email || '',
            phone: user.phone || '',
            department_id: user.department_id || '',
            position: user.position || '',
            role: user.role || 'user',
            permissions: user.permissions || ''
        });
        setShowEditModal(true);
    };

    // 保存用户编辑
    const saveUserEdit = async () => {
        if (!editingUser) return;
        setSavingEdit(true);
        try {
            await api.put(`/settings/users/${editingUser.id}`, editForm);
            toast.success('用户信息已更新');
            setShowEditModal(false);
            loadData();
        } catch (error) {
            console.error('Update user error:', error);
            toast.error(error.response?.data?.error || '更新失败');
        } finally {
            setSavingEdit(false);
        }
    };



    // 打开分管部门配置
    const openSupervisorConfig = async (user) => {
        setSelectedUser(user);
        setShowSupervisorModal(true);
        try {
            const res = await api.get(`/settings/users/${user.id}/supervised-departments`);
            setSupervisedDepts(res.data?.departments?.map(d => d.id) || []);
        } catch (error) {
            console.error('Load supervised departments error:', error);
            setSupervisedDepts([]);
        }
    };

    // 切换分管部门
    const toggleSupervisedDept = (deptId) => {
        if (supervisedDepts.includes(deptId)) {
            setSupervisedDepts(supervisedDepts.filter(id => id !== deptId));
        } else {
            setSupervisedDepts([...supervisedDepts, deptId]);
        }
    };

    // 保存分管部门配置
    const saveSupervisedDepts = async () => {
        if (!selectedUser) return;
        setSavingDepts(true);
        try {
            await api.put(`/settings/users/${selectedUser.id}/supervised-departments`, {
                department_ids: supervisedDepts
            });
            toast.success('分管部门已保存');
            setShowSupervisorModal(false);
            loadData();
        } catch (error) {
            console.error('Save supervised departments error:', error);
            toast.error('保存失败');
        } finally {
            setSavingDepts(false);
        }
    };

    const filteredUsers = users.filter(u => {
        if (searchTerm && !u.username?.includes(searchTerm) && !u.real_name?.includes(searchTerm) && !u.email?.includes(searchTerm)) return false;
        if (filterDept && u.department_id !== filterDept) return false;
        if (filterStatus && u.status !== filterStatus) return false;
        return true;
    });

    const statusColors = { active: 'bg-green-100 text-green-700', inactive: 'bg-gray-100 text-gray-600' };
    const roleLabels = { superadmin: '超级管理员', admin: '管理员', user: '普通用户' };

    const toggleDept = (deptId) => {
        setExpandedDepts(prev => ({ ...prev, [deptId]: !prev[deptId] }));
    };

    // 递归渲染部门树
    const renderDeptTree = (nodes, level = 0) => {
        return nodes.map(node => (
            <div key={node.id} className="select-none">
                <div
                    className={`flex items-center gap-2 p-2 rounded-xl cursor-pointer transition-all group
                        ${filterDept === node.id ? 'bg-indigo-50 text-indigo-700 font-medium' : 'hover:bg-gray-50 text-gray-600'}`}
                    onClick={() => setFilterDept(filterDept === node.id ? '' : node.id)}
                >
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                        <button
                            onClick={(e) => { e.stopPropagation(); toggleDept(node.id); }}
                            className={`p-1 hover:bg-white rounded transition-colors ${node.children?.length === 0 ? 'invisible' : ''}`}
                        >
                            {expandedDepts[node.id] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                        <Building2 size={16} className={filterDept === node.id ? 'text-indigo-600' : 'text-gray-400'} />
                        <span className="truncate text-sm">{node.name}</span>
                    </div>
                    {node.members?.length > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded-lg group-hover:bg-white transition-colors">
                            {node.members.length}
                        </span>
                    )}
                </div>
                {expandedDepts[node.id] && node.children?.length > 0 && (
                    <div className="ml-4 pl-2 border-l border-gray-100 mt-1 space-y-1">
                        {renderDeptTree(node.children, level + 1)}
                    </div>
                )}
            </div>
        ));
    };

    return (
        <div className="flex flex-col lg:flex-row gap-6 min-h-[calc(100vh-200px)]">
            {/* 左侧部门侧边栏 */}
            <div className="w-full lg:w-72 flex-shrink-0 flex flex-col gap-4 sticky top-6 self-start">
                <div className="bg-white rounded-2xl shadow-sm border overflow-hidden flex flex-col">
                    <div className="p-4 border-b bg-gray-50/50 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-gray-900 font-bold">
                            <Network size={20} className="text-indigo-600" />
                            <span>部门架构</span>
                        </div>
                        <button
                            onClick={() => setFilterDept('')}
                            className={`text-xs px-2 py-1 rounded-lg transition-colors ${!filterDept ? 'text-gray-400 cursor-not-allowed' : 'text-indigo-600 hover:bg-indigo-50'}`}
                        >
                            重置
                        </button>
                    </div>
                    <div className="p-3 overflow-y-auto max-h-[calc(100vh-300px)] custom-scrollbar">
                        <div
                            className={`flex items-center gap-2 p-2 rounded-xl cursor-pointer transition-all mb-2
                                ${!filterDept ? 'bg-indigo-50 text-indigo-700 font-medium' : 'hover:bg-gray-50 text-gray-600'}`}
                            onClick={() => setFilterDept('')}
                        >
                            <Building2 size={16} />
                            <span className="text-sm">全部部门</span>
                            <span className="ml-auto text-xs opacity-60">{users.length}</span>
                        </div>
                        {loading ? (
                            <div className="py-4 text-center text-xs text-gray-400">加载中...</div>
                        ) : (
                            <div className="space-y-1">
                                {renderDeptTree(serverOrgTree)}
                            </div>
                        )}
                    </div>
                </div>

                {/* 快速统计 */}
                <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl p-4 text-white shadow-lg shadow-indigo-100">
                    <h4 className="text-sm font-medium opacity-80 mb-3">人员概览</h4>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-white/10 backdrop-blur rounded-xl p-2.5">
                            <p className="text-2xl font-bold">{users.length}</p>
                            <p className="text-[10px] opacity-70">总人数</p>
                        </div>
                        <div className="bg-white/10 backdrop-blur rounded-xl p-2.5">
                            <p className="text-2xl font-bold">{users.filter(u => u.status === 'active').length}</p>
                            <p className="text-[10px] opacity-70">正常状态</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* 右侧主内容 */}
            <div className="flex-1 space-y-6">
                {/* 头部 - 嵌入模式下可以简化或隐藏 */}
                <div className="flex items-center justify-between">
                    <div>
                        {!isEmbedded && <h1 className="text-2xl font-bold text-gray-800">用户管理</h1>}
                        <p className="text-gray-500 text-sm mt-1">
                            {filterDept ? `正在管理: ${departments.find(d => d.id === filterDept)?.name || '未名部门'}` : '管理系统用户账号和权限'}
                        </p>
                    </div>
                    <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100 translate-y-0 active:translate-y-0.5 transition-all">
                        <UserPlus size={18} />
                        添加用户
                    </button>
                </div>

                {/* 筛选 */}
                <div className="bg-white rounded-2xl shadow-sm border p-4">
                    <div className="flex flex-wrap gap-4">
                        <div className="flex-1 min-w-[200px]">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    type="text"
                                    placeholder="搜索用户..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                            </div>
                        </div>
                        <select
                            value={filterDept}
                            onChange={(e) => setFilterDept(e.target.value)}
                            className="px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="">全部部门</option>
                            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="">全部状态</option>
                            <option value="active">启用</option>
                            <option value="inactive">禁用</option>
                        </select>
                    </div>
                </div>

                {/* 用户列表 */}
                <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                    {loading ? (
                        <div className="p-8 text-center text-gray-500">加载中...</div>
                    ) : filteredUsers.length === 0 ? (
                        <div className="p-8 text-center text-gray-500">暂无用户数据</div>
                    ) : (
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">用户</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">联系方式</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">部门/职位</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">角色</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">状态</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {filteredUsers.map(user => (
                                    <tr key={user.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                                                    {(user.real_name || user.username)?.[0]?.toUpperCase()}
                                                </div>
                                                <div>
                                                    <div className="font-medium text-gray-900">{user.real_name || user.username}</div>
                                                    <div className="text-sm text-gray-500">@{user.username}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="space-y-1">
                                                {user.email && <div className="flex items-center gap-1 text-sm text-gray-600"><Mail size={14} />{user.email}</div>}
                                                {user.phone && <div className="flex items-center gap-1 text-sm text-gray-600"><Phone size={14} />{user.phone}</div>}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm text-gray-900 flex items-center gap-1">
                                                {user.department_name || '-'}
                                                {user.is_dept_manager && (
                                                    <span className="text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded border border-blue-200" title="部门负责人">
                                                        负责人
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-sm text-gray-500">
                                                {user.position || '-'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-sm">
                                                <Shield size={14} />
                                                {roleLabels[user.role] || user.role}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm ${statusColors[user.status] || 'bg-gray-100 text-gray-600'}`}>
                                                {user.status === 'active' ? <CheckCircle size={14} /> : <XCircle size={14} />}
                                                {user.status === 'active' ? '启用' : '禁用'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                {/* 副总经理可以配置分管部门 */}
                                                {user.position === '副总经理' && (
                                                    <button
                                                        onClick={() => openSupervisorConfig(user)}
                                                        className="flex items-center gap-1 px-2 py-1 text-xs bg-purple-50 text-purple-600 rounded-lg hover:bg-purple-100 border border-purple-100"
                                                        title={`已分管 ${user.supervised_dept_count || 0} 个部门`}
                                                    >
                                                        <Building2 size={12} />
                                                        分管({user.supervised_dept_count || 0})
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => openEditModal(user)}
                                                    className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                                                    title="编辑用户"
                                                >
                                                    <Edit2 size={16} />
                                                </button>

                                                <button
                                                    onClick={() => toggleStatus(user.id, user.status)}
                                                    className="p-1.5 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg"
                                                    title={user.status === 'active' ? '禁用用户' : '启用用户'}
                                                >
                                                    {user.status === 'active' ? <XCircle size={16} /> : <CheckCircle size={16} />}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* 统计 */}
                <div className="flex items-center justify-between text-sm text-gray-500">
                    <span>共 {filteredUsers.length} 个用户</span>
                    <span>启用 {filteredUsers.filter(u => u.status === 'active').length} / 禁用 {filteredUsers.filter(u => u.status !== 'active').length}</span>
                </div>

                {/* 用户编辑模态框 */}
                {showEditModal && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 transition-all backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl transform transition-all flex flex-col max-h-[90vh]">
                            <div className="flex items-center justify-between p-5 border-b bg-gray-50/50 rounded-t-2xl">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                                        <Edit2 size={20} />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-800">编辑用户</h3>
                                        <div className="flex items-center gap-2 text-sm text-gray-500 mt-0.5">
                                            <span className="font-mono bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">@{editingUser?.username || 'username'}</span>
                                            <span>•</span>
                                            <span>编辑详细资料与权限</span>
                                        </div>
                                    </div>
                                </div>
                                <button onClick={() => setShowEditModal(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto custom-scrollbar space-y-6">
                                {/* Basic Info Section */}
                                <div>
                                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">基本信息</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">姓名</label>
                                            <input
                                                type="text"
                                                value={editForm.real_name}
                                                onChange={(e) => setEditForm({ ...editForm, real_name: e.target.value })}
                                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                                                placeholder="输入真实姓名"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">职位</label>
                                            <input
                                                type="text"
                                                value={editForm.position}
                                                onChange={(e) => setEditForm({ ...editForm, position: e.target.value })}
                                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                                                placeholder="输入职位名称"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">邮箱</label>
                                            <div className="relative">
                                                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input
                                                    type="email"
                                                    value={editForm.email}
                                                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                                                    placeholder="example@company.com"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">电话</label>
                                            <div className="relative">
                                                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input
                                                    type="tel"
                                                    value={editForm.phone}
                                                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                                                    placeholder="输入联系电话"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="border-t border-gray-100 my-4"></div>

                                {/* Organization & Roles Section */}
                                <div>
                                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">组织与角色</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">所属部门</label>
                                            <div className="relative">
                                                <select
                                                    value={editForm.department_id}
                                                    onChange={(e) => setEditForm({ ...editForm, department_id: e.target.value })}
                                                    className="w-full pl-4 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all appearance-none cursor-pointer"
                                                >
                                                    <option value="">未分配部门</option>
                                                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                                </select>
                                                <ChevronDown size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">系统角色</label>
                                            <div className="relative">
                                                <select
                                                    value={editForm.role}
                                                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                                                    className="w-full pl-4 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all appearance-none cursor-pointer"
                                                    disabled={editingUser?.role === 'superadmin'}
                                                >
                                                    <option value="user">普通用户</option>
                                                    <option value="admin">管理员</option>
                                                </select>
                                                <ChevronDown size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                            </div>
                                            {editingUser?.role === 'superadmin' && (
                                                <p className="text-xs text-orange-500 mt-1 flex items-center gap-1">
                                                    <Shield size={10} /> 超级管理员角色不可更改
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="border-t border-gray-100 my-4"></div>

                                {/* Permissions Section */}
                                <div className="bg-gray-50/50 rounded-xl p-4 border border-gray-100">
                                    <label className="block text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
                                        <Shield size={16} className="text-indigo-600" />
                                        模块访问权限
                                    </label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {availablePermissions.map(perm => {
                                            const hasPermission = editForm.permissions?.includes(perm.key);
                                            return (
                                                <label
                                                    key={perm.key}
                                                    className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-all border
                                                  ${hasPermission
                                                            ? 'bg-white border-indigo-200 shadow-sm'
                                                            : 'bg-transparent border-transparent hover:bg-gray-50 border-gray-200 hover:border-gray-300'}`}
                                                >
                                                    <div className={`mt-0.5 rounded-md p-0.5 ${hasPermission ? 'text-indigo-600' : 'text-gray-400'}`}>
                                                        <input
                                                            type="checkbox"
                                                            checked={hasPermission}
                                                            onChange={(e) => {
                                                                const currentPerms = editForm.permissions ? editForm.permissions.split(',').filter(p => p) : [];
                                                                if (e.target.checked) {
                                                                    currentPerms.push(perm.key);
                                                                } else {
                                                                    const idx = currentPerms.indexOf(perm.key);
                                                                    if (idx > -1) currentPerms.splice(idx, 1);
                                                                }
                                                                setEditForm({ ...editForm, permissions: currentPerms.join(',') });
                                                            }}
                                                            className="sr-only"
                                                        />
                                                        <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${hasPermission ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-gray-300'}`}>
                                                            {hasPermission && <CheckCircle size={14} className="text-white" />}
                                                        </div>
                                                    </div>
                                                    <perm.icon size={20} className={`mt-1 flex-shrink-0 ${hasPermission ? 'text-indigo-500' : 'text-gray-400'}`} />
                                                    <div className="flex-1 min-w-0">
                                                        <p className={`font-bold text-sm ${hasPermission ? 'text-gray-900' : 'text-gray-600'}`}>{perm.label}</p>
                                                        <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{perm.description}</p>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 p-5 border-t bg-gray-50/50 rounded-b-2xl">
                                <button onClick={() => setShowEditModal(false)} className="px-5 py-2.5 text-gray-600 hover:bg-gray-100/80 rounded-xl transition-colors font-medium">
                                    取消
                                </button>
                                <button
                                    onClick={saveUserEdit}
                                    disabled={savingEdit}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 font-bold shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5"
                                >
                                    {savingEdit ? <RefreshCw size={18} className="animate-spin" /> : <Save size={18} />}
                                    {savingEdit ? '保存中...' : '保存更改'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}



                {/* 分管部门配置模态框 */}
                {showSupervisorModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4">
                            <div className="flex items-center justify-between p-4 border-b">
                                <div>
                                    <h3 className="text-lg font-semibold text-gray-800">配置分管部门</h3>
                                    <p className="text-sm text-gray-500">{selectedUser?.real_name} - 副总经理</p>
                                </div>
                                <button onClick={() => setShowSupervisorModal(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="p-4 max-h-80 overflow-y-auto">
                                <p className="text-sm text-gray-600 mb-4">选择该副总经理分管的部门，分管的部门数据将在数据驾驶舱中可见：</p>
                                <div className="space-y-2">
                                    {departments.map(dept => (
                                        <label
                                            key={dept.id}
                                            className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${supervisedDepts.includes(dept.id)
                                                ? 'border-purple-300 bg-purple-50'
                                                : 'border-gray-200 hover:border-gray-300'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={supervisedDepts.includes(dept.id)}
                                                onChange={() => toggleSupervisedDept(dept.id)}
                                                className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500"
                                            />
                                            <Building2 size={18} className={supervisedDepts.includes(dept.id) ? 'text-purple-600' : 'text-gray-400'} />
                                            <span className={supervisedDepts.includes(dept.id) ? 'text-purple-700 font-medium' : 'text-gray-700'}>
                                                {dept.name}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div className="flex items-center justify-end gap-3 p-4 border-t bg-gray-50 rounded-b-2xl">
                                <button onClick={() => setShowSupervisorModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                                    取消
                                </button>
                                <button
                                    onClick={saveSupervisedDepts}
                                    disabled={savingDepts}
                                    className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
                                >
                                    <Save size={16} />
                                    {savingDepts ? '保存中...' : '保存'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

