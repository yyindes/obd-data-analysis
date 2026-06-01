import { useState, useEffect } from 'react';
import { organizationAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  Users, Search, Phone, Mail, Building2, User, ChevronRight,
  ChevronDown, MapPin, Briefcase, X, Contact
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function ContactList() {
  const { user, updateUser } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'tree'
  const [expandedDepts, setExpandedDepts] = useState({});
  const [selectedContact, setSelectedContact] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [deptRes, empRes] = await Promise.all([
        organizationAPI.getDepartments().catch(() => ({ data: [] })),
        organizationAPI.getEmployees({ limit: 1000 }).catch(() => ({ data: { employees: [] } }))
      ]);
      setDepartments(deptRes.data || []);
      setEmployees(empRes.data?.employees || []);
    } catch (error) {
      console.error('Load contacts error:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleDept = (deptId) => {
    setExpandedDepts(prev => ({
      ...prev,
      [deptId]: !prev[deptId]
    }));
  };

  // 构建部门树
  const buildDeptTree = (parentId = null) => {
    return departments
      .filter(d => d.parent_id === parentId)
      .map(dept => ({
        ...dept,
        children: buildDeptTree(dept.id),
        members: employees.filter(e => e.department_id === dept.id)
      }));
  };

  // 过滤员工
  const filteredEmployees = employees.filter(emp => {
    const matchesSearch = !searchTerm ||
      emp.real_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.phone?.includes(searchTerm);

    const matchesDept = !selectedDept || emp.department_id === selectedDept;

    return matchesSearch && matchesDept;
  });

  // 按部门分组
  const groupedByDept = departments.reduce((acc, dept) => {
    const deptEmployees = filteredEmployees.filter(e => e.department_id === dept.id);
    if (deptEmployees.length > 0) {
      acc[dept.id] = {
        name: dept.name,
        employees: deptEmployees
      };
    }
    return acc;
  }, {});

  // 没有部门的员工
  const noDeptEmployees = filteredEmployees.filter(e => !e.department_id);

  // 开始编辑 (Removed)
  // 保存编辑 (Removed)
  // 取消编辑 (Removed)

  const renderContactCard = (contact) => (
    <div
      key={contact.id}
      onClick={() => setSelectedContact(contact)}
      className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 hover:shadow-lg transition-all cursor-pointer group"
    >
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-200 group-hover:scale-110 transition-transform">
          {contact.avatar ? (
            <img src={contact.avatar} alt="" className="w-14 h-14 rounded-xl object-cover" />
          ) : (
            <span className="text-white font-bold text-xl">
              {(contact.real_name || contact.username)?.[0]?.toUpperCase() || 'U'}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate group-hover:text-blue-600 transition-colors">
            {contact.real_name || contact.username}
          </h3>
          <p className="text-sm text-gray-500 truncate">
            {contact.position || '员工'}
          </p>
          <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400">
            {contact.department_name && (
              <span className="flex items-center px-2 py-1 bg-gray-50 rounded-lg">
                <Building2 size={12} className="mr-1" />
                {contact.department_name}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderTreeView = (deptTree, level = 0) => {
    return deptTree.map(dept => (
      <div key={dept.id} className={`${level > 0 ? 'ml-4' : ''}`}>
        <button
          onClick={() => toggleDept(dept.id)}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
        >
          {dept.children.length > 0 || dept.members.length > 0 ? (
            expandedDepts[dept.id] ? (
              <ChevronDown size={16} className="text-gray-400" />
            ) : (
              <ChevronRight size={16} className="text-gray-400" />
            )
          ) : (
            <span className="w-4" />
          )}
          <Building2 size={16} className="text-blue-500" />
          <span className="font-medium text-gray-700">{dept.name}</span>
          <span className="text-xs text-gray-400 ml-auto">
            {dept.members.length} 人
          </span>
        </button>

        {expandedDepts[dept.id] && (
          <div className="ml-6 space-y-1">
            {dept.members.map(member => (
              <button
                key={member.id}
                onClick={() => setSelectedContact(member)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-blue-50 transition-colors text-left"
              >
                <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-green-400 rounded-full flex items-center justify-center">
                  <span className="text-white font-medium text-sm">
                    {(member.real_name || member.username)?.[0]?.toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-800 truncate">
                    {member.real_name || member.username}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {member.position || '员工'}
                  </p>
                </div>
              </button>
            ))}
            {renderTreeView(dept.children, level + 1)}
          </div>
        )}
      </div>
    ));
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="relative overflow-hidden bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 rounded-2xl p-6 text-white">
        <div className="absolute inset-0 bg-grid-white/10" />
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />

        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
              <Users size={32} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">通讯录</h1>
              <p className="text-white/80 mt-1">查找同事联系方式</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode('list')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${viewMode === 'list'
                ? 'bg-white text-blue-600 shadow-lg'
                : 'bg-white/20 text-white hover:bg-white/30'
                }`}
            >
              列表视图
            </button>
            <button
              onClick={() => setViewMode('tree')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${viewMode === 'tree'
                ? 'bg-white text-blue-600 shadow-lg'
                : 'bg-white/20 text-white hover:bg-white/30'
                }`}
            >
              组织架构
            </button>
          </div>
        </div>
      </div>

      {/* 搜索栏 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <div className="relative">
          <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="搜索姓名、用户名、邮箱或电话..."
            className="w-full pl-12 pr-4 py-3 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
          />
        </div>

        {/* 部门筛选 */}
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            onClick={() => setSelectedDept(null)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${!selectedDept
              ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-200'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
          >
            全部
          </button>
          {departments.map(dept => (
            <button
              key={dept.id}
              onClick={() => setSelectedDept(dept.id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${selectedDept === dept.id
                ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-200'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
            >
              {dept.name}
            </button>
          ))}
        </div>
      </div>

      {/* 内容区域 */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
        </div>
      ) : viewMode === 'tree' ? (
        /* 树形视图 */
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          {buildDeptTree().length > 0 ? (
            <div className="space-y-1">
              {renderTreeView(buildDeptTree())}
            </div>
          ) : (
            <div className="text-center py-16">
              <div className="w-20 h-20 bg-blue-100 rounded-full mx-auto flex items-center justify-center mb-4">
                <Building2 size={40} className="text-blue-400" />
              </div>
              <p className="text-gray-500">暂无组织架构数据</p>
            </div>
          )}
        </div>
      ) : (
        /* 列表视图 */
        <div className="space-y-6">
          {Object.entries(groupedByDept).map(([deptId, group]) => (
            <div key={deptId}>
              <h3 className="font-bold text-gray-700 mb-4 flex items-center">
                <div className="p-2 bg-blue-100 rounded-lg mr-3">
                  <Building2 size={18} className="text-blue-600" />
                </div>
                {group.name}
                <span className="text-sm font-normal text-gray-400 ml-2">
                  ({group.employees.length} 人)
                </span>
              </h3>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.employees.map(emp => renderContactCard(emp))}
              </div>
            </div>
          ))}

          {noDeptEmployees.length > 0 && (
            <div>
              <h3 className="font-bold text-gray-700 mb-4 flex items-center">
                <div className="p-2 bg-gray-100 rounded-lg mr-3">
                  <Users size={18} className="text-gray-500" />
                </div>
                未分配部门
                <span className="text-sm font-normal text-gray-400 ml-2">
                  ({noDeptEmployees.length} 人)
                </span>
              </h3>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {noDeptEmployees.map(emp => renderContactCard(emp))}
              </div>
            </div>
          )}

          {filteredEmployees.length === 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center">
              <div className="w-20 h-20 bg-blue-100 rounded-full mx-auto flex items-center justify-center mb-4">
                <Users size={40} className="text-blue-400" />
              </div>
              <h3 className="text-gray-500">
                {searchTerm ? '未找到匹配的联系人' : '暂无联系人'}
              </h3>
            </div>
          )}
        </div>
      )}

      {/* 联系人详情模态框 */}
      {selectedContact && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedContact(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md overflow-hidden relative max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 关闭按钮 */}
            <button
              onClick={() => setSelectedContact(null)}
              className="absolute top-4 right-4 z-10 w-10 h-10 bg-white/20 hover:bg-white/40 rounded-xl flex items-center justify-center text-white transition-colors"
            >
              <X size={20} />
            </button>

            {/* 头部背景 */}
            <div className="bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 px-6 py-10 text-center">
              <div className="w-24 h-24 bg-white rounded-2xl mx-auto flex items-center justify-center shadow-xl">
                {selectedContact.avatar ? (
                  <img src={selectedContact.avatar} alt="" className="w-24 h-24 rounded-2xl object-cover" />
                ) : (
                  <span className="text-4xl font-bold text-blue-600">
                    {(selectedContact.real_name || selectedContact.username)?.[0]?.toUpperCase()}
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-bold text-white mt-4">
                {selectedContact.real_name || selectedContact.username}
              </h2>
              <p className="text-blue-100 mt-1 text-lg">
                {selectedContact.position || '员工'}
              </p>
            </div>

            {/* 详细信息 */}
            <div className="p-6 space-y-4">
              {selectedContact.department_name && (
                <div className="flex items-center text-gray-700">
                  <Building2 size={20} className="text-gray-400 mr-3" />
                  <span>{selectedContact.department_name}</span>
                </div>
              )}

              {selectedContact.email && (
                <a
                  href={`mailto:${selectedContact.email}`}
                  className="flex items-center text-gray-700 hover:text-blue-600 transition-colors"
                >
                  <Mail size={20} className="text-gray-400 mr-3" />
                  <span>{selectedContact.email}</span>
                </a>
              )}

              {selectedContact.phone && (
                <a
                  href={`tel:${selectedContact.phone}`}
                  className="flex items-center text-gray-700 hover:text-blue-600 transition-colors"
                >
                  <Phone size={20} className="text-gray-400 mr-3" />
                  <span>{selectedContact.phone}</span>
                </a>
              )}

              {selectedContact.username && (
                <div className="flex items-center text-gray-700">
                  <User size={20} className="text-gray-400 mr-3" />
                  <span>@{selectedContact.username}</span>
                </div>
              )}
            </div>

            {/* 操作按钮 */}
            <div className="px-6 pb-6 flex gap-3">
              {selectedContact.phone && (
                <a
                  href={`tel:${selectedContact.phone}`}
                  className="flex-1 flex items-center justify-center py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  <Phone size={18} className="mr-2" />
                  拨打电话
                </a>
              )}
              {selectedContact.email && (
                <a
                  href={`mailto:${selectedContact.email}`}
                  className="flex-1 flex items-center justify-center py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Mail size={18} className="mr-2" />
                  发送邮件
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
