import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { documentsAPI, categoriesAPI, aiAPI, uploadAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { FileText, Plus, Search, Filter, Eye, Star, Calendar, Tag, ChevronLeft, ChevronRight, BookOpen, ArrowRight, RefreshCw, Database, Settings, X, Edit2, Trash2, Upload, CheckCircle, XCircle, ArrowUpDown, CheckSquare, Square, AlertTriangle, File, FileSpreadsheet, FileImage, FileCode, Type, MoreVertical, ChevronDown, Sparkles, Bot } from 'lucide-react';
import toast from 'react-hot-toast';
import { ConfirmModal, BatchUploadModal, CategoryModal, AISearchInput } from '../components/documents';


// 分类图标选择器
const CATEGORY_ICONS = [
  '📁', '📄', '📖', '📚', '📈', '📋', '📅', '🔧',
  '💡', '🎯', '🚀', '🔒', '🌐', '🛠️', '📝', '📦'
];

// 分类颜色选择器
const CATEGORY_COLORS = [
  '#3B82F6', '#10B981', '#8B5CF6', '#F59E0B', '#EF4444', '#EC4899',
  '#06B6D4', '#6366F1', '#84CC16', '#F97316', '#14B8A6', '#A855F7'
];

export default function DocumentList() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [documents, setDocuments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [indexing, setIndexing] = useState(false);
  const [indexStatus, setIndexStatus] = useState(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: '' });
  const [savingCategory, setSavingCategory] = useState(false);
  const [categoryTab, setCategoryTab] = useState('list'); // 'list' 或 'form'
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchFiles, setBatchFiles] = useState([]);
  const [batchUploading, setBatchUploading] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchCurrentFile, setBatchCurrentFile] = useState(''); // 当前处理的文件名
  const [batchStage, setBatchStage] = useState('upload'); // 'upload' | 'parse'
  const [batchCategory, setBatchCategory] = useState('');
  const [batchResults, setBatchResults] = useState(null);
  const batchInputRef = useRef(null);
  // 批量管理状态
  const [batchMode, setBatchMode] = useState(false);
  const [selectedDocs, setSelectedDocs] = useState([]);
  const [deleting, setDeleting] = useState(false);
  // 确认弹窗状态
  const [confirmModal, setConfirmModal] = useState({ show: false, title: '', message: '', onConfirm: null });
  // 视图模式：list(列表) 或 grid(网格)
  const [viewMode, setViewMode] = useState('list');
  // 刷新标题状态
  const [refreshingTitles, setRefreshingTitles] = useState(false);
  // 管理菜单状态
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  // AI搜索结果状态
  const [aiSearchResults, setAiSearchResults] = useState(null);
  const [isAISearch, setIsAISearch] = useState(false);

  const currentCategory = searchParams.get('category') || '';
  const searchQuery = searchParams.get('search') || '';
  const currentPage = parseInt(searchParams.get('page') || '1');
  const currentSort = searchParams.get('sort') || 'created_at';
  const currentOrder = searchParams.get('order') || 'desc';

  // 权限检查辅助函数
  const hasPermission = (permKey) => {
    if (user?.role === 'admin' || user?.role === 'superadmin') return true;
    return (user?.permissions || '').split(',').includes(permKey);
  };

  useEffect(() => {
    loadData();
    if (user?.role === 'admin' || user?.role === 'superadmin') {
      loadIndexStatus();
    }
  }, [currentCategory, searchQuery, currentPage, currentSort, currentOrder]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [docsRes, catsRes] = await Promise.all([
        documentsAPI.getAll({
          page: currentPage,
          limit: 12,
          category: currentCategory,
          search: searchQuery,
          sort: currentSort,
          order: currentOrder,
        }),
        categoriesAPI.getAll()
      ]);

      setDocuments(docsRes.data.documents || []);
      setPagination(docsRes.data.pagination || { page: 1, totalPages: 1, total: 0 });
      // 支持新的响应格式 {list, tree} 或旧的数组格式
      const catData = catsRes.data;
      if (catData && catData.list) {
        setCategories(catData.list);
      } else if (Array.isArray(catData)) {
        setCategories(catData);
      } else {
        setCategories([]);
      }
    } catch (error) {
      console.error('Load documents error:', error);
      toast.error('加载文档失败');
    } finally {
      setLoading(false);
    }
  };

  const loadIndexStatus = async () => {
    try {
      console.log('[DEBUG] Calling ragStatus...');
      const res = await aiAPI.ragStatus();
      console.log('[DEBUG] ragStatus success');
      setIndexStatus(res.data?.data);
    } catch (e) {
      console.log('Index status not available', e);
    }
  };

  const handleRebuildIndex = async () => {
    setConfirmModal({
      show: true,
      type: 'info',
      title: '重建知识库索引',
      message: '这将重新构建AI语义索引，以便AI能更准确地理解和搜索您的文档。根据文档数量，这可能需要几分钟时间。',
      confirmText: '开始索引',
      onConfirm: async () => {
        // 显示索引进度弹窗
        setConfirmModal({
          show: true,
          type: 'progress',
          title: '正在构建AI索引',
          message: '正在分析文档内容并构建语义索引，请稍候...',
          showProgress: true
        });

        try {
          setIndexing(true);
          const res = await aiAPI.ragIndex();
          setConfirmModal({ show: false });
          toast.success(res.data?.message || '索引重建成功');
          loadIndexStatus();
        } catch (error) {
          setConfirmModal({ show: false });
          toast.error(error.response?.data?.error || '索引重建失败');
        } finally {
          setIndexing(false);
        }
      }
    });
  };

  // 分类管理
  const openCategoryModal = (cat = null, parentId = '') => {
    if (cat) {
      setEditingCategory(cat);
      setCategoryForm({ name: cat.name, icon: cat.icon, color: cat.color, description: cat.description || '', parent_id: cat.parent_id || '' });
      setCategoryTab('form'); // 编辑时直接进入表单
    } else if (parentId) {
      setEditingCategory(null);
      setCategoryForm({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: parentId });
      setCategoryTab('form'); // 添加子分类时进入表单
    } else {
      setEditingCategory(null);
      setCategoryForm({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: '' });
      setCategoryTab('list'); // 默认显示列表
    }
    setShowCategoryModal(true);
  };

  // 获取分类层级前缀
  const getCategoryPrefix = (cat) => {
    if (!cat.parent_id) return '';
    let level = 0;
    let parentId = cat.parent_id;
    while (parentId) {
      level++;
      const parent = categories.find(c => c.id === parentId);
      if (!parent) break;
      parentId = parent.parent_id;
    }
    return '  '.repeat(level) + '└─ ';
  };

  // 获取父分类名称
  const getParentCategoryName = (parentId) => {
    const parent = categories.find(c => c.id === parentId);
    return parent ? parent.name : '';
  };

  // 按层级排序分类列表
  const getSortedCategories = () => {
    const result = [];
    const addWithChildren = (parentId, level = 0) => {
      const children = categories.filter(c => (c.parent_id || null) === parentId);
      children.forEach(cat => {
        result.push({ ...cat, level });
        addWithChildren(cat.id, level + 1);
      });
    };
    addWithChildren(null);
    return result;
  };

  const handleSaveCategory = async () => {
    if (!categoryForm.name.trim()) {
      toast.error('请输入分类名称');
      return;
    }
    try {
      setSavingCategory(true);
      if (editingCategory) {
        await categoriesAPI.update(editingCategory.id, categoryForm);
        toast.success('分类更新成功');
      } else {
        await categoriesAPI.create(categoryForm);
        toast.success('分类创建成功');
      }
      setShowCategoryModal(false);
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.error || '保存失败');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (catId) => {
    const cat = categories.find(c => c.id === catId);
    if (cat?.document_count > 0) {
      toast.error('该分类下有文档，无法删除');
      return;
    }
    setConfirmModal({
      show: true,
      title: '删除分类',
      message: `确定要删除分类「${cat?.name}」吗？`,
      confirmText: '确认删除',
      onConfirm: async () => {
        setConfirmModal({ show: false });
        try {
          await categoriesAPI.delete(catId);
          toast.success('分类已删除');
          loadData();
        } catch (error) {
          toast.error(error.response?.data?.error || '删除失败');
        }
      }
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const query = formData.get('search');
    setSearchParams(prev => {
      if (query) {
        prev.set('search', query);
      } else {
        prev.delete('search');
      }
      prev.set('page', '1');
      return prev;
    });
    // 清除AI搜索结果
    setAiSearchResults(null);
    setIsAISearch(false);
  };

  // AI智能搜索处理
  const handleAISearch = (query, isAI, aiResults) => {
    if (isAI && aiResults) {
      // AI语义搜索模式
      setAiSearchResults(aiResults);
      setIsAISearch(true);
    } else {
      // 普通搜索
      setAiSearchResults(null);
      setIsAISearch(false);
      setSearchParams(prev => {
        if (query) {
          prev.set('search', query);
        } else {
          prev.delete('search');
        }
        prev.set('page', '1');
        return prev;
      });
    }
  };

  const handleCategoryFilter = (categoryId) => {
    setSearchParams(prev => {
      if (categoryId) {
        prev.set('category', categoryId);
      } else {
        prev.delete('category');
      }
      prev.set('page', '1');
      return prev;
    });
  };

  const handlePageChange = (page) => {
    setSearchParams(prev => {
      prev.set('page', page.toString());
      return prev;
    });
  };

  const handleSortChange = (sort) => {
    setSearchParams(prev => {
      if (prev.get('sort') === sort) {
        prev.set('order', prev.get('order') === 'desc' ? 'asc' : 'desc');
      } else {
        prev.set('sort', sort);
        // 标题排序默认升序（从第1期开始），其他默认降序
        prev.set('order', sort === 'title' ? 'asc' : 'desc');
      }
      prev.set('page', '1');
      return prev;
    });
  };

  // 生成摘要（从内容截取）
  const getDocSummary = (doc) => {
    if (doc.summary) return doc.summary;
    if (doc.content) {
      const text = doc.content.replace(/[#*`>\-\n]/g, ' ').trim();
      return text.length > 80 ? text.substring(0, 80) + '...' : text;
    }
    return '';
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const handleToggleFavorite = async (docId, e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await documentsAPI.toggleFavorite(docId);
      setDocuments(docs => docs.map(doc =>
        doc.id === docId ? { ...doc, is_favorited: doc.is_favorited ? 0 : 1 } : doc
      ));
      toast.success('操作成功');
    } catch (error) {
      toast.error('操作失败');
    }
  };

  // 批量选择功能
  const handleToggleSelect = (docId, e) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedDocs(prev =>
      prev.includes(docId)
        ? prev.filter(id => id !== docId)
        : [...prev, docId]
    );
  };

  const handleSelectAll = () => {
    if (selectedDocs.length === documents.length) {
      setSelectedDocs([]);
    } else {
      setSelectedDocs(documents.map(doc => doc.id));
    }
  };

  const handleBatchDelete = async () => {
    if (selectedDocs.length === 0) {
      toast.error('请先选择要删除的文档');
      return;
    }

    setConfirmModal({
      show: true,
      title: '批量删除文档',
      message: `确定要删除选中的 ${selectedDocs.length} 篇文档吗？`,
      count: selectedDocs.length,
      onConfirm: async () => {
        try {
          setDeleting(true);
          setConfirmModal({ show: false });
          const res = await documentsAPI.batchDelete(selectedDocs);
          toast.success(res.data.message || '删除成功');
          setSelectedDocs([]);
          setBatchMode(false);
          loadData();
        } catch (error) {
          toast.error(error.response?.data?.error || '批量删除失败');
        } finally {
          setDeleting(false);
        }
      }
    });
  };

  const exitBatchMode = () => {
    setBatchMode(false);
    setSelectedDocs([]);
  };

  // 清空分类下所有文档
  const handleClearCategory = async () => {
    if (!currentCategory) return;
    const cat = categories.find(c => c.id === currentCategory);

    setConfirmModal({
      show: true,
      title: '清空分类文档',
      message: `确定要清空「${cat?.name || '该分类'}」下的所有文档吗？`,
      count: pagination.total,
      categoryName: cat?.name,
      onConfirm: async () => {
        try {
          setDeleting(true);
          setConfirmModal({ show: false });
          const res = await documentsAPI.clearCategory(currentCategory);
          toast.success(res.data.message || '清空成功');
          loadData();
        } catch (error) {
          toast.error(error.response?.data?.error || '清空分类失败');
        } finally {
          setDeleting(false);
        }
      }
    });
  };

  // 刷新所有文档标题（从解析内容智能提取）
  const handleRefreshTitles = async () => {
    setConfirmModal({
      show: true,
      type: 'info',
      title: '刷新文档标题',
      message: '确定要从解析内容中重新提取所有文档的标题吗？\n这将替换使用文件名作为标题的文档。',
      confirmText: '确认刷新',
      onConfirm: async () => {
        try {
          setRefreshingTitles(true);
          setConfirmModal({ show: false });
          const res = await documentsAPI.refreshTitles();
          if (res.data.updatedCount > 0) {
            toast.success(`已更新 ${res.data.updatedCount} 篇文档标题`);
            loadData();
          } else {
            toast.success('所有文档标题已是最优');
          }
        } catch (error) {
          toast.error(error.response?.data?.error || '刷新标题失败');
        } finally {
          setRefreshingTitles(false);
        }
      }
    });
  };

  // 重新解析单个文档
  const [reparsingId, setReparsingId] = useState(null);
  const handleReparse = async (docId, docTitle, e) => {
    e.preventDefault();
    e.stopPropagation();

    if (reparsingId) return; // 防止重复点击

    setReparsingId(docId);
    try {
      const res = await documentsAPI.reparse(docId);
      toast.success(`重新解析完成，内容从 ${res.data.oldContentLength} -> ${res.data.newContentLength} 字符`);
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.error || '重新解析失败');
    } finally {
      setReparsingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题和操作 */}
      <div className="relative bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 rounded-2xl p-6 text-white">
        <div className="absolute inset-0 bg-grid-white/10" />
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />

        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
              <BookOpen size={32} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">知识库</h1>
              <div className="flex items-center gap-3 text-white/80 mt-1 text-sm">
                <span className="flex items-center gap-1">
                  <FileText size={14} />
                  {pagination.total} 篇文档
                </span>
                {(user?.role === 'admin' || user?.role === 'superadmin') && indexStatus?.totalChunks > 0 && (
                  <>
                    <span className="text-white/40">|</span>
                    <span className="flex items-center gap-1">
                      <Database size={14} />
                      {indexStatus.indexedDocuments}/{indexStatus.documentsWithContent} 文档已索引
                    </span>
                    <span className="text-white/40">|</span>
                    <span className="flex items-center gap-1">
                      {indexStatus.totalChunks} 分块
                    </span>
                    <span className="text-white/40">|</span>
                    {indexStatus.notIndexedDocuments > 0 ? (
                      <span className="flex items-center gap-1 text-yellow-300">
                        <AlertTriangle size={14} />
                        {indexStatus.notIndexedDocuments} 篇待索引
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-green-300">
                        <CheckCircle size={14} />
                        全部已索引 ({indexStatus.indexCoverage}%)
                      </span>
                    )}
                  </>
                )}
                {(user?.role === 'admin' || user?.role === 'superadmin') && (!indexStatus?.totalChunks || indexStatus.totalChunks === 0) && (
                  <>
                    <span className="text-white/40">|</span>
                    <span className="flex items-center gap-1 text-yellow-300">
                      <AlertTriangle size={14} />
                      未索引
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* 主要操作按钮 */}
            {hasPermission('knowledge:upload') && (
              <>
                <Link
                  to="/documents/new"
                  className="inline-flex items-center px-4 sm:px-5 py-2.5 bg-white text-blue-600 rounded-xl hover:bg-blue-50 transition-all shadow-lg hover:shadow-xl font-medium"
                >
                  <Plus size={20} className="sm:mr-2" />
                  <span className="hidden sm:inline">新建文档</span>
                </Link>
                <button
                  onClick={() => setShowBatchModal(true)}
                  className="inline-flex items-center px-4 sm:px-5 py-2.5 bg-white/20 backdrop-blur text-white rounded-xl hover:bg-white/30 transition-all font-medium"
                >
                  <Upload size={20} className="sm:mr-2" />
                  <span className="hidden sm:inline">批量上传</span>
                </button>
              </>
            )}

            {/* 管理员操作下拉菜单 */}
            {(user?.role === 'admin' || user?.role === 'superadmin') && (
              <div className="relative z-50">
                <button
                  onClick={() => setShowAdminMenu(!showAdminMenu)}
                  className="inline-flex items-center px-4 py-2.5 bg-white/20 backdrop-blur text-white rounded-xl hover:bg-white/30 transition-all font-medium"
                >
                  <Settings size={20} className="sm:mr-2" />
                  <span className="hidden sm:inline">管理</span>
                  <ChevronDown size={16} className="ml-1" />
                </button>

                {showAdminMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowAdminMenu(false)} />
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border border-gray-100 py-2 z-[100]">
                      <button
                        onClick={() => { handleRebuildIndex(); setShowAdminMenu(false); }}
                        disabled={indexing}
                        className="w-full px-4 py-2.5 text-left text-gray-700 hover:bg-gray-50 flex items-center gap-3 disabled:opacity-50"
                      >
                        {indexing ? <RefreshCw size={18} className="animate-spin text-blue-500" /> : <Database size={18} className="text-blue-500" />}
                        <div className="flex-1">
                          <span>{indexing ? 'AI索引中...' : 'AI索引'}</span>
                          {indexStatus?.totalChunks > 0 && (
                            <span className="text-xs text-gray-400 block">
                              {indexStatus.indexedDocuments} 文档 / {indexStatus.totalChunks} 分块 ({indexStatus.indexCoverage}%)
                            </span>
                          )}
                        </div>
                      </button>
                      {documents.length > 0 && (
                        <button
                          onClick={() => { handleRefreshTitles(); setShowAdminMenu(false); }}
                          disabled={refreshingTitles}
                          className="w-full px-4 py-2.5 text-left text-gray-700 hover:bg-gray-50 flex items-center gap-3 disabled:opacity-50"
                        >
                          {refreshingTitles ? <RefreshCw size={18} className="animate-spin text-purple-500" /> : <Type size={18} className="text-purple-500" />}
                          <span>{refreshingTitles ? '刷新中...' : '刷新标题'}</span>
                        </button>
                      )}
                      <div className="border-t border-gray-100 my-1" />
                      {documents.length > 0 && (
                        <button
                          onClick={() => { setBatchMode(!batchMode); setShowAdminMenu(false); }}
                          className={`w-full px-4 py-2.5 text-left flex items-center gap-3 ${batchMode ? 'text-red-600 bg-red-50' : 'text-gray-700 hover:bg-gray-50'}`}
                        >
                          <CheckSquare size={18} className={batchMode ? 'text-red-500' : 'text-green-500'} />
                          <span>{batchMode ? '退出批量管理' : '批量管理'}</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 搜索和筛选 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* AI智能搜索框 */}
          <AISearchInput
            onSearch={handleAISearch}
            placeholder="搜索文档或用自然语言描述..."
            className="flex-1"
            defaultValue={searchQuery}
          />

          {/* 排序按钮 */}
          <div className="flex items-center gap-2">
            <ArrowUpDown size={16} className="text-gray-400" />
            <button
              onClick={() => handleSortChange('created_at')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${currentSort === 'created_at'
                ? 'bg-blue-100 text-blue-600'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
            >
              最新 {currentSort === 'created_at' && (currentOrder === 'desc' ? '↓' : '↑')}
            </button>
            <button
              onClick={() => handleSortChange('title')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${currentSort === 'title'
                ? 'bg-blue-100 text-blue-600'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
            >
              标题 {currentSort === 'title' && (currentOrder === 'desc' ? '↓' : '↑')}
            </button>
            <button
              onClick={() => handleSortChange('view_count')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${currentSort === 'view_count'
                ? 'bg-blue-100 text-blue-600'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
            >
              热门 {currentSort === 'view_count' && (currentOrder === 'desc' ? '↓' : '↑')}
            </button>
          </div>
        </div>

        {/* 分类筛选 */}
        <div className="flex items-center gap-2 flex-wrap mt-4 pt-4 border-t">
          <Filter size={16} className="text-gray-400 flex-shrink-0" />
          <div className="flex items-center gap-2 flex-wrap flex-1">
            <button
              onClick={() => handleCategoryFilter('')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${!currentCategory
                ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-200'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
            >
              全部
            </button>
            {/* 只显示顶级分类，子分类通过下拉展示 */}
            {categories.filter(c => !c.parent_id).map(parentCat => {
              const children = categories.filter(c => c.parent_id === parentCat.id);
              const isParentActive = currentCategory === parentCat.id;
              const isChildActive = children.some(c => c.id === currentCategory);
              const isActive = isParentActive || isChildActive;

              if (children.length === 0) {
                // 无子分类，直接显示按钮
                return (
                  <button
                    key={parentCat.id}
                    onClick={() => handleCategoryFilter(parentCat.id)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${isActive
                      ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-200'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                  >
                    {parentCat.icon} {parentCat.name}
                  </button>
                );
              }

              // 有子分类，显示下拉菜单
              return (
                <div key={parentCat.id} className="relative group">
                  <button
                    onClick={() => handleCategoryFilter(parentCat.id)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1 ${isActive
                      ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-200'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                  >
                    {parentCat.icon} {parentCat.name}
                    <ChevronDown size={14} className={`transition-transform group-hover:rotate-180 ${isActive ? 'text-white/70' : 'text-gray-400'}`} />
                  </button>
                  {/* 子分类下拉菜单 */}
                  <div className="absolute left-0 top-full mt-2 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-gray-100/50 py-2 min-w-[220px] whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 overflow-hidden">
                    {/* 父分类标题 */}
                    <div className="px-4 py-2 border-b border-gray-100">
                      <span className="text-xs font-medium text-gray-400 uppercase tracking-wide">子分类</span>
                    </div>
                    {children.map(child => (
                      <button
                        key={child.id}
                        onClick={(e) => { e.stopPropagation(); handleCategoryFilter(child.id); }}
                        className={`w-full text-left px-4 py-3 text-sm transition-all flex items-center gap-3 ${currentCategory === child.id
                          ? 'bg-gradient-to-r from-blue-50 to-cyan-50 text-blue-600 border-l-3 border-blue-500'
                          : 'text-gray-600 hover:bg-gray-50 hover:pl-5'
                          }`}
                      >
                        <span className="w-8 h-8 rounded-lg flex items-center justify-center text-base" style={{ backgroundColor: `${child.color}15`, color: child.color }}>
                          {child.icon}
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="block font-medium truncate">{child.name}</span>
                          {child.document_count > 0 && (
                            <span className="text-xs text-gray-400">{child.document_count} 篇文档</span>
                          )}
                        </div>
                        {currentCategory === child.id && (
                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {/* 分类管理按钮 - 右侧固定 */}
          {(hasPermission('knowledge:category')) && (
            <div className="flex items-center gap-2 ml-auto">
              <button
                onClick={() => openCategoryModal()}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-100 flex items-center gap-1"
                title="新建/编辑分类"
              >
                <Plus size={14} />
                分类
              </button>
              {currentCategory && documents.length > 0 && (
                <button
                  onClick={handleClearCategory}
                  disabled={deleting}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-red-500 hover:text-red-700 hover:bg-red-50 flex items-center gap-1 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  清空
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 批量操作工具栏 */}
      {batchMode && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={handleSelectAll}
              className="inline-flex items-center px-4 py-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all font-medium text-sm"
            >
              {selectedDocs.length === documents.length && documents.length > 0 ? (
                <><CheckSquare size={18} className="mr-2 text-blue-600" /> 取消全选</>
              ) : (
                <><Square size={18} className="mr-2" /> 全选当页</>
              )}
            </button>
            <span className="text-sm text-gray-600">
              已选择 <span className="font-bold text-blue-600">{selectedDocs.length}</span> 篇文档
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBatchDelete}
              disabled={selectedDocs.length === 0 || deleting}
              className="inline-flex items-center px-4 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-all font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 size={18} className="mr-2" />
              {deleting ? '删除中...' : `删除选中 (${selectedDocs.length})`}
            </button>
            <button
              onClick={exitBatchMode}
              className="inline-flex items-center px-4 py-2 bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200 transition-all font-medium text-sm"
            >
              <X size={18} className="mr-2" />
              取消
            </button>
          </div>
        </div>
      )}

      {/* 文档列表 */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
        </div>
      ) : documents.length > 0 ? (
        viewMode === 'list' ? (
          /* 列表模式 */
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            {/* 视图切换按钮 - 放在表格内部右上角 */}
            <div className="flex justify-end px-4 py-2 border-b border-gray-50">
              <div className="inline-flex bg-gray-100 rounded-lg p-0.5">
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === 'list' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  ☰ 列表
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === 'grid' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  ▦ 网格
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px]">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100 border-b">
                  <tr>
                    {batchMode && <th className="w-10 px-3 py-3"></th>}
                    <th className="w-10 text-center px-2 py-3 text-xs font-semibold text-gray-500">序号</th>
                    <th className="text-left pl-12 pr-3 py-3 text-xs font-semibold text-gray-500 min-w-[200px]">文档标题</th>
                    {!currentCategory && <th className="w-28 text-center px-3 py-3 text-xs font-semibold text-gray-500">分类</th>}
                    <th className="w-28 text-center px-3 py-3 text-xs font-semibold text-gray-500">上传人</th>
                    <th className="w-28 text-center px-3 py-3 text-xs font-semibold text-gray-500 hidden sm:table-cell">上传时间</th>
                    <th className="w-20 text-center px-3 py-3 text-xs font-semibold text-gray-500 hidden xl:table-cell">大小</th>
                    <th className="w-24 text-center px-3 py-3 text-xs font-semibold text-gray-500 hidden lg:table-cell whitespace-nowrap">AI解析</th>
                    <th className="w-16 text-center px-3 py-3 text-xs font-semibold text-gray-500 hidden md:table-cell">浏览</th>
                    {!batchMode && <th className="w-12 text-center px-3 py-3 text-xs font-semibold text-gray-500">收藏</th>}
                    {!batchMode && (user?.role === 'admin' || user?.role === 'superadmin') && <th className="w-12 text-center px-3 py-3 text-xs font-semibold text-gray-500">操作</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {documents.map((doc, index) => {
                    // 根据文件类型返回图标和颜色
                    const getFileIcon = () => {
                      const type = doc.file_type?.toLowerCase();
                      if (type === '.pdf') return { icon: FileText, color: 'text-red-500', bg: 'bg-red-50' };
                      if (['.doc', '.docx'].includes(type)) return { icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50' };
                      if (['.xls', '.xlsx', '.csv'].includes(type)) return { icon: FileSpreadsheet, color: 'text-green-500', bg: 'bg-green-50' };
                      if (['.png', '.jpg', '.jpeg', '.gif'].includes(type)) return { icon: FileImage, color: 'text-purple-500', bg: 'bg-purple-50' };
                      if (['.md', '.txt'].includes(type)) return { icon: FileCode, color: 'text-gray-500', bg: 'bg-gray-50' };
                      return { icon: File, color: 'text-gray-400', bg: 'bg-gray-50' };
                    };
                    const fileStyle = getFileIcon();
                    const FileIcon = fileStyle.icon;

                    return (
                      <tr
                        key={doc.id}
                        onClick={(e) => {
                          if (batchMode) {
                            handleToggleSelect(doc.id, e);
                          }
                        }}
                        className={`hover:bg-blue-50/50 transition-all duration-200 ${batchMode
                          ? (selectedDocs.includes(doc.id) ? 'bg-blue-50' : 'cursor-pointer')
                          : ''
                          }`}
                      >
                        {batchMode && (
                          <td className="px-3 py-3">
                            <button
                              onClick={(e) => handleToggleSelect(doc.id, e)}
                              className={`w-5 h-5 rounded flex items-center justify-center transition-all ${selectedDocs.includes(doc.id)
                                ? 'bg-blue-500 text-white'
                                : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                                }`}
                            >
                              {selectedDocs.includes(doc.id) ? <CheckSquare size={14} /> : <Square size={14} />}
                            </button>
                          </td>
                        )}
                        {/* 序号列 */}
                        <td className="px-2 py-3 text-center">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-gradient-to-br from-blue-50 to-cyan-50 text-xs font-semibold text-blue-600">
                            {(currentPage - 1) * 12 + index + 1}
                          </span>
                        </td>
                        {/* 文档标题 */}
                        <td className="px-3 py-3">
                          <Link
                            to={batchMode ? '#' : `/documents/${doc.id}`}
                            onClick={(e) => batchMode && e.preventDefault()}
                            className={`flex items-center gap-2 group/link ${batchMode ? 'pointer-events-none' : ''}`}
                          >
                            <div className={`flex-shrink-0 w-8 h-8 rounded-lg ${fileStyle.bg} flex items-center justify-center`}>
                              <FileIcon size={16} className={fileStyle.color} />
                            </div>
                            <span className="font-medium text-gray-900 group-hover/link:text-blue-600 transition-colors line-clamp-1">
                              {doc.title}
                            </span>
                          </Link>
                        </td>
                        {/* 分类 */}
                        {!currentCategory && (
                          <td className="px-3 py-3 text-center">
                            {doc.category_name && (
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap"
                                style={{ backgroundColor: `${doc.category_color}20`, color: doc.category_color }}
                              >
                                {doc.category_icon} {doc.category_name}
                              </span>
                            )}
                          </td>
                        )}
                        {/* 上传人 */}
                        <td className="px-3 py-3 text-center">
                          <div className="text-sm">
                            <div className="font-medium text-gray-900 whitespace-nowrap">{doc.author_name}</div>
                            {doc.department_name && (
                              <div className="text-xs text-gray-500 whitespace-nowrap">{doc.department_name}</div>
                            )}
                          </div>
                        </td>
                        {/* 上传时间 */}
                        <td className="px-3 py-3 text-sm text-gray-500 whitespace-nowrap text-center hidden sm:table-cell">
                          {formatDate(doc.created_at)}
                        </td>
                        {/* 文件大小 */}
                        <td className="px-3 py-3 text-center hidden xl:table-cell">
                          <span className="text-xs text-gray-500 whitespace-nowrap">
                            {doc.file_size ? (
                              doc.file_size > 1024 * 1024
                                ? (doc.file_size / 1024 / 1024).toFixed(1) + 'MB'
                                : doc.file_size > 1024
                                  ? Math.round(doc.file_size / 1024) + 'KB'
                                  : doc.file_size + 'B'
                            ) : '-'}
                          </span>
                        </td>
                        {/* AI解析完整度 */}
                        <td className="px-3 py-3 text-center hidden lg:table-cell">
                          {(() => {
                            const contentLen = doc.content_length || 0;
                            const fileSize = doc.file_size || 0;
                            const ratio = fileSize > 0 ? contentLen / fileSize : 0;

                            // 评估状态 - 优先使用后端评分
                            let status = 'complete';
                            let label = '完整';
                            let bgColor = 'bg-green-100';
                            let textColor = 'text-green-700';
                            let tooltip = '';

                            const qualityScore = doc.parse_quality || 0;

                            if (contentLen === 0) {
                              status = 'none'; label = '未解析';
                              bgColor = 'bg-gray-100'; textColor = 'text-gray-500';
                            } else if (qualityScore > 0) {
                              // 使用后端评分逻辑
                              if (qualityScore >= 90) {
                                status = 'complete'; label = '极优';
                                bgColor = 'bg-emerald-100'; textColor = 'text-emerald-700';
                              } else if (qualityScore >= 70) {
                                status = 'complete'; label = '优秀';
                                bgColor = 'bg-green-100'; textColor = 'text-green-700';
                              } else if (qualityScore >= 50) {
                                status = 'good'; label = '良好';
                                bgColor = 'bg-blue-100'; textColor = 'text-blue-700';
                              } else if (qualityScore >= 30) {
                                status = 'medium'; label = '一般';
                                bgColor = 'bg-amber-100'; textColor = 'text-amber-700';
                              } else {
                                status = 'low'; label = '分片较少';
                                bgColor = 'bg-red-100'; textColor = 'text-red-700';
                              }
                            } else {
                              // 兜底逻辑：按字数评估 (不再仅依赖不可靠的 Ratio)
                              if (contentLen < 500) {
                                status = 'low'; label = '极少';
                                bgColor = 'bg-red-100'; textColor = 'text-red-700';
                              } else if (contentLen < 2000) {
                                status = 'medium'; label = '一般';
                                bgColor = 'bg-blue-100'; textColor = 'text-blue-700';
                              } else {
                                status = 'complete'; label = '良好';
                                bgColor = 'bg-green-100'; textColor = 'text-green-700';
                              }
                            }

                            const showReparse = (user?.role === 'admin' || user?.role === 'superadmin') && status !== 'complete' && !batchMode;

                            return (
                              <div className="flex items-center justify-center gap-1">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${bgColor} ${textColor}`}
                                  title={tooltip}
                                >
                                  {label}
                                </span>
                                {showReparse && (
                                  <button
                                    onClick={(e) => handleReparse(doc.id, doc.title, e)}
                                    disabled={reparsingId === doc.id}
                                    className="p-0.5 rounded hover:bg-gray-200 transition-all"
                                    title="重新解析"
                                  >
                                    <RefreshCw
                                      size={12}
                                      className={reparsingId === doc.id ? 'animate-spin text-blue-500' : 'text-gray-400 hover:text-blue-500'}
                                    />
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        {/* 浏览量 */}
                        <td className="px-3 py-3 text-center hidden md:table-cell">
                          <span className="inline-flex items-center text-sm text-gray-500">
                            <Eye size={14} className="mr-1" />{doc.view_count}
                          </span>
                        </td>
                        {/* 收藏 */}
                        {!batchMode && (
                          <td className="px-3 py-3 text-center">
                            <button
                              onClick={(e) => handleToggleFavorite(doc.id, e)}
                              className={`p-1 rounded-lg transition-all ${doc.is_favorited
                                ? 'text-yellow-500 bg-yellow-50'
                                : 'text-gray-300 hover:text-yellow-500 hover:bg-yellow-50'
                                }`}
                            >
                              <Star size={14} fill={doc.is_favorited ? 'currentColor' : 'none'} />
                            </button>
                          </td>
                        )}
                        {/* 管理员删除按钮 */}
                        {!batchMode && (user?.role === 'admin' || user?.role === 'superadmin') && (
                          <td className="px-3 py-3 text-center">
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setConfirmModal({
                                  show: true,
                                  title: '删除文档',
                                  message: `确定要删除「${doc.title}」吗？`,
                                  count: 1,
                                  onConfirm: async () => {
                                    try {
                                      setDeleting(true);
                                      setConfirmModal({ show: false });
                                      await documentsAPI.delete(doc.id);
                                      toast.success('文档已删除');
                                      loadData();
                                    } catch (error) {
                                      toast.error(error.response?.data?.error || '删除失败');
                                    } finally {
                                      setDeleting(false);
                                    }
                                  }
                                });
                              }}
                              className="p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all"
                              title="删除文档"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* 网格模式 */
          <>
            {/* 视图切换按钮 */}
            <div className="flex justify-end mb-3">
              <div className="inline-flex bg-gray-100 rounded-lg p-0.5">
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === 'list' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  ☰ 列表
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === 'grid' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  ▦ 网格
                </button>
              </div>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {documents.map(doc => (
                <div
                  key={doc.id}
                  onClick={(e) => {
                    if (batchMode) {
                      handleToggleSelect(doc.id, e);
                    }
                  }}
                  className={`bg-white rounded-2xl shadow-sm border p-5 transition-all group relative ${batchMode
                    ? (selectedDocs.includes(doc.id)
                      ? 'border-blue-500 ring-2 ring-blue-200 cursor-pointer'
                      : 'border-gray-100 hover:border-blue-300 cursor-pointer')
                    : 'border-gray-100 hover:shadow-lg'
                    }`}
                >
                  {/* 批量模式复选框 */}
                  {batchMode && (
                    <div className="absolute top-3 left-3 z-10">
                      <button
                        onClick={(e) => handleToggleSelect(doc.id, e)}
                        className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${selectedDocs.includes(doc.id)
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                          }`}
                      >
                        {selectedDocs.includes(doc.id) ? (
                          <CheckSquare size={16} />
                        ) : (
                          <Square size={16} />
                        )}
                      </button>
                    </div>
                  )}

                  {/* 内容区域 - 非批量模式下可点击跳转 */}
                  <Link
                    to={batchMode ? '#' : `/documents/${doc.id}`}
                    onClick={(e) => batchMode && e.preventDefault()}
                    className={batchMode ? 'pointer-events-none' : ''}
                  >
                    <div className={`flex items-start justify-between mb-3 ${batchMode ? 'pl-8' : ''}`}>
                      {/* 只在未选择分类时显示分类标签 */}
                      {!currentCategory && doc.category_name && (
                        <span
                          className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-medium"
                          style={{ backgroundColor: `${doc.category_color}20`, color: doc.category_color }}
                        >
                          {doc.category_icon} {doc.category_name}
                        </span>
                      )}
                      {currentCategory && <div />}
                      {!batchMode && (
                        <button
                          onClick={(e) => handleToggleFavorite(doc.id, e)}
                          className={`p-2 rounded-lg transition-all ${doc.is_favorited
                            ? 'text-yellow-500 bg-yellow-50'
                            : 'text-gray-300 hover:text-yellow-500 hover:bg-yellow-50'
                            }`}
                        >
                          <Star size={18} fill={doc.is_favorited ? 'currentColor' : 'none'} />
                        </button>
                      )}
                    </div>

                    <h3 className={`font-semibold text-gray-900 transition-colors line-clamp-2 mb-2 ${!batchMode ? 'group-hover:text-blue-600' : ''
                      }`}>
                      {doc.title}
                    </h3>

                    {/* 显示摘要 */}
                    {getDocSummary(doc) && (
                      <p className="text-gray-500 text-sm line-clamp-2 mb-3">
                        {getDocSummary(doc)}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs text-gray-400">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center px-2 py-1 bg-gray-50 rounded-lg">
                          <Eye size={14} className="mr-1" />
                          {doc.view_count}
                        </span>
                        <span className="flex items-center px-2 py-1 bg-gray-50 rounded-lg">
                          <Calendar size={14} className="mr-1" />
                          {formatDate(doc.created_at)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-medium text-gray-700">{doc.author_name}</span>
                        {doc.department_name && (
                          <div className="text-xs text-gray-400">{doc.department_name}</div>
                        )}
                      </div>
                    </div>

                    {doc.tags && Array.isArray(doc.tags) && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {doc.tags.slice(0, 3).map((tag, idx) => (
                          <span key={idx} className="px-2 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs font-medium">
                            {typeof tag === 'string' ? tag.trim() : tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {!batchMode && (
                      <div className="mt-4 pt-3 border-t flex items-center justify-end">
                        <span className="text-blue-600 text-sm font-medium flex items-center group-hover:translate-x-1 transition-transform">
                          阅读文档 <ArrowRight size={14} className="ml-1" />
                        </span>
                      </div>
                    )}
                  </Link>
                </div>
              ))}
            </div>
          </>
        )
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center">
          <div className="w-20 h-20 bg-blue-100 rounded-full mx-auto flex items-center justify-center mb-4">
            <FileText size={40} className="text-blue-400" />
          </div>
          <h3 className="text-gray-500 mb-4">暂无文档</h3>
          <Link
            to="/documents/new"
            className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-xl hover:shadow-lg transition-all font-medium"
          >
            <Plus size={16} className="mr-2" />
            创建第一篇文档
          </Link>
        </div>
      )}

      {/* 分页 */}
      {pagination.totalPages > 1 && (
        <div className="flex justify-center items-center gap-2">
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-2.5 rounded-xl hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft size={20} />
          </button>

          {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
            let page;
            if (pagination.totalPages <= 5) {
              page = i + 1;
            } else if (currentPage <= 3) {
              page = i + 1;
            } else if (currentPage >= pagination.totalPages - 2) {
              page = pagination.totalPages - 4 + i;
            } else {
              page = currentPage - 2 + i;
            }
            return (
              <button
                key={page}
                onClick={() => handlePageChange(page)}
                className={`w-10 h-10 rounded-xl font-medium transition-all ${currentPage === page
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-200'
                  : 'hover:bg-gray-100 text-gray-700'
                  }`}
              >
                {page}
              </button>
            );
          })}

          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage >= pagination.totalPages}
            className="p-2.5 rounded-xl hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}

      {/* 分类管理弹窗 */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowCategoryModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
            {/* 头部 + Tab切换 */}
            <div className="border-b">
              <div className="flex items-center justify-between p-4 pb-0">
                <h2 className="text-lg font-bold text-gray-800">分类管理</h2>
                <button onClick={() => setShowCategoryModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                  <X size={20} />
                </button>
              </div>
              {/* Tab导航 */}
              <div className="flex mt-3">
                <button
                  onClick={() => { setCategoryTab('list'); setEditingCategory(null); }}
                  className={`flex-1 py-2.5 text-sm font-medium border-b-2 transition-all ${categoryTab === 'list'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                >
                  分类列表
                </button>
                <button
                  onClick={() => setCategoryTab('form')}
                  className={`flex-1 py-2.5 text-sm font-medium border-b-2 transition-all ${categoryTab === 'form'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                >
                  {editingCategory ? '编辑分类' : '新建分类'}
                </button>
              </div>
            </div>

            {/* 分类列表Tab */}
            {categoryTab === 'list' && (
              <div className="p-4 max-h-[60vh] overflow-y-auto">
                {categories.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <Tag size={40} className="mx-auto mb-2 opacity-50" />
                    <p>暂无分类，点击"新建分类"创建</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {getSortedCategories().map(cat => (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors"
                        style={{ marginLeft: `${cat.level * 20}px` }}
                      >
                        <div className="flex items-center gap-2">
                          {cat.level > 0 && <span className="text-gray-300">└─</span>}
                          <span
                            className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-medium"
                            style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                          >
                            {cat.icon} {cat.name}
                          </span>
                          <span className="text-xs text-gray-400">{cat.document_count} 篇文档</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openCategoryModal(null, cat.id)}
                            className="p-1.5 hover:bg-blue-100 rounded-lg text-blue-500"
                            title="添加子分类"
                          >
                            <Plus size={16} />
                          </button>
                          <button
                            onClick={() => openCategoryModal(cat)}
                            className="p-1.5 hover:bg-gray-200 rounded-lg"
                            title="编辑"
                          >
                            <Edit2 size={16} className="text-gray-500" />
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="p-1.5 hover:bg-red-100 rounded-lg"
                            title="删除"
                          >
                            <Trash2 size={16} className="text-red-500" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  onClick={() => { setCategoryTab('form'); setEditingCategory(null); setCategoryForm({ name: '', icon: '📁', color: '#3B82F6', description: '', parent_id: '' }); }}
                  className="w-full mt-4 py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-500 hover:border-blue-400 hover:text-blue-500 transition-colors flex items-center justify-center gap-2"
                >
                  <Plus size={18} /> 新建分类
                </button>
              </div>
            )}

            {/* 新建/编辑分类Tab */}
            {categoryTab === 'form' && (
              <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
                {/* 分类名称 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">分类名称 *</label>
                  <input
                    type="text"
                    value={categoryForm.name}
                    onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })}
                    placeholder="输入分类名称"
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                {/* 父分类选择 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">父分类</label>
                  <select
                    value={categoryForm.parent_id}
                    onChange={e => setCategoryForm({ ...categoryForm, parent_id: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">无（作为顶级分类）</option>
                    {getSortedCategories()
                      .filter(cat => !editingCategory || cat.id !== editingCategory.id) // 编辑时排除自己
                      .map(cat => (
                        <option key={cat.id} value={cat.id}>
                          {'  '.repeat(cat.level)}{cat.level > 0 ? '└─ ' : ''}{cat.icon} {cat.name}
                        </option>
                      ))
                    }
                  </select>
                  {categoryForm.parent_id && (
                    <p className="text-xs text-gray-500 mt-1">
                      将创建为「{getParentCategoryName(categoryForm.parent_id)}」的子分类
                    </p>
                  )}
                </div>

                {/* 图标选择 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">图标</label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_ICONS.map(icon => (
                      <button
                        key={icon}
                        type="button"
                        onClick={() => setCategoryForm({ ...categoryForm, icon })}
                        className={`w-10 h-10 rounded-lg text-xl flex items-center justify-center transition-all ${categoryForm.icon === icon ? 'bg-blue-100 ring-2 ring-blue-500' : 'bg-gray-100 hover:bg-gray-200'
                          }`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 颜色选择 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">颜色</label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_COLORS.map(color => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setCategoryForm({ ...categoryForm, color })}
                        className={`w-8 h-8 rounded-lg transition-all ${categoryForm.color === color ? 'ring-2 ring-offset-2 ring-gray-400' : ''
                          }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                {/* 描述 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
                  <textarea
                    value={categoryForm.description}
                    onChange={e => setCategoryForm({ ...categoryForm, description: e.target.value })}
                    placeholder="简要描述该分类（可选）"
                    rows={2}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                  />
                </div>

                {/* 预览 */}
                <div className="p-3 bg-gray-50 rounded-lg">
                  <div className="text-xs text-gray-500 mb-2">预览效果</div>
                  <span
                    className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-medium"
                    style={{ backgroundColor: `${categoryForm.color}20`, color: categoryForm.color }}
                  >
                    {categoryForm.icon} {categoryForm.name || '分类名称'}
                  </span>
                </div>

                {/* 操作按钮 */}
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => setCategoryTab('list')}
                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleSaveCategory}
                    disabled={savingCategory}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {savingCategory ? '保存中...' : (editingCategory ? '更新' : '创建')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 批量上传模态框 */}
      {showBatchModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl mx-4">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold">批量上传文档</h3>
              <button onClick={() => { setShowBatchModal(false); setBatchFiles([]); setBatchResults(null); }} className="p-2 hover:bg-gray-100 rounded-lg">
                <X size={20} />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* 分类选择 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">分类（可选）</label>
                <select
                  value={batchCategory}
                  onChange={e => setBatchCategory(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">未分类</option>
                  {getSortedCategories().map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {'  '.repeat(cat.level)}{cat.level > 0 ? '└─ ' : ''}{cat.icon} {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 文件选择区 */}
              {!batchResults && (
                <div
                  className="border-2 border-dashed rounded-xl p-6 text-center hover:border-blue-400 transition-colors cursor-pointer"
                  onClick={() => batchInputRef.current?.click()}
                >
                  <input
                    ref={batchInputRef}
                    type="file"
                    accept=".pdf,.docx,.doc,.xlsx,.xls,.txt,.md,.csv"
                    multiple
                    onChange={(e) => setBatchFiles(Array.from(e.target.files || []))}
                    className="hidden"
                  />
                  <Upload className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-600">点击选择文件，最多100个</p>
                  <p className="text-sm text-gray-400 mt-1">支持 PDF、Word、Excel、PPT、图片(OCR)</p>
                </div>
              )}

              {/* 已选文件列表 */}
              {batchFiles.length > 0 && !batchResults && !batchUploading && (
                <div className="max-h-48 overflow-y-auto space-y-2">
                  {batchFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <FileText size={16} className="text-blue-500" />
                        <span className="text-sm truncate max-w-xs">{file.name}</span>
                      </div>
                      <button
                        onClick={() => setBatchFiles(batchFiles.filter((_, i) => i !== idx))}
                        className="p-1 hover:bg-gray-200 rounded"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 上传进度条 - 增强版 */}
              {batchUploading && (
                <div className="space-y-4 p-4 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-xl border border-blue-100">
                  {/* 阶段指示器 */}
                  <div className="flex items-center justify-center gap-4">
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${batchStage === 'upload'
                      ? 'bg-blue-500 text-white shadow-lg shadow-blue-200'
                      : 'bg-green-100 text-green-600'
                      }`}>
                      {batchStage === 'upload' ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <CheckCircle size={14} />
                      )}
                      <span>1. 上传文件</span>
                    </div>
                    <div className="w-8 h-0.5 bg-gray-200" />
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${batchStage === 'parse'
                      ? 'bg-blue-500 text-white shadow-lg shadow-blue-200'
                      : 'bg-gray-100 text-gray-400'
                      }`}>
                      {batchStage === 'parse' && <RefreshCw size={14} className="animate-spin" />}
                      <span>2. 解析文档</span>
                    </div>
                  </div>

                  {/* 进度条 */}
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-600 font-medium">
                        {batchStage === 'upload' ? '上传进度' : '解析进度'}
                      </span>
                      <span className="text-blue-600 font-bold">{batchProgress}%</span>
                    </div>
                    <div className="w-full bg-white rounded-full h-3 shadow-inner overflow-hidden">
                      <div
                        className={`h-3 rounded-full transition-all duration-300 ${batchStage === 'upload'
                          ? 'bg-gradient-to-r from-blue-400 to-blue-600'
                          : 'bg-gradient-to-r from-cyan-400 to-blue-600'
                          }`}
                        style={{ width: `${batchProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* 状态信息 */}
                  <div className="text-center space-y-1">
                    <p className="text-gray-700 font-medium">
                      {batchStage === 'upload'
                        ? `正在上传 ${batchFiles.length} 个文件...`
                        : '正在解析文档内容...'}
                    </p>
                    {batchCurrentFile && (
                      <p className="text-sm text-gray-500 flex items-center justify-center gap-2">
                        <FileText size={14} className="text-blue-400" />
                        <span className="truncate max-w-xs">{batchCurrentFile}</span>
                      </p>
                    )}
                  </div>

                  {/* 文件数量统计 */}
                  <div className="flex justify-center gap-6 text-sm">
                    <span className="flex items-center gap-1.5 text-gray-500">
                      <File size={14} />
                      共 {batchFiles.length} 个文件
                    </span>
                    {batchProgress === 100 && batchStage === 'upload' && (
                      <span className="flex items-center gap-1.5 text-green-600">
                        <CheckCircle size={14} />
                        上传完成
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* 上传结果 */}
              {batchResults && (
                <div className="space-y-3">
                  <div className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2 text-green-600">
                      <CheckCircle size={20} />
                      <span>成功: {batchResults.successCount}</span>
                    </div>
                    <div className="flex items-center gap-2 text-red-600">
                      <XCircle size={20} />
                      <span>失败: {batchResults.failCount}</span>
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {batchResults.results.map((r, idx) => (
                      <div key={idx} className={`flex items-center gap-2 p-2 rounded-lg text-sm ${r.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                        }`}>
                        {r.success ? <CheckCircle size={14} /> : <XCircle size={14} />}
                        <span className="truncate">{r.filename}</span>
                        {r.error && <span className="text-xs">({r.error})</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 p-4 border-t">
              <button
                onClick={() => { setShowBatchModal(false); setBatchFiles([]); setBatchResults(null); setBatchStage('upload'); setBatchCurrentFile(''); }}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                {batchResults ? '关闭' : '取消'}
              </button>
              {!batchResults && (
                <button
                  onClick={async () => {
                    if (batchFiles.length === 0) {
                      toast.error('请选择文件');
                      return;
                    }
                    try {
                      setBatchUploading(true);
                      setBatchProgress(0);
                      setBatchStage('upload');
                      setBatchCurrentFile('');

                      // 显示正在上传的第一个文件
                      if (batchFiles.length > 0) {
                        setBatchCurrentFile(batchFiles[0].name);
                      }

                      const res = await uploadAPI.uploadDocumentsBatch(batchFiles, batchCategory, (percent) => {
                        setBatchProgress(percent);
                        // 根据进度模拟显示不同文件
                        if (batchFiles.length > 1) {
                          const fileIndex = Math.min(
                            Math.floor((percent / 100) * batchFiles.length),
                            batchFiles.length - 1
                          );
                          setBatchCurrentFile(batchFiles[fileIndex].name);
                        }
                        // 上传完成后切换到解析阶段
                        if (percent === 100) {
                          setBatchStage('parse');
                          setBatchProgress(0);
                          setBatchCurrentFile('处理中...');
                          // 模拟解析进度
                          let parseProgress = 0;
                          const parseInterval = setInterval(() => {
                            parseProgress += Math.random() * 15;
                            if (parseProgress >= 95) {
                              parseProgress = 95;
                              clearInterval(parseInterval);
                            }
                            setBatchProgress(Math.round(parseProgress));
                          }, 500);
                        }
                      });
                      setBatchProgress(100);
                      setBatchCurrentFile('');
                      setBatchResults(res.data);
                      toast.success(`✅ 成功上传 ${res.data.successCount} 个文档`, { duration: 4000 });
                      loadData();
                    } catch (error) {
                      toast.error(error.response?.data?.error || '上传失败');
                    } finally {
                      setBatchUploading(false);
                      setTimeout(() => setBatchProgress(0), 2000);
                    }
                  }}
                  disabled={batchUploading || batchFiles.length === 0}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                >
                  {batchUploading && <RefreshCw size={16} className="animate-spin" />}
                  {batchUploading ? '上传中...' : `上传 ${batchFiles.length} 个文件`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 自定义确认弹窗 */}
      {confirmModal.show && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl transform transition-all animate-in fade-in zoom-in duration-200"
            onClick={e => e.stopPropagation()}
          >
            {/* 弹窗头部 */}
            <div className="p-6 text-center">
              {/* 图标 - 根据类型显示不同颜色 */}
              <div className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center mb-4 ${confirmModal.type === 'progress' ? 'bg-blue-100' :
                confirmModal.type === 'info' ? 'bg-blue-100' : 'bg-red-100'
                }`}>
                {confirmModal.type === 'progress' ? (
                  <RefreshCw size={32} className="text-blue-500 animate-spin" />
                ) : confirmModal.type === 'info' ? (
                  <Type size={32} className="text-blue-500" />
                ) : (
                  <AlertTriangle size={32} className="text-red-500" />
                )}
              </div>

              {/* 标题 */}
              <h3 className="text-xl font-bold text-gray-900 mb-2">
                {confirmModal.title}
              </h3>

              {/* 描述 */}
              <p className="text-gray-600 mb-4 whitespace-pre-line">
                {confirmModal.message}
              </p>

              {/* 进度条 - 只在progress类型时显示 */}
              {confirmModal.type === 'progress' && (
                <div className="mb-4">
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div className="bg-blue-500 h-2 rounded-full animate-pulse" style={{ width: '100%' }}></div>
                  </div>
                  <p className="text-sm text-gray-500 mt-2">正在处理中，请勿关闭此页面...</p>
                </div>
              )}

              {/* 删除数量警告 - 只在删除操作时显示 */}
              {confirmModal.type !== 'info' && confirmModal.type !== 'progress' && confirmModal.count && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
                  <div className="flex items-center justify-center gap-2 text-red-600">
                    <AlertTriangle size={18} />
                    <span className="font-medium">
                      此操作将删除 <span className="text-red-700 font-bold text-lg">{confirmModal.count}</span> 篇文档
                    </span>
                  </div>
                  <p className="text-red-500 text-sm mt-2">删除后不可恢复，请谨慎操作！</p>
                </div>
              )}
            </div>

            {/* 按钮区域 - progress类型不显示按钮 */}
            {confirmModal.type !== 'progress' && (
              <div className="flex border-t border-gray-100">
                <button
                  onClick={() => setConfirmModal({ show: false })}
                  className="flex-1 px-6 py-4 text-gray-600 font-medium hover:bg-gray-50 transition-colors rounded-bl-2xl"
                >
                  取消
                </button>
                <button
                  onClick={confirmModal.onConfirm}
                  className={`flex-1 px-6 py-4 text-white font-medium transition-colors rounded-br-2xl ${confirmModal.type === 'info'
                    ? 'bg-blue-500 hover:bg-blue-600'
                    : 'bg-red-500 hover:bg-red-600'
                    }`}
                >
                  {confirmModal.confirmText || '确认删除'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
