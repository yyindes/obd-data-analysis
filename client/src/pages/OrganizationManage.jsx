import { useState, useEffect } from 'react';
import { organizationAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  Building2, Users, Plus, Edit, Trash2, ChevronRight, ChevronDown,
  User, Phone, Mail, Save, X, AlertCircle, Settings, Network, Zap, Shield, Microscope, Bell
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function OrganizationManage({ isEmbedded = false }) {
  const { user, updateUser } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [serverOrgTree, setServerOrgTree] = useState([]); // 新增：服务端树数据
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('structure'); // 'structure' | 'departments' | 'employees'
  const [expandedDepts, setExpandedDepts] = useState({});
  const [selectedDept, setSelectedDept] = useState(null);

  // 模态框状态
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [editingEmp, setEditingEmp] = useState(null);

  // 表单数据
  const [deptForm, setDeptForm] = useState({ name: '', parent_id: '', description: '' });
  const [empForm, setEmpForm] = useState({ real_name: '', phone: '', department_id: '', position: '', permissions: '' });

  // 可用的专有权限列表
  const availablePermissions = [
    { key: 'equipment:access', label: '设备管理', icon: Microscope, description: '访问设备管理栏目' },
    { key: 'announcement:publish', label: '公告发布', icon: Bell, description: '发布、编辑、删除公告通知' },
  ];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [deptRes, empRes, treeRes] = await Promise.all([
        organizationAPI.getDepartments(),
        organizationAPI.getEmployees({ limit: 1000 }), // 增加 limit 以获取更多用于统计的员工数据
        organizationAPI.getTree() // 获取完整的组织架构树
      ]);
      console.log('获取员工数据:', empRes.data?.employees);
      setDepartments(deptRes.data || []);
      setEmployees(empRes.data?.employees || []);
      // 递归排序成员：董事长 > 总经理 > 副总经理 > 监事长/书记 > 部长 > 其他
      const sortMembers = (members) => {
        const priority = { '董事长': 1, '总经理': 2, '副总经理': 3, '监事长': 3, '党支部书记': 3, '部长': 4 };
        return [...members].sort((a, b) => {
          // 精确匹配
          let pA = priority[a.position] || 99;
          let pB = priority[b.position] || 99;

          // 模糊匹配 (如 "行政部部长")
          if (pA === 99 && a.position?.includes('部长')) pA = 4;
          if (pB === 99 && b.position?.includes('部长')) pB = 4;

          return pA - pB;
        });
      };

      const processTreeData = (nodes) => {
        return nodes.map(node => ({
          ...node,
          members: sortMembers(node.members || []),
          children: processTreeData(node.children || [])
        }));
      };

      const processedTree = processTreeData(treeRes.data || []);
      setServerOrgTree(processedTree);

      // 默认选中第一个节点（公司层级）
      if (processedTree.length > 0) {
        setSelectedDept(processedTree[0]);
      }

      // 默认只展开有子部门的节点（部门层级），不展开人员列表
      const expanded = {};
      const setInitialExpansion = (nodes) => {
        nodes.forEach(node => {
          if (node.children && node.children.length > 0) {
            expanded[node.id] = true;
            setInitialExpansion(node.children);
          }
        });
      };
      setInitialExpansion(processedTree);
      setExpandedDepts(expanded);
    } catch (error) {
      console.error('Load data error:', error);
    } finally {
      setLoading(false);
    }
  };

  // 之前的 buildDeptTree 逻辑已不再需要作为核心构建逻辑，但保留用于兼容性或本地变换
  // 这里直接使用服务端返回的树结构作为数据源

  const toggleDept = (deptId) => {
    setExpandedDepts(prev => ({ ...prev, [deptId]: !prev[deptId] }));
  };

  // 部门操作
  const handleAddDept = (parentId = null) => {
    setEditingDept(null);
    setDeptForm({ name: '', parent_id: parentId || '', description: '' });
    setShowDeptModal(true);
  };

  const handleEditDept = (dept) => {
    setEditingDept(dept);
    setDeptForm({ name: dept.name, parent_id: dept.parent_id || '', description: dept.description || '' });
    setShowDeptModal(true);
  };

  const handleDeleteDept = async (dept) => {
    if (!confirm(`确定要删除部门"${dept.name}"吗？`)) return;
    try {
      await organizationAPI.deleteDepartment(dept.id);
      toast.success('部门已删除');
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.error || '删除失败');
    }
  };

  const handleSaveDept = async (e) => {
    e.preventDefault();
    if (!deptForm.name.trim()) {
      toast.error('请输入部门名称');
      return;
    }
    try {
      if (editingDept) {
        await organizationAPI.updateDepartment(editingDept.id, deptForm);
        toast.success('部门已更新');
      } else {
        await organizationAPI.createDepartment(deptForm);
        toast.success('部门已创建');
      }
      setShowDeptModal(false);
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.error || '操作失败');
    }
  };

  // 员工操作
  const handleEditEmp = (emp) => {
    setEditingEmp(emp);
    setEmpForm({
      real_name: emp.real_name || '',
      phone: emp.phone || '',
      department_id: emp.department_id || '',
      position: emp.position || '',
      permissions: emp.permissions || ''
    });
    setShowEmpModal(true);
  };

  const handleSaveEmp = async (e) => {
    e.preventDefault();
    try {
      // 确保 department_id 正确处理，空字符串转为 null
      const updateData = {
        ...empForm,
        department_id: empForm.department_id || null,
        permissions: empForm.permissions || ''
      };
      console.log('组织架构-保存员工:', { id: editingEmp.id, data: updateData });

      const response = await organizationAPI.updateEmployee(editingEmp.id, updateData);

      // 如果编辑的是当前登录用户，更新全局用户信息
      if (editingEmp.id === user?.id) {
        const updatedUser = { ...user, ...response.data };
        updateUser(updatedUser);
      }

      toast.success('员工信息已更新');
      setShowEmpModal(false);
      setSelectedDept(null);
      await loadData();
    } catch (error) {
      console.error('更新失败:', error);
      toast.error(error.response?.data?.error || '更新失败');
    }
  };

  // 渲染组织架构树
  const renderOrgTree = (nodes, level = 0) => {
    return nodes.map(node => (
      <div key={node.id} className={`${level > 0 ? 'ml-6' : ''}`}>
        <div
          className={`relative flex items-center gap-2 p-2 rounded-xl transition-colors duration-200 group cursor-pointer border mb-1
            ${selectedDept?.id === node.id
              ? 'bg-indigo-50 border-indigo-200 text-indigo-700 font-medium'
              : 'bg-white border-transparent hover:bg-gray-50 text-gray-700'}`}
          onClick={() => setSelectedDept(node)}
        >
          <button
            onClick={(e) => { e.stopPropagation(); toggleDept(node.id); }}
            className={`p-1 rounded-lg transition-colors flex-shrink-0
              ${expandedDepts[node.id] ? 'text-gray-500 hover:bg-gray-200' : 'text-gray-400 hover:bg-gray-100'}
              ${(node.children.length === 0 && node.members.length === 0) ? 'invisible' : ''}`}
          >
            {expandedDepts[node.id]
              ? <ChevronDown size={14} />
              : <ChevronRight size={14} />}
          </button>

          <Building2
            size={18}
            className={`flex-shrink-0 transition-colors ${selectedDept?.id === node.id ? 'text-indigo-600' : 'text-gray-400'}`}
          />

          <div className="flex-1 min-w-0 flex items-center gap-2">
            <span className="truncate text-sm">{node.name}</span>
            {(node.members.length > 0 || node.children.length > 0) && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full transition-colors flex-shrink-0
                ${selectedDept?.id === node.id
                  ? 'bg-indigo-100 text-indigo-600'
                  : 'bg-gray-100 text-gray-500 group-hover:bg-gray-200'}`}>
                {node.members.length > 0 ? `${node.members.length}人` : `${node.children.length}子部门`}
              </span>
            )}
          </div>

          {(user?.role === 'admin' || user?.role === 'superadmin') && (
            <div className="flex items-center gap-1 ml-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <button
                onClick={(e) => { e.stopPropagation(); handleAddDept(node.id); }}
                className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                title="添加子部门"
              >
                <Plus size={14} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleEditDept(node); }}
                className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                title="编辑部门"
              >
                <Edit size={14} />
              </button>
              {node.children.length === 0 && node.members.length === 0 && (
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteDept(node); }}
                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="删除部门"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          )}
        </div>

        {expandedDepts[node.id] && (
          <div className="relative ml-2 pl-4 border-l border-gray-100 mt-1 space-y-1">
            {/* 部门成员 (先渲染成员，确保领导在最上面) */}
            {node.members.length > 0 && (
              <div className="pt-1 pb-1">
                {node.members.map(member => (
                  <div
                    key={member.id}
                    onClick={() => handleEditEmp(member)}
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 cursor-pointer group/member transition-colors ml-4"
                  >
                    <div className="w-6 h-6 bg-gradient-to-br from-indigo-400 to-purple-400 rounded-full flex items-center justify-center shadow-sm flex-shrink-0">
                      <span className="text-white text-[10px] font-bold">
                        {(member.real_name || member.username)?.[0]?.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0 flex items-baseline gap-2">
                      <p className="text-sm text-gray-700 truncate">
                        {member.real_name || member.username}
                      </p>
                      <p className="text-[10px] text-gray-400 truncate">
                        {member.position || '员工'}
                      </p>
                    </div>
                    {(user?.role === 'admin' || user?.role === 'superadmin') && (
                      <Edit size={12} className="text-gray-300 group-hover/member:text-indigo-500 opacity-0 group-hover/member:opacity-100 transition-colors" />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* 子部门 */}
            {renderOrgTree(node.children, level + 1)}
          </div>
        )}
      </div>
    ));
  };

  // 组织架构图表视图
  const renderOrgChart = (nodes, isRoot = true) => {
    if (nodes.length === 0) return null;

    return (
      <div className={`flex flex-col items-center ${isRoot ? '' : 'mt-4'}`}>
        {nodes.map((node, index) => (
          <div key={node.id} className="flex flex-col items-center">
            {/* 连接线 */}
            {!isRoot && <div className="w-px h-4 bg-gray-300" />}

            {/* 节点 */}
            <div
              className={`px-4 py-2 rounded-lg border-2 text-center cursor-pointer transition-all hover:shadow-md ${selectedDept?.id === node.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-300 bg-white hover:border-blue-300'
                }`}
              onClick={() => setSelectedDept(node)}
            >
              <p className="font-medium text-gray-900">{node.name}</p>
              <p className="text-xs text-gray-500">{node.members.length} 人</p>
            </div>

            {/* 子节点 */}
            {node.children.length > 0 && (
              <>
                <div className="w-px h-4 bg-gray-300" />
                <div className="flex items-start gap-4">
                  {node.children.length > 1 && (
                    <div className="absolute h-px bg-gray-300" style={{ width: `${(node.children.length - 1) * 160}px` }} />
                  )}
                  {node.children.map((child, childIndex) => (
                    <div key={child.id} className="flex flex-col items-center">
                      {renderOrgChart([child], false)}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  const orgTree = serverOrgTree;

  return (
    <div className="space-y-6">
      {/* 页面标题 - 仅在非嵌入模式下显示 */}
      {!isEmbedded && (
        <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-cyan-600 to-green-600 rounded-2xl p-6 text-white">
          <div className="absolute inset-0 bg-grid-white/10" />
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />

          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
                <Network size={32} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">组织架构管理</h1>
                <p className="text-white/80 mt-1">管理公司部门和人员结构</p>
              </div>
            </div>
            {(user?.role === 'admin' || user?.role === 'superadmin') && (
              <button
                onClick={() => handleAddDept()}
                className="inline-flex items-center px-5 py-2.5 bg-white text-blue-600 rounded-xl hover:bg-blue-50 transition-all shadow-lg hover:shadow-xl font-medium"
              >
                <Plus size={20} className="mr-2" />
                添加部门
              </button>
            )}
          </div>
        </div>
      )}

      {/* 主要内容区域 - 双栏布局 */}
      <div className="grid lg:grid-cols-2 gap-6 items-start h-[calc(100vh-140px)]">

        {/* 左侧：组织架构树 (50%) */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden h-full flex flex-col">
          <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white flex-shrink-0 flex items-center justify-between">
            <h2 className="font-bold text-gray-900 flex items-center text-lg">
              <div className="p-2 bg-blue-100 rounded-lg mr-3">
                <Building2 size={20} className="text-blue-600" />
              </div>
              组织架构
            </h2>
            {(user?.role === 'admin' || user?.role === 'superadmin') && (
              <button
                onClick={() => handleAddDept()}
                className="inline-flex items-center px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all shadow-sm hover:shadow text-sm font-medium"
              >
                <Plus size={16} className="mr-1" />
                添加部门
              </button>
            )}
          </div>
          <div className="p-5 flex-1 overflow-y-auto custom-scrollbar">
            {orgTree.length > 0 ? (
              <div className="space-y-1">
                {renderOrgTree(orgTree)}
              </div>
            ) : (
              <div className="text-center py-16">
                <div className="w-20 h-20 bg-white rounded-full mx-auto flex items-center justify-center mb-4 shadow-sm border border-gray-100">
                  <Building2 size={32} className="text-gray-300" />
                </div>
                <p className="text-gray-500 mb-4">暂无组织架构</p>
                {(user?.role === 'admin' || user?.role === 'superadmin') && (
                  <button
                    onClick={() => handleAddDept()}
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Plus size={18} className="mr-2" />
                    添加第一个部门
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 右侧：统计卡片 + 部门详情 (50%) */}
        <div className="flex flex-col gap-6 h-full overflow-y-auto custom-scrollbar pr-1">

          {/* 部门详情 (Filling the height) */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden h-full">
            <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
              <h2 className="font-bold text-gray-900 flex items-center text-lg">
                <div className="p-2 bg-gray-100 rounded-lg mr-3">
                  <Zap size={20} className="text-gray-600" />
                </div>
                部门详情
              </h2>
            </div>
            <div className="p-5">
              {selectedDept ? (
                <div className="space-y-5">
                  <div className="text-center pb-5 border-b border-dashed">
                    <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-2xl mx-auto flex items-center justify-center mb-4 shadow-lg shadow-blue-200">
                      <Building2 size={36} className="text-white" />
                    </div>
                    <h3 className="font-bold text-xl text-gray-900">{selectedDept.name}</h3>
                    {selectedDept.description && (
                      <p className="text-sm text-gray-500 mt-2">{selectedDept.description}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="text-center p-3 bg-blue-50 rounded-xl">
                      <p className="text-2xl font-bold text-blue-600">{selectedDept.members?.length || 0}</p>
                      <p className="text-xs text-gray-500 mt-1">部门人数</p>
                    </div>
                    <div className="text-center p-3 bg-green-50 rounded-xl">
                      <p className="text-2xl font-bold text-green-600">{selectedDept.children?.length || 0}</p>
                      <p className="text-xs text-gray-500 mt-1">子部门</p>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded-xl">
                      <p className="text-lg font-bold text-purple-600 truncate">
                        {departments.find(d => d.id === selectedDept.parent_id)?.name?.slice(0, 4) || '-'}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">上级</p>
                    </div>
                  </div>

                  {/* 部门成员预览 (前8人) */}
                  {selectedDept.members && selectedDept.members.length > 0 && (
                    <div className="pt-4">
                      <h4 className="font-semibold text-gray-700 mb-3 flex items-center justify-between">
                        <div className="flex items-center">
                          <Users size={16} className="mr-2 text-gray-400" />
                          部门成员
                        </div>
                        <span className="text-xs text-gray-400 font-normal">共 {selectedDept.members.length} 人</span>
                      </h4>
                      <div className="grid grid-cols-2 gap-2 max-h-[240px] overflow-y-auto">
                        {selectedDept.members.map(member => (
                          <div
                            key={member.id}
                            className="flex items-center gap-2 p-2 bg-gray-50 border border-gray-100 rounded-xl"
                          >
                            <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-green-400 rounded-full flex items-center justify-center shadow flex-shrink-0">
                              <span className="text-white text-xs font-bold">
                                {(member.real_name || member.username)?.[0]?.toUpperCase()}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-800 truncate">
                                {member.real_name || member.username}
                              </p>
                              <p className="text-[10px] text-gray-500 truncate">{member.position || '员工'}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(user?.role === 'admin' || user?.role === 'superadmin') && (
                    <div className="pt-4 grid grid-cols-2 gap-3">
                      <button
                        onClick={() => handleEditDept(selectedDept)}
                        className="py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:shadow-lg hover:shadow-blue-200 transition-all text-sm font-medium"
                      >
                        编辑部门
                      </button>
                      <button
                        onClick={() => handleAddDept(selectedDept.id)}
                        className="py-2.5 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all text-sm font-medium"
                      >
                        添加子部门
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-16">
                  <div className="w-16 h-16 bg-gray-100 rounded-full mx-auto flex items-center justify-center mb-4">
                    <Building2 size={32} className="text-gray-300" />
                  </div>
                  <p className="text-gray-400">点击左侧部门查看详情</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 部门编辑模态框 */}
      {showDeptModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-blue-600 to-cyan-600 px-6 py-4">
              <h2 className="text-xl font-bold text-white">
                {editingDept ? '编辑部门' : '添加部门'}
              </h2>
            </div>
            <form onSubmit={handleSaveDept} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">部门名称 *</label>
                <input
                  type="text"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  placeholder="输入部门名称"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">上级部门</label>
                <select
                  value={deptForm.parent_id}
                  onChange={(e) => setDeptForm({ ...deptForm, parent_id: e.target.value })}
                  className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                >
                  <option value="">无（顶级部门）</option>
                  {departments
                    .filter(d => d.id !== editingDept?.id)
                    .map(dept => (
                      <option key={dept.id} value={dept.id}>{dept.name}</option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">部门描述</label>
                <textarea
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all resize-none"
                  rows={3}
                  placeholder="部门职责描述（可选）"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeptModal(false)}
                  className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:shadow-lg hover:shadow-blue-200 transition-all font-medium"
                >
                  {editingDept ? '保存' : '创建'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 员工编辑模态框 */}
      {showEmpModal && editingEmp && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-green-500 to-emerald-500 px-6 py-6 text-center">
              <div className="w-20 h-20 bg-white rounded-full mx-auto flex items-center justify-center shadow-lg">
                <span className="text-3xl font-bold text-green-600">
                  {(editingEmp.real_name || editingEmp.username)?.[0]?.toUpperCase()}
                </span>
              </div>
              <p className="mt-3 text-white/90">@{editingEmp.username}</p>
            </div>
            <form onSubmit={handleSaveEmp} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">姓名</label>
                <input
                  type="text"
                  value={empForm.real_name}
                  onChange={(e) => setEmpForm({ ...empForm, real_name: e.target.value })}
                  className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                  placeholder="员工姓名"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">联系电话</label>
                <input
                  type="text"
                  value={empForm.phone}
                  onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                  className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                  placeholder="联系电话"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">所属部门</label>
                <select
                  value={empForm.department_id}
                  onChange={(e) => setEmpForm({ ...empForm, department_id: e.target.value })}
                  className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                >
                  <option value="">未分配</option>
                  {departments.map(dept => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">职位</label>
                <input
                  type="text"
                  value={empForm.position}
                  onChange={(e) => setEmpForm({ ...empForm, position: e.target.value })}
                  className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                  placeholder="职位名称"
                />
              </div>

              {/* 专有权限设置 */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  <Shield size={14} className="inline mr-1" />
                  专有权限
                </label>
                <div className="space-y-2 p-3 bg-gray-50 rounded-xl">
                  {availablePermissions.map(perm => {
                    const hasPermission = empForm.permissions.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-all ${hasPermission ? 'bg-green-100 border-2 border-green-300' : 'bg-white border-2 border-gray-200 hover:border-gray-300'
                          }`}
                      >
                        <input
                          type="checkbox"
                          checked={hasPermission}
                          onChange={(e) => {
                            const currentPerms = empForm.permissions ? empForm.permissions.split(',').filter(p => p) : [];
                            if (e.target.checked) {
                              currentPerms.push(perm.key);
                            } else {
                              const idx = currentPerms.indexOf(perm.key);
                              if (idx > -1) currentPerms.splice(idx, 1);
                            }
                            setEmpForm({ ...empForm, permissions: currentPerms.join(',') });
                          }}
                          className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                        />
                        <perm.icon size={18} className={hasPermission ? 'text-green-600' : 'text-gray-400'} />
                        <div className="flex-1">
                          <p className={`font-medium text-sm ${hasPermission ? 'text-green-700' : 'text-gray-700'}`}>
                            {perm.label}
                          </p>
                          <p className="text-xs text-gray-500">{perm.description}</p>
                        </div>
                      </label>
                    );
                  })}
                  {editingEmp?.role === 'admin' && (
                    <div className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg flex items-center gap-1">
                      <AlertCircle size={12} />
                      管理员自动拥有所有权限
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEmpModal(false)}
                  className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl hover:shadow-lg hover:shadow-green-200 transition-all font-medium"
                >
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
