import { useState, useEffect } from 'react';
import {
  Shield, Users, Plus, Edit2, Trash2, Save, X, Check,
  Settings, FileText, Bell, Calendar, CheckSquare,
  Building2, Briefcase, Lock, Unlock, ChevronRight, Zap, User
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
  getRoles: () => http.get('/settings/roles').then(r => r.data),
  createRole: (data) => http.post('/settings/roles', data).then(r => r.data),
  updateRole: (id, data) => http.put(`/settings/roles/${id}`, data).then(r => r.data),
  deleteRole: (id) => http.delete(`/settings/roles/${id}`).then(r => r.data),
  getPositionPresets: () => http.get('/settings/roles/position-presets').then(r => r.data)
};

// 权限模块定义 - 按范围分组
const permissionGroups = {
  personal: {
    label: '个人权限',
    color: 'blue',
    modules: ['doc', 'schedule', 'task', 'workflow']
  },
  department: {
    label: '部门权限',
    color: 'green',
    modules: ['project', 'hr', 'admin']
  },
  global: {
    label: '全局权限',
    color: 'purple',
    modules: ['system', 'dept', 'finance', 'data', 'equipment']
  }
};

const permissionModules = [
  {
    id: 'doc',
    name: '文档管理',
    icon: FileText,
    permissions: [
      { key: 'doc:*', label: '所有文档权限' },
      { key: 'doc:view', label: '查看文档' },
      { key: 'doc:create', label: '创建文档' },
      { key: 'doc:edit', label: '编辑文档' },
      { key: 'doc:delete', label: '删除文档' },
    ]
  },
  {
    id: 'schedule',
    name: '日程管理',
    icon: Calendar,
    permissions: [
      { key: 'schedule:*', label: '所有日程权限' },
      { key: 'schedule:view', label: '查看日程' },
      { key: 'schedule:create', label: '创建日程' },
      { key: 'schedule:manage', label: '管理他人日程' },
    ]
  },
  {
    id: 'task',
    name: '任务管理',
    icon: CheckSquare,
    permissions: [
      { key: 'task:*', label: '所有任务权限' },
      { key: 'task:view', label: '查看任务' },
      { key: 'task:create', label: '创建任务' },
      { key: 'task:assign', label: '分配任务' },
      { key: 'task:manage', label: '管理所有任务' },
    ]
  },
  {
    id: 'workflow',
    name: '工作流',
    icon: Briefcase,
    permissions: [
      { key: 'workflow:*', label: '所有工作流权限' },
      { key: 'workflow:apply', label: '发起申请' },
      { key: 'workflow:approve', label: '审批申请' },
      { key: 'workflow:config', label: '配置流程' },
    ]
  },
  {
    id: 'project',
    name: '项目管理',
    icon: Briefcase,
    permissions: [
      { key: 'project:*', label: '所有项目权限' },
      { key: 'project:view', label: '查看项目' },
      { key: 'project:create', label: '创建项目' },
      { key: 'project:manage', label: '管理项目' },
    ]
  },
  {
    id: 'hr',
    name: '人事管理',
    icon: Users,
    permissions: [
      { key: 'hr:*', label: '所有人事权限' },
      { key: 'hr:employee', label: '员工管理' },
      { key: 'hr:attendance', label: '考勤管理' },
      { key: 'hr:performance', label: '绩效考核' },
    ]
  },
  {
    id: 'system',
    name: '系统管理',
    icon: Settings,
    permissions: [
      { key: 'system:*', label: '所有系统权限' },
      { key: 'system:config', label: '系统配置' },
      { key: 'system:logs', label: '查看日志' },
      { key: 'system:users', label: '用户管理' },
      { key: 'system:roles', label: '角色管理' },
    ]
  },
  {
    id: 'dept',
    name: '组织管理',
    icon: Building2,
    permissions: [
      { key: 'dept:*', label: '所有组织权限' },
      { key: 'dept:view', label: '查看组织' },
      { key: 'dept:manage', label: '管理组织' },
    ]
  },
  {
    id: 'finance',
    name: '财务管理',
    icon: Briefcase,
    permissions: [
      { key: 'finance:*', label: '所有财务权限' },
      { key: 'finance:budget', label: '预算管理' },
      { key: 'finance:report', label: '财务报表' },
    ]
  },
  {
    id: 'data',
    name: '数据分析',
    icon: Settings,
    permissions: [
      { key: 'data:*', label: '所有数据权限' },
      { key: 'data:dashboard', label: '数据大屏' },
      { key: 'data:report', label: '智能报表' },
      { key: 'data:export', label: '数据导出' },
    ]
  },
];

export default function RolesManage() {
  const [roles, setRoles] = useState([]);
  const [positionPresets, setPositionPresets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', permissions: '' });
  const [showPresetPanel, setShowPresetPanel] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [rolesData, presetsData] = await Promise.all([
        api.getRoles(),
        api.getPositionPresets().catch(() => [])
      ]);
      if (Array.isArray(rolesData)) {
        setRoles(rolesData);
        if (rolesData.length > 0) setSelectedRole(rolesData[0]);
      }
      setPositionPresets(presetsData);
    } catch (error) {
      console.error('Load data error:', error);
      toast.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setFormData({ name: '', description: '', permissions: '' });
    setIsEditing(false);
    setShowModal(true);
    setShowPresetPanel(false);
  };

  const handleEdit = (role) => {
    setFormData({
      name: role.name,
      description: role.description || '',
      permissions: role.permissions || ''
    });
    setIsEditing(true);
    setShowModal(true);
    setShowPresetPanel(false);
  };

  const handleSave = async () => {
    if (!formData.name) {
      toast.error('请输入角色名称');
      return;
    }
    try {
      if (isEditing && selectedRole) {
        await api.updateRole(selectedRole.id, formData);
        toast.success('角色已更新');
      } else {
        await api.createRole(formData);
        toast.success('角色已创建');
      }
      setShowModal(false);
      loadData();
    } catch (error) {
      toast.error(error.message || '操作失败');
    }
  };

  const handleDelete = async (role) => {
    if (role.is_system) {
      toast.error('系统角色不能删除');
      return;
    }
    if (!confirm(`确定要删除角色"${role.name}"吗？`)) return;
    try {
      await api.deleteRole(role.id);
      toast.success('角色已删除');
      loadData();
    } catch (error) {
      toast.error(error.message || '删除失败');
    }
  };

  const applyPreset = (preset) => {
    setFormData({
      ...formData,
      permissions: preset.permissions,
      description: formData.description || preset.description
    });
    setShowPresetPanel(false);
    toast.success(`已应用"${preset.position}"权限预设`);
  };

  const togglePermission = (permKey) => {
    const perms = formData.permissions ? formData.permissions.split(',').filter(p => p) : [];
    const idx = perms.indexOf(permKey);
    if (idx > -1) {
      perms.splice(idx, 1);
    } else {
      perms.push(permKey);
    }
    setFormData({ ...formData, permissions: perms.join(',') });
  };

  const hasPermission = (permKey) => {
    if (!formData.permissions) return false;
    if (formData.permissions === '*') return true;
    const perms = formData.permissions.split(',');
    if (perms.includes(permKey)) return true;
    const module = permKey.split(':')[0];
    return perms.includes(`${module}:*`);
  };

  const getModulesByGroup = (groupKey) => {
    return permissionModules.filter(m => permissionGroups[groupKey].modules.includes(m.id));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-600 via-gray-600 to-zinc-600 rounded-2xl p-6 text-white">
        <div className="absolute inset-0 bg-grid-white/10" />
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
              <Shield size={32} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">角色权限管理</h1>
              <p className="text-white/80 mt-1">基于组织架构和职位的权限配置</p>
            </div>
          </div>
          <button
            onClick={handleCreate}
            className="flex items-center gap-2 px-5 py-2.5 bg-white text-gray-700 rounded-xl hover:shadow-lg transition-all font-medium"
          >
            <Plus size={20} />
            新建角色
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* 角色列表 */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
            <h2 className="font-bold text-gray-900 flex items-center">
              <Users size={18} className="mr-2 text-gray-500" />
              角色列表
              <span className="ml-2 text-sm font-normal text-gray-400">({roles.length})</span>
            </h2>
          </div>
          <div className="divide-y divide-gray-100">
            {roles.map(role => (
              <div
                key={role.id}
                onClick={() => setSelectedRole(role)}
                className={`p-4 cursor-pointer transition-all
                  ${selectedRole?.id === role.id
                    ? 'bg-blue-50 border-l-4 border-blue-500'
                    : 'hover:bg-gray-50 border-l-4 border-transparent'}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${role.permissions === '*'
                    ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                    : 'bg-gray-100'
                    }`}>
                    {role.permissions === '*' ? (
                      <Lock size={18} className="text-white" />
                    ) : (
                      <Users size={18} className="text-gray-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900">{role.name}</span>
                      {role.is_system && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-blue-100 text-blue-600 rounded">系统</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 truncate">{role.description || '暂无描述'}</p>
                  </div>
                </div>
                {/* 职位分布 */}
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                    {role.user_count || 0} 人
                  </span>
                  {role.permission_count === -1 ? (
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded">全部权限</span>
                  ) : (
                    <span className="text-xs text-gray-400">{role.permission_count || 0} 项权限</span>
                  )}
                  {role.positions?.slice(0, 2).map(p => (
                    <span key={p.position} className="text-xs bg-purple-50 text-purple-600 px-2 py-0.5 rounded">
                      {p.position}({p.count})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 角色详情 */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {selectedRole ? (
            <>
              <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-gray-900 flex items-center gap-2">
                    {selectedRole.name}
                    {selectedRole.is_system && (
                      <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-600 rounded">系统角色</span>
                    )}
                  </h2>
                  <p className="text-sm text-gray-500">{selectedRole.description || '暂无描述'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleEdit(selectedRole)}
                    className="flex items-center gap-1 px-3 py-1.5 text-blue-600 hover:bg-blue-50 rounded-lg text-sm"
                  >
                    <Edit2 size={14} />
                    编辑
                  </button>
                  {!selectedRole.is_system && (
                    <button
                      onClick={() => handleDelete(selectedRole)}
                      className="flex items-center gap-1 px-3 py-1.5 text-red-600 hover:bg-red-50 rounded-lg text-sm"
                    >
                      <Trash2 size={14} />
                      删除
                    </button>
                  )}
                </div>
              </div>
              <div className="p-5">
                {/* 用户分布统计 */}
                {selectedRole.positions?.length > 0 && (
                  <div className="mb-4 p-3 bg-gray-50 rounded-xl">
                    <h4 className="text-sm font-medium text-gray-600 mb-2 flex items-center gap-2">
                      <User size={14} />
                      用户职位分布
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedRole.positions.map(p => (
                        <span key={p.position} className="text-sm bg-white border px-3 py-1 rounded-lg">
                          {p.position}: <span className="font-medium text-blue-600">{p.count}人</span>
                        </span>
                      ))}
                      {selectedRole.position_count > 3 && (
                        <span className="text-sm text-gray-400">+{selectedRole.position_count - 3} 个职位...</span>
                      )}
                    </div>
                  </div>
                )}

                <h3 className="font-semibold text-gray-700 mb-4 flex items-center">
                  <Lock size={16} className="mr-2 text-gray-400" />
                  权限配置
                </h3>
                {selectedRole.permissions === '*' ? (
                  <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl border border-amber-200">
                    <div className="flex items-center gap-2 text-amber-700">
                      <Lock size={18} />
                      <span className="font-medium">超级权限</span>
                    </div>
                    <p className="text-sm text-amber-600 mt-1">该角色拥有系统所有权限</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {Object.entries(permissionGroups).map(([groupKey, group]) => {
                      const modules = getModulesByGroup(groupKey);
                      const rolePerms = (selectedRole.permissions || '').split(',');
                      const hasGroupPerms = modules.some(m =>
                        m.permissions.some(p => rolePerms.includes(p.key) || rolePerms.includes(`${m.id}:*`))
                      );
                      if (!hasGroupPerms) return null;

                      return (
                        <div key={groupKey} className="border rounded-xl p-3">
                          <h4 className={`text-sm font-medium text-${group.color}-600 mb-2`}>{group.label}</h4>
                          <div className="grid md:grid-cols-2 gap-2">
                            {modules.map(module => {
                              const hasModulePerms = module.permissions.some(p =>
                                rolePerms.includes(p.key) || rolePerms.includes(`${module.id}:*`)
                              );
                              if (!hasModulePerms) return null;
                              const Icon = module.icon;
                              return (
                                <div key={module.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                                  <Icon size={14} className="text-gray-500" />
                                  <span className="text-sm text-gray-700">{module.name}</span>
                                  <div className="flex-1 flex flex-wrap gap-1 justify-end">
                                    {module.permissions.filter(perm =>
                                      rolePerms.includes(perm.key) || rolePerms.includes(`${module.id}:*`)
                                    ).map(perm => (
                                      <span key={perm.key} className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded">
                                        {perm.label}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-400">
              选择一个角色查看详情
            </div>
          )}
        </div>
      </div>

      {/* 编辑模态框 */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-slate-600 to-gray-600 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                {isEditing ? '编辑角色' : '新建角色'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-white/80 hover:text-white">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">角色名称 *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="如：部门主管"
                    disabled={isEditing && selectedRole?.is_system}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">角色描述</label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="角色职责描述"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-semibold text-gray-700">权限配置</label>
                  <button
                    onClick={() => setShowPresetPanel(!showPresetPanel)}
                    className="flex items-center gap-1 text-sm text-purple-600 hover:text-purple-700"
                  >
                    <Zap size={14} />
                    {showPresetPanel ? '隐藏职位预设' : '按职位快速配置'}
                  </button>
                </div>

                {/* 职位预设面板 */}
                {showPresetPanel && (
                  <div className="mb-4 p-4 bg-purple-50 rounded-xl border border-purple-100">
                    <p className="text-sm text-purple-700 mb-3">选择职位快速应用推荐权限：</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {positionPresets.map(preset => (
                        <button
                          key={preset.position}
                          onClick={() => applyPreset(preset)}
                          className="text-left p-3 bg-white rounded-lg border hover:border-purple-300 hover:shadow-sm transition-all"
                        >
                          <div className="font-medium text-gray-800">{preset.position}</div>
                          <div className="text-xs text-gray-500">{preset.description}</div>
                          {preset.user_count > 0 && (
                            <div className="text-xs text-purple-600 mt-1">{preset.user_count} 人</div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {/* 超级权限 */}
                  <label className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all border-2 ${formData.permissions === '*'
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                    }`}>
                    <input
                      type="checkbox"
                      checked={formData.permissions === '*'}
                      onChange={(e) => setFormData({
                        ...formData,
                        permissions: e.target.checked ? '*' : ''
                      })}
                      className="w-5 h-5 text-amber-600 rounded"
                    />
                    <Lock size={18} className="text-amber-600" />
                    <div>
                      <p className="font-medium text-gray-800">超级权限</p>
                      <p className="text-xs text-gray-500">拥有系统所有权限</p>
                    </div>
                  </label>

                  {formData.permissions !== '*' && (
                    <div className="space-y-4">
                      {Object.entries(permissionGroups).map(([groupKey, group]) => (
                        <div key={groupKey} className={`border-2 border-${group.color}-100 rounded-xl p-3`}>
                          <h4 className={`text-sm font-medium text-${group.color}-600 mb-2`}>{group.label}</h4>
                          <div className="grid md:grid-cols-2 gap-3">
                            {getModulesByGroup(groupKey).map(module => {
                              const Icon = module.icon;
                              return (
                                <div key={module.id} className="border rounded-lg p-2">
                                  <div className="flex items-center gap-2 mb-2">
                                    <Icon size={14} className="text-gray-500" />
                                    <span className="text-sm font-medium text-gray-700">{module.name}</span>
                                  </div>
                                  <div className="space-y-1">
                                    {module.permissions.map(perm => (
                                      <label key={perm.key} className="flex items-center gap-2 text-xs cursor-pointer hover:bg-gray-50 p-1 rounded">
                                        <input
                                          type="checkbox"
                                          checked={hasPermission(perm.key)}
                                          onChange={() => togglePermission(perm.key)}
                                          className="w-3.5 h-3.5 text-blue-600 rounded"
                                        />
                                        <span className="text-gray-600">{perm.label}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="px-5 py-2.5 text-gray-600 hover:bg-gray-200 rounded-xl font-medium"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:shadow-lg font-medium flex items-center gap-2"
              >
                <Save size={16} />
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

