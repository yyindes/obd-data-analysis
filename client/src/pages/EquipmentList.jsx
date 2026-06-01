import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { equipmentAPI, organizationAPI, uploadAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  Box, Search, Plus, Edit, Trash2, Eye, Filter, QrCode,
  Wrench, ArrowLeftRight, AlertTriangle, BarChart3, Settings,
  ChevronDown, X, Calendar, User, MapPin, Tag, Package, RotateCcw, CheckCircle, ArrowLeft
} from 'lucide-react';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import { Camera, ImagePlus } from 'lucide-react';

// 默认状态配置（后备，待后端数据加载）
const defaultStatusConfig = {
  normal: { label: '正常', color: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  borrowed: { label: '借用中', color: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' },
  shared: { label: '共享中', color: 'bg-purple-100 text-purple-700', dot: 'bg-purple-500' },
  maintenance: { label: '维护中', color: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500' },
  scrapping: { label: '待报废', color: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500' },
  scrapped: { label: '已报废', color: 'bg-gray-100 text-gray-500', dot: 'bg-gray-400' }
};

export default function EquipmentList() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [equipments, setEquipments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [currentCategory, setCurrentCategory] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState(null);
  const [statusConfig, setStatusConfig] = useState(defaultStatusConfig);
  const [statusList, setStatusList] = useState([]);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configTab, setConfigTab] = useState('category'); // category | status

  // Helper for checking permissions
  const hasPermission = (perm) => {
    if (user?.role === 'admin' || user?.role === 'superadmin') return true;
    return user?.permissions?.includes(perm);
  };

  // 模态框状态
  const [showModal, setShowModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [activeTab, setActiveTab] = useState('info'); // info, maintenance, borrow, scrap
  const [maintenanceRecords, setMaintenanceRecords] = useState([]);
  const [borrowRecords, setBorrowRecords] = useState([]);
  const [scrapRecords, setScrapRecords] = useState([]);

  // 操作模态框状态
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [showScrapModal, setShowScrapModal] = useState(false);
  const [maintenanceForm, setMaintenanceForm] = useState({ type: '', description: '', cost: '' });
  const [borrowForm, setBorrowForm] = useState({ expected_return_date: '', purpose: '' });
  const [scrapForm, setScrapForm] = useState({ reason: '', residual_value: '', disposal_method: '' });

  // 表单数据
  const [form, setForm] = useState({
    name: '', code: '', category_id: categoryId || '', model: '', brand: '',
    specifications: '', purchase_date: '', purchase_price: '',
    warranty_date: '', supplier: '', location: '', custodian_id: '', description: '', images: ''
  });
  const [uploading, setUploading] = useState(false);
  const [imageList, setImageList] = useState([]);

  useEffect(() => {
    loadData();
    loadStats();
  }, [currentPage, categoryId, selectedStatus, searchTerm]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [eqRes, catRes, empRes, statusRes] = await Promise.all([
        equipmentAPI.getAll({
          page: currentPage,
          limit: 12,
          category_id: categoryId || undefined,
          status: selectedStatus || undefined,
          search: searchTerm || undefined
        }),
        equipmentAPI.getCategories(),
        organizationAPI.getEmployees({ limit: 100 }),
        equipmentAPI.getStatus()
      ]);
      setEquipments(eqRes.data?.data || []);
      setTotalPages(eqRes.data?.pagination?.totalPages || 1);
      setCategories(catRes.data || []);
      setEmployees(empRes.data?.employees || []);
      if (statusRes.data?.config) {
        setStatusConfig(statusRes.data.config);
        setStatusList(statusRes.data.list || []);
      }
      // 设置当前分类信息
      if (categoryId && catRes.data) {
        const cat = catRes.data.find(c => c.id === categoryId);
        setCurrentCategory(cat || null);
      }
    } catch (error) {
      console.error('Load data error:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const res = await equipmentAPI.getStats();
      setStats(res.data);
    } catch (error) {
      console.error('Load stats error:', error);
    }
  };

  const handleAdd = () => {
    setEditingEquipment(null);
    setForm({
      name: '', code: '', category_id: categoryId || '', model: '', brand: '',
      specifications: '', purchase_date: '', purchase_price: '',
      warranty_date: '', supplier: '', location: '', custodian_id: '', description: '', images: ''
    });
    setImageList([]);
    setShowModal(true);
  };

  const handleEdit = (eq) => {
    setEditingEquipment(eq);
    setForm({
      name: eq.name || '',
      code: eq.code || '',
      category_id: eq.category_id || '',
      model: eq.model || '',
      brand: eq.brand || '',
      specifications: eq.specifications || '',
      purchase_date: eq.purchase_date?.split('T')[0] || '',
      purchase_price: eq.purchase_price || '',
      warranty_date: eq.warranty_date?.split('T')[0] || '',
      supplier: eq.supplier || '',
      location: eq.location || '',
      custodian_id: eq.custodian_id || '',
      description: eq.description || '',
      images: eq.images || ''
    });
    setImageList(eq.images ? eq.images.split(',').filter(Boolean) : []);
    setShowModal(true);
  };

  const handleView = async (eq) => {
    setSelectedEquipment(eq);
    setActiveTab('info');
    setShowDetailModal(true);
    // 加载相关记录
    try {
      const [maintRes, borrowRes, scrapRes] = await Promise.all([
        equipmentAPI.getMaintenance(eq.id),
        equipmentAPI.getBorrow(eq.id),
        equipmentAPI.getScrap(eq.id)
      ]);
      setMaintenanceRecords(maintRes.data || []);
      setBorrowRecords(borrowRes.data || []);
      setScrapRecords(scrapRes.data || []);
    } catch (error) {
      console.error('Load records error:', error);
    }
  };

  const handleSave = async () => {
    if (!form.name || !form.code) {
      toast.error('设备名称和编码不能为空');
      return;
    }
    try {
      const saveData = { ...form, images: imageList.join(',') };
      if (editingEquipment) {
        await equipmentAPI.update(editingEquipment.id, saveData);
        toast.success('设备已更新');
      } else {
        await equipmentAPI.create(saveData);
        toast.success('设备已添加');
      }
      setShowModal(false);
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '操作失败');
    }
  };

  const handleDelete = async (eq) => {
    if (!confirm(`确定要删除设备"${eq.name}"吗？`)) return;
    try {
      await equipmentAPI.delete(eq.id);
      toast.success('设备已删除');
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '删除失败');
    }
  };

  // 生成二维码 - 使用公开页面URL
  const generateQRCode = async (equipment) => {
    try {
      // 使用公开页面URL作为二维码内容
      const qrUrl = `${window.location.origin}/e/${equipment.code}`;
      const url = await QRCode.toDataURL(qrUrl, {
        width: 300,
        margin: 2,
        color: { dark: '#4F46E5', light: '#FFFFFF' }
      });
      // 创建下载链接
      const link = document.createElement('a');
      link.href = url;
      link.download = `设备二维码_${equipment.code}.png`;
      link.click();
      toast.success('二维码已生成，扫码可查看设备信息');
    } catch (error) {
      toast.error('生成二维码失败');
    }
  };

  // 上传图片
  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    if (imageList.length + files.length > 5) {
      toast.error('最多上传5张图片');
      return;
    }
    setUploading(true);
    try {
      for (const file of files) {
        const res = await uploadAPI.uploadFile(file);
        if (res.data?.url) {
          setImageList(prev => [...prev, res.data.url]);
        }
      }
      toast.success('图片上传成功');
    } catch (error) {
      toast.error('图片上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 删除图片
  const removeImage = (index) => {
    setImageList(prev => prev.filter((_, i) => i !== index));
  };

  // 添加维护记录
  const handleAddMaintenance = async () => {
    if (!maintenanceForm.type) {
      toast.error('请选择维护类型');
      return;
    }
    try {
      await equipmentAPI.createMaintenance(selectedEquipment.id, maintenanceForm);
      toast.success('维护记录已添加');
      setShowMaintenanceModal(false);
      // 刷新维护记录
      const res = await equipmentAPI.getMaintenance(selectedEquipment.id);
      setMaintenanceRecords(res.data || []);
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '添加失败');
    }
  };

  // 借用设备
  const handleBorrow = async () => {
    try {
      await equipmentAPI.createBorrow(selectedEquipment.id, borrowForm);
      toast.success('借用成功');
      setShowBorrowModal(false);
      // 刷新记录
      const res = await equipmentAPI.getBorrow(selectedEquipment.id);
      setBorrowRecords(res.data || []);
      // 更新设备状态
      setSelectedEquipment({ ...selectedEquipment, status: 'borrowed' });
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '借用失败');
    }
  };

  // 归还设备
  const handleReturn = async (borrowId) => {
    if (!confirm('确定要归还该设备吗？')) return;
    try {
      await equipmentAPI.returnBorrow(borrowId, { return_condition: '正常' });
      toast.success('归还成功');
      // 刷新记录
      const res = await equipmentAPI.getBorrow(selectedEquipment.id);
      setBorrowRecords(res.data || []);
      // 更新设备状态
      setSelectedEquipment({ ...selectedEquipment, status: 'normal' });
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '归还失败');
    }
  };

  // 申请报废
  const handleScrap = async () => {
    if (!scrapForm.reason) {
      toast.error('请填写报废原因');
      return;
    }
    try {
      await equipmentAPI.createScrap(selectedEquipment.id, scrapForm);
      toast.success('报废申请已提交');
      setShowScrapModal(false);
      // 刷新记录
      const res = await equipmentAPI.getScrap(selectedEquipment.id);
      setScrapRecords(res.data || []);
      setSelectedEquipment({ ...selectedEquipment, status: 'scrapping' });
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '申请失败');
    }
  };

  // 审批报废
  const handleApproveScrap = async (scrapId, approved) => {
    if (!confirm(`确定要${approved ? '批准' : '拒绝'}该报废申请吗？`)) return;
    try {
      await equipmentAPI.approveScrap(scrapId, { approved });
      toast.success(approved ? '已批准报废' : '已拒绝报废');
      // 刷新记录
      const res = await equipmentAPI.getScrap(selectedEquipment.id);
      setScrapRecords(res.data || []);
      setSelectedEquipment({ ...selectedEquipment, status: approved ? 'scrapped' : 'normal' });
      loadData();
      loadStats();
    } catch (error) {
      toast.error(error.response?.data?.error || '审批失败');
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 rounded-2xl p-6 text-white">
        <div className="absolute inset-0 bg-grid-white/10" />
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-4">
            {categoryId && (
              <button
                onClick={() => navigate('/equipment')}
                className="p-2 bg-white/20 backdrop-blur rounded-lg hover:bg-white/30 transition-all"
                title="返回分类列表"
              >
                <ArrowLeft size={24} className="text-white" />
              </button>
            )}
            <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
              {currentCategory?.icon ? (
                <span className="text-2xl">{currentCategory.icon}</span>
              ) : (
                <Box size={32} className="text-white" />
              )}
            </div>
            <div>
              <h1 className="text-2xl font-bold">
                {currentCategory ? currentCategory.name : '设备管理'}
              </h1>
              <p className="text-white/80 mt-1">
                {currentCategory ? `管理${currentCategory.name}的设备` : '选择项目分类查看设备'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(user?.role === 'admin' || user?.role === 'superadmin') && (
              <button
                onClick={() => setShowConfigModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-white/20 text-white rounded-xl font-medium hover:bg-white/30 transition-all"
              >
                <Settings size={18} />
                配置
              </button>
            )}
            {hasPermission('equipment:access') && (
              <button
                onClick={handleAdd}
                className="flex items-center gap-2 px-5 py-2.5 bg-white text-indigo-600 rounded-xl font-medium hover:shadow-lg transition-all"
              >
                <Plus size={20} />
                添加设备
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 统计卡片 */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">设备总数</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{stats.total}</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl shadow-lg">
                <Package className="text-white" size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">正常运行</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{stats.normal}</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl shadow-lg">
                <Box className="text-white" size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">借用中</p>
                <p className="text-3xl font-bold text-blue-600 mt-1">{stats.borrowed}</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl shadow-lg">
                <ArrowLeftRight className="text-white" size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">维护中</p>
                <p className="text-3xl font-bold text-yellow-600 mt-1">{stats.maintenance}</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-xl shadow-lg">
                <Wrench className="text-white" size={24} />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">已报废</p>
                <p className="text-3xl font-bold text-gray-500 mt-1">{stats.scrapped}</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-gray-400 to-gray-500 rounded-xl shadow-lg">
                <AlertTriangle className="text-white" size={24} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 搜索和筛选 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              placeholder="搜索设备名称、编码、型号..."
              className="w-full pl-12 pr-4 py-3 border-2 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
          </div>
          <select
            value={selectedStatus}
            onChange={(e) => { setSelectedStatus(e.target.value); setCurrentPage(1); }}
            className="px-4 py-3 border-2 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">全部状态</option>
            {Object.entries(statusConfig).map(([key, val]) => (
              <option key={key} value={key}>{val.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 设备列表 */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-500 border-t-transparent"></div>
        </div>
      ) : equipments.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {equipments.map(eq => {
            const status = statusConfig[eq.status] || statusConfig.normal;
            const eqImages = eq.images ? eq.images.split(',').filter(Boolean) : [];
            return (
              <div
                key={eq.id}
                className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-xl transition-all duration-300 group"
              >
                {/* 设备图片 */}
                <div className="relative h-44 bg-gradient-to-br from-indigo-50 to-purple-50 overflow-hidden">
                  {eqImages.length > 0 ? (
                    <img
                      src={eqImages[0]}
                      alt={eq.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="text-center">
                        <Camera size={40} className="text-indigo-200 mx-auto mb-2" />
                        <span className="text-xs text-indigo-300">暂无图片</span>
                      </div>
                    </div>
                  )}
                  {/* 状态标签 */}
                  <div className="absolute top-3 left-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm backdrop-blur-sm ${status.color}`}>
                      <span className={`inline-block w-1.5 h-1.5 rounded-full ${status.dot} mr-1.5`}></span>
                      {status.label}
                    </span>
                  </div>
                  {/* 二维码按钮 */}
                  <button
                    onClick={() => generateQRCode(eq)}
                    className="absolute top-3 right-3 p-2 bg-white/90 backdrop-blur-sm rounded-lg shadow-sm hover:bg-white hover:shadow-md transition-all"
                    title="生成二维码"
                  >
                    <QrCode size={16} className="text-indigo-600" />
                  </button>
                  {/* 多图指示 */}
                  {eqImages.length > 1 && (
                    <div className="absolute bottom-3 right-3 px-2 py-1 bg-black/50 backdrop-blur-sm rounded-full text-xs text-white">
                      +{eqImages.length - 1}
                    </div>
                  )}
                </div>

                <div className="p-4">
                  {/* 编码和名称 */}
                  <div className="mb-3">
                    <span className="text-xs text-gray-400 font-mono">{eq.code}</span>
                    <h3 className="font-bold text-gray-900 truncate group-hover:text-indigo-600 transition-colors mt-0.5">
                      {eq.name}
                    </h3>
                    <p className="text-sm text-gray-500 truncate">{eq.model || '未填写型号'}</p>
                  </div>

                  {/* 快捷信息 */}
                  <div className="flex flex-wrap gap-2 text-xs">
                    {eq.category_name && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-600 rounded-md">
                        <Tag size={12} />
                        {eq.category_name}
                      </span>
                    )}
                    {eq.location && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-600 rounded-md">
                        <MapPin size={12} />
                        {eq.location}
                      </span>
                    )}
                    {eq.custodian_name && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-50 text-purple-600 rounded-md">
                        <User size={12} />
                        {eq.custodian_name}
                      </span>
                    )}
                  </div>
                </div>

                {/* 操作栏 */}
                <div className="px-4 py-3 bg-gray-50/80 border-t flex justify-between items-center">
                  <button
                    onClick={() => handleView(eq)}
                    className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-indigo-600 transition-colors font-medium"
                  >
                    <Eye size={16} />
                    详情
                  </button>
                  {hasPermission('equipment:access') && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleEdit(eq)}
                        className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                        title="编辑"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(eq)}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                        title="删除"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center">
          <div className="w-20 h-20 bg-indigo-100 rounded-full mx-auto flex items-center justify-center mb-4">
            <Box size={40} className="text-indigo-400" />
          </div>
          <p className="text-gray-500">暂无设备数据</p>
          {hasPermission('equipment:access') && (
            <button
              onClick={handleAdd}
              className="mt-4 px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              添加第一个设备
            </button>
          )}
        </div>
      )}

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="px-4 py-2 rounded-lg border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            上一页
          </button>
          <span className="px-4 py-2 text-gray-600">
            {currentPage} / {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="px-4 py-2 rounded-lg border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            下一页
          </button>
        </div>
      )}

      {/* 添加/编辑设备模态框 */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                {editingEquipment ? '编辑设备' : '添加设备'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-white/80 hover:text-white">
                <X size={24} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">设备名称 *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    placeholder="输入设备名称"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">设备编码 *</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    placeholder="输入唯一编码"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">设备分类</label>
                  <select
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">选择分类</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">型号</label>
                  <input
                    type="text"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    placeholder="设备型号"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">品牌</label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    placeholder="设备品牌"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">供应商</label>
                  <input
                    type="text"
                    value={form.supplier}
                    onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    placeholder="供应商名称"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">购置日期</label>
                  <input
                    type="date"
                    value={form.purchase_date}
                    onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">购置价格</label>
                  <input
                    type="number"
                    value={form.purchase_price}
                    onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">质保日期</label>
                  <input
                    type="date"
                    value={form.warranty_date}
                    onChange={(e) => setForm({ ...form, warranty_date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">存放位置</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    placeholder="设备存放位置"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">保管人</label>
                  <select
                    value={form.custodian_id}
                    onChange={(e) => setForm({ ...form, custodian_id: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">选择保管人</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.real_name || emp.username}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">规格参数</label>
                  <textarea
                    value={form.specifications}
                    onChange={(e) => setForm({ ...form, specifications: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    rows={2}
                    placeholder="设备规格参数"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">备注说明</label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                    rows={2}
                    placeholder="其他说明"
                  />
                </div>
                {/* 设备图片上传 */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">设备图片</label>
                  <div className="flex flex-wrap gap-3">
                    {imageList.map((img, idx) => (
                      <div key={idx} className="relative group">
                        <img
                          src={img}
                          alt=""
                          className="w-20 h-20 object-cover rounded-lg border"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    {imageList.length < 5 && (
                      <label className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500 hover:bg-indigo-50 transition-colors">
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageUpload}
                          className="hidden"
                          disabled={uploading}
                        />
                        {uploading ? (
                          <div className="animate-spin rounded-full h-5 w-5 border-2 border-indigo-500 border-t-transparent"></div>
                        ) : (
                          <>
                            <ImagePlus size={20} className="text-gray-400" />
                            <span className="text-xs text-gray-400 mt-1">上传</span>
                          </>
                        )}
                      </label>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-2">最多上传5张图片，支持 JPG、PNG 格式</p>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:shadow-lg transition-all"
              >
                {editingEquipment ? '保存' : '添加'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 设备详情模态框 - 简化版，完整版在后续任务中实现 */}
      {showDetailModal && selectedEquipment && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">{selectedEquipment.name}</h2>
              <button onClick={() => setShowDetailModal(false)} className="text-white/80 hover:text-white">
                <X size={24} />
              </button>
            </div>

            {/* Tab 导航 */}
            <div className="flex border-b">
              {[
                { key: 'info', label: '基本信息', icon: Box },
                { key: 'maintenance', label: '维护记录', icon: Wrench },
                { key: 'borrow', label: '借用记录', icon: ArrowLeftRight },
                { key: 'scrap', label: '报废记录', icon: AlertTriangle }
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${activeTab === tab.key
                    ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  <tab.icon size={16} />
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
              {activeTab === 'info' && (
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div><span className="text-gray-500">设备编码:</span> <span className="font-medium">{selectedEquipment.code}</span></div>
                    <div><span className="text-gray-500">设备分类:</span> <span className="font-medium">{selectedEquipment.category_name || '-'}</span></div>
                    <div><span className="text-gray-500">型号:</span> <span className="font-medium">{selectedEquipment.model || '-'}</span></div>
                    <div><span className="text-gray-500">品牌:</span> <span className="font-medium">{selectedEquipment.brand || '-'}</span></div>
                    <div><span className="text-gray-500">供应商:</span> <span className="font-medium">{selectedEquipment.supplier || '-'}</span></div>
                  </div>
                  <div className="space-y-3">
                    <div><span className="text-gray-500">购置日期:</span> <span className="font-medium">{selectedEquipment.purchase_date?.split('T')[0] || '-'}</span></div>
                    <div><span className="text-gray-500">购置价格:</span> <span className="font-medium">{selectedEquipment.purchase_price ? `¥${selectedEquipment.purchase_price}` : '-'}</span></div>
                    <div><span className="text-gray-500">质保日期:</span> <span className="font-medium">{selectedEquipment.warranty_date?.split('T')[0] || '-'}</span></div>
                    <div><span className="text-gray-500">存放位置:</span> <span className="font-medium">{selectedEquipment.location || '-'}</span></div>
                    <div><span className="text-gray-500">保管人:</span> <span className="font-medium">{selectedEquipment.custodian_name || '-'}</span></div>
                  </div>
                  {selectedEquipment.specifications && (
                    <div className="md:col-span-2">
                      <span className="text-gray-500">规格参数:</span>
                      <p className="mt-1 text-gray-700">{selectedEquipment.specifications}</p>
                    </div>
                  )}
                  {selectedEquipment.description && (
                    <div className="md:col-span-2">
                      <span className="text-gray-500">备注说明:</span>
                      <p className="mt-1 text-gray-700">{selectedEquipment.description}</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'maintenance' && (
                <div className="space-y-4">
                  {/* 添加维护记录按钮 */}
                  {(user?.role === 'admin' || user?.role === 'superadmin') && selectedEquipment?.status !== 'scrapped' && (
                    <button
                      onClick={() => {
                        setMaintenanceForm({ type: '', description: '', cost: '' });
                        setShowMaintenanceModal(true);
                      }}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-xl hover:shadow-lg transition-all"
                    >
                      <Plus size={18} />
                      添加维护记录
                    </button>
                  )}
                  {maintenanceRecords.length > 0 ? (
                    maintenanceRecords.map(record => (
                      <div key={record.id} className="p-4 bg-gray-50 rounded-xl">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="font-medium">{record.type}</span>
                            <p className="text-sm text-gray-500 mt-1">{record.description || '无描述'}</p>
                          </div>
                          <span className={`px-2 py-1 text-xs rounded ${record.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                            {record.status === 'completed' ? '已完成' : '进行中'}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500 py-8">暂无维护记录</p>
                  )}
                </div>
              )}

              {activeTab === 'borrow' && (
                <div className="space-y-4">
                  {/* 借用设备按钮 */}
                  {selectedEquipment?.status === 'normal' && (
                    <button
                      onClick={() => {
                        setBorrowForm({ expected_return_date: '', purpose: '' });
                        setShowBorrowModal(true);
                      }}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-xl hover:shadow-lg transition-all"
                    >
                      <ArrowLeftRight size={18} />
                      借用设备
                    </button>
                  )}
                  {borrowRecords.length > 0 ? (
                    borrowRecords.map(record => (
                      <div key={record.id} className="p-4 bg-gray-50 rounded-xl">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="font-medium">借用人: {record.borrower_name}</span>
                            <p className="text-sm text-gray-500 mt-1">{record.purpose || '未说明用途'}</p>
                            <p className="text-xs text-gray-400 mt-1">借用时间: {record.borrow_date?.split('T')[0] || '-'}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-1 text-xs rounded ${record.status === 'returned' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                              {record.status === 'returned' ? '已归还' : '借用中'}
                            </span>
                            {record.status === 'borrowed' && record.borrower_id === user?.id && (
                              <button
                                onClick={() => handleReturn(record.id)}
                                className="px-3 py-1 text-xs bg-green-500 text-white rounded-lg hover:bg-green-600"
                              >
                                <RotateCcw size={12} className="inline mr-1" />归还
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500 py-8">暂无借用记录</p>
                  )}
                </div>
              )}

              {activeTab === 'scrap' && (
                <div className="space-y-4">
                  {/* 申请报废按钮 */}
                  {(user?.role === 'admin' || user?.role === 'superadmin') && selectedEquipment?.status === 'normal' && (
                    <button
                      onClick={() => {
                        setScrapForm({ reason: '', residual_value: '', disposal_method: '' });
                        setShowScrapModal(true);
                      }}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-red-500 to-orange-500 text-white rounded-xl hover:shadow-lg transition-all"
                    >
                      <AlertTriangle size={18} />
                      申请报废
                    </button>
                  )}
                  {scrapRecords.length > 0 ? (
                    scrapRecords.map(record => (
                      <div key={record.id} className="p-4 bg-gray-50 rounded-xl">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="font-medium">报废原因: {record.reason}</span>
                            <p className="text-sm text-gray-500 mt-1">处置方式: {record.disposal_method || '未指定'}</p>
                            {record.residual_value > 0 && (
                              <p className="text-sm text-gray-500">残值: ￥{record.residual_value}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-1 text-xs rounded ${record.status === 'approved' ? 'bg-green-100 text-green-700' :
                              record.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                              }`}>
                              {record.status === 'approved' ? '已批准' : record.status === 'rejected' ? '已拒绝' : '待审批'}
                            </span>
                            {(user?.role === 'admin' || user?.role === 'superadmin') && record.status === 'pending' && (
                              <div className="flex gap-1">
                                <button
                                  onClick={() => handleApproveScrap(record.id, true)}
                                  className="px-2 py-1 text-xs bg-green-500 text-white rounded hover:bg-green-600"
                                >批准</button>
                                <button
                                  onClick={() => handleApproveScrap(record.id, false)}
                                  className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                                >拒绝</button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500 py-8">暂无报废记录</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 添加维护记录模态框 */}
      {showMaintenanceModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="bg-gradient-to-r from-yellow-500 to-orange-500 px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-lg font-bold text-white">添加维护记录</h3>
              <button onClick={() => setShowMaintenanceModal(false)} className="text-white/80 hover:text-white">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">维护类型 *</label>
                <select
                  value={maintenanceForm.type}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, type: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-yellow-500"
                >
                  <option value="">选择类型</option>
                  <option value="日常保养">日常保养</option>
                  <option value="定期维护">定期维护</option>
                  <option value="故障维修">故障维修</option>
                  <option value="校准检验">校准检验</option>
                  <option value="升级改造">升级改造</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">维护说明</label>
                <textarea
                  value={maintenanceForm.description}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-yellow-500"
                  rows={3}
                  placeholder="请描述维护内容..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">维护费用</label>
                <input
                  type="number"
                  value={maintenanceForm.cost}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, cost: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-yellow-500"
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-3 rounded-b-2xl">
              <button onClick={() => setShowMaintenanceModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleAddMaintenance} className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg hover:shadow-lg">添加</button>
            </div>
          </div>
        </div>
      )}

      {/* 借用设备模态框 */}
      {showBorrowModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="bg-gradient-to-r from-blue-500 to-cyan-500 px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-lg font-bold text-white">借用设备</h3>
              <button onClick={() => setShowBorrowModal(false)} className="text-white/80 hover:text-white">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">预计归还日期</label>
                <input
                  type="date"
                  value={borrowForm.expected_return_date}
                  onChange={(e) => setBorrowForm({ ...borrowForm, expected_return_date: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">借用用途</label>
                <textarea
                  value={borrowForm.purpose}
                  onChange={(e) => setBorrowForm({ ...borrowForm, purpose: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="请说明借用用途..."
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-3 rounded-b-2xl">
              <button onClick={() => setShowBorrowModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleBorrow} className="px-4 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-lg hover:shadow-lg">确认借用</button>
            </div>
          </div>
        </div>
      )}

      {/* 申请报废模态框 */}
      {showScrapModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="bg-gradient-to-r from-red-500 to-orange-500 px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-lg font-bold text-white">申请报废</h3>
              <button onClick={() => setShowScrapModal(false)} className="text-white/80 hover:text-white">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">报废原因 *</label>
                <textarea
                  value={scrapForm.reason}
                  onChange={(e) => setScrapForm({ ...scrapForm, reason: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                  rows={3}
                  placeholder="请说明报废原因..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">残余价值</label>
                <input
                  type="number"
                  value={scrapForm.residual_value}
                  onChange={(e) => setScrapForm({ ...scrapForm, residual_value: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">处置方式</label>
                <select
                  value={scrapForm.disposal_method}
                  onChange={(e) => setScrapForm({ ...scrapForm, disposal_method: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                >
                  <option value="">选择处置方式</option>
                  <option value="报废处理">报废处理</option>
                  <option value="二手转让">二手转让</option>
                  <option value="拆解回收">拆解回收</option>
                  <option value="捐赠">捐赠</option>
                </select>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-3 rounded-b-2xl">
              <button onClick={() => setShowScrapModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={handleScrap} className="px-4 py-2 bg-gradient-to-r from-red-500 to-orange-500 text-white rounded-lg hover:shadow-lg">提交申请</button>
            </div>
          </div>
        </div>
      )}

      {/* 配置管理模态框 */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">设备配置管理</h2>
              <button onClick={() => setShowConfigModal(false)} className="text-white/80 hover:text-white">
                <X size={24} />
              </button>
            </div>

            {/* Tab 导航 */}
            <div className="flex border-b">
              {[
                { key: 'category', label: '设备分类' },
                { key: 'status', label: '设备状态' }
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setConfigTab(tab.key)}
                  className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${configTab === tab.key
                    ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50'
                    : 'text-gray-500 hover:text-gray-700'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto max-h-[60vh]">
              {configTab === 'category' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-semibold text-gray-900">设备分类列表</h3>
                    <button
                      onClick={async () => {
                        const name = prompt('请输入分类名称:');
                        if (!name) return;
                        const icon = prompt('请输入分类图标(emoji):', '📦');
                        try {
                          await equipmentAPI.createCategory({ name, icon: icon || '📦', description: '' });
                          toast.success('分类添加成功');
                          loadData();
                        } catch (error) {
                          toast.error(error.response?.data?.error || '添加失败');
                        }
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700"
                    >
                      <Plus size={16} /> 添加分类
                    </button>
                  </div>
                  <div className="space-y-2">
                    {categories.map(cat => (
                      <div key={cat.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{cat.icon}</span>
                          <div>
                            <p className="font-medium text-gray-900">{cat.name}</p>
                            <p className="text-xs text-gray-500">{cat.description || '无描述'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={async () => {
                              const name = prompt('修改分类名称:', cat.name);
                              if (!name) return;
                              try {
                                await equipmentAPI.updateCategory(cat.id, { name });
                                toast.success('分类已更新');
                                loadData();
                              } catch (error) {
                                toast.error('更新失败');
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm(`确定要删除分类「${cat.name}」吗？`)) return;
                              try {
                                await equipmentAPI.deleteCategory(cat.id);
                                toast.success('分类已删除');
                                loadData();
                              } catch (error) {
                                toast.error(error.response?.data?.error || '删除失败');
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {configTab === 'status' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-semibold text-gray-900">设备状态列表</h3>
                    <button
                      onClick={async () => {
                        const key = prompt('请输入状态标识(英文):');
                        if (!key) return;
                        const label = prompt('请输入状态名称:');
                        if (!label) return;
                        try {
                          await equipmentAPI.createStatus({
                            key,
                            label,
                            bg_color: 'bg-gray-100',
                            text_color: 'text-gray-700',
                            dot_color: 'bg-gray-500'
                          });
                          toast.success('状态添加成功');
                          loadData();
                        } catch (error) {
                          toast.error(error.response?.data?.error || '添加失败');
                        }
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700"
                    >
                      <Plus size={16} /> 添加状态
                    </button>
                  </div>
                  <div className="space-y-2">
                    {statusList.map(s => (
                      <div key={s.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <span className={`w-3 h-3 rounded-full ${s.dot_color}`}></span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-xs ${s.bg_color} ${s.text_color}`}>{s.label}</span>
                              <span className="text-xs text-gray-400">({s.key})</span>
                              {s.is_system === 1 && (
                                <span className="text-xs text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded">系统</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={async () => {
                              const label = prompt('修改状态名称:', s.label);
                              if (!label) return;
                              try {
                                await equipmentAPI.updateStatus(s.id, { label });
                                toast.success('状态已更新');
                                loadData();
                              } catch (error) {
                                toast.error('更新失败');
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded"
                          >
                            <Edit size={16} />
                          </button>
                          {s.is_system !== 1 && (
                            <button
                              onClick={async () => {
                                if (!confirm(`确定要删除状态「${s.label}」吗？`)) return;
                                try {
                                  await equipmentAPI.deleteStatus(s.id);
                                  toast.success('状态已删除');
                                  loadData();
                                } catch (error) {
                                  toast.error(error.response?.data?.error || '删除失败');
                                }
                              }}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-gray-400 mt-4">
                    注意: 系统预设状态（正常、借用中、维护中、待报废、已报废）不可删除，但可以修改名称。
                  </p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t flex justify-end">
              <button
                onClick={() => setShowConfigModal(false)}
                className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
