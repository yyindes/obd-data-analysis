import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { documentsAPI, categoriesAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import DocumentCard from '../components/DocumentCard';
import CategoryCard from '../components/CategoryCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { FileText, Users, Eye, FolderOpen, ChevronLeft, ChevronRight, Search, BookOpen } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const currentCategory = searchParams.get('category') || '';
  const searchQuery = searchParams.get('search') || '';
  const currentPage = parseInt(searchParams.get('page') || '1');

  useEffect(() => {
    loadData();
  }, [currentCategory, searchQuery, currentPage]);

  const loadData = async () => {
    try {
      setLoading(true);

      // 并行加载数据
      const [docsRes, catsRes, statsRes] = await Promise.all([
        documentsAPI.getAll({
          category: currentCategory,
          search: searchQuery,
          page: currentPage,
          limit: 10
        }),
        categoriesAPI.getAll(),
        documentsAPI.getStats()
      ]);

      setDocuments(docsRes.data.documents);
      setPagination(docsRes.data.pagination);
      setCategories(catsRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Load data error:', error);
      toast.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  const handleFavorite = async (docId) => {
    if (!user) {
      toast.error('请先登录');
      return;
    }

    try {
      const response = await documentsAPI.toggleFavorite(docId);
      setDocuments(docs =>
        docs.map(doc =>
          doc.id === docId ? { ...doc, is_favorited: response.data.is_favorited } : doc
        )
      );
      toast.success(response.data.message);
    } catch (error) {
      toast.error('操作失败');
    }
  };

  const handlePageChange = (newPage) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', newPage.toString());
    setSearchParams(params);
  };

  const clearFilters = () => {
    setSearchParams({});
  };

  const selectedCategory = categories.find(c => c.id === currentCategory);

  return (
    <div className="min-h-screen">
      {/* Hero Banner */}
      {!currentCategory && !searchQuery && (
        <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-green-600 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="flex flex-col md:flex-row items-center gap-8">
              {/* Logo 区域 */}
              <div className="flex-shrink-0">
                <img 
                  src="/logo.png" 
                  alt="Logo" 
                  className="w-32 h-32 md:w-40 md:h-40 rounded-2xl shadow-2xl bg-white p-2"
                />
              </div>
              
              {/* 公司信息 */}
              <div className="text-center md:text-left flex-1">
                <h1 className="text-2xl md:text-3xl font-bold mb-2">
                  企业知识库管理系统
                </h1>
                <p className="text-blue-100 text-sm md:text-base tracking-wider mb-4">
                  Enterprise Knowledge Base Management System
                </p>
                <div className="flex items-center justify-center md:justify-start gap-2 mb-6">
                  <BookOpen className="w-5 h-5 text-blue-200" />
                  <span className="text-lg text-blue-100">企业知识库管理系统</span>
                </div>
                
                {/* 搜索框 */}
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    const search = e.target.search.value;
                    if (search) setSearchParams({ search });
                  }}
                  className="max-w-xl"
                >
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                    <input
                      type="text"
                      name="search"
                      placeholder="搜索技术文档、最佳实践、项目案例..."
                      className="w-full pl-12 pr-4 py-3 rounded-xl text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-300 shadow-lg"
                    />
                  </div>
                </form>
              </div>
              
              {/* 统计数据 */}
              {stats && (
                <div className="hidden lg:grid grid-cols-2 gap-4">
                  <div className="bg-white/10 backdrop-blur rounded-xl p-4 text-center">
                    <p className="text-3xl font-bold">{stats.documents}</p>
                    <p className="text-sm text-blue-100">知识文档</p>
                  </div>
                  <div className="bg-white/10 backdrop-blur rounded-xl p-4 text-center">
                    <p className="text-3xl font-bold">{stats.categories}</p>
                    <p className="text-sm text-blue-100">知识分类</p>
                  </div>
                  <div className="bg-white/10 backdrop-blur rounded-xl p-4 text-center">
                    <p className="text-3xl font-bold">{stats.users}</p>
                    <p className="text-sm text-blue-100">团队成员</p>
                  </div>
                  <div className="bg-white/10 backdrop-blur rounded-xl p-4 text-center">
                    <p className="text-3xl font-bold">{stats.views}</p>
                    <p className="text-sm text-blue-100">总浏览量</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* 移动端统计卡片 */}
      {!currentCategory && !searchQuery && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 lg:hidden">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-5 text-white">
            <FileText className="w-8 h-8 mb-2 opacity-80" />
            <p className="text-2xl font-bold">{stats.documents}</p>
            <p className="text-sm opacity-80">知识文档</p>
          </div>
          <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-5 text-white">
            <FolderOpen className="w-8 h-8 mb-2 opacity-80" />
            <p className="text-2xl font-bold">{stats.categories}</p>
            <p className="text-sm opacity-80">知识分类</p>
          </div>
          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-5 text-white">
            <Users className="w-8 h-8 mb-2 opacity-80" />
            <p className="text-2xl font-bold">{stats.users}</p>
            <p className="text-sm opacity-80">团队成员</p>
          </div>
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-5 text-white">
            <Eye className="w-8 h-8 mb-2 opacity-80" />
            <p className="text-2xl font-bold">{stats.views}</p>
            <p className="text-sm opacity-80">总浏览量</p>
          </div>
        </div>
      )}

      {/* 分类展示 */}
      {!currentCategory && !searchQuery && (
        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">知识分类</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map(category => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        </div>
      )}

      {/* 当前筛选条件 */}
      {(currentCategory || searchQuery) && (
        <div className="flex items-center gap-2 mb-6">
          <button
            onClick={clearFilters}
            className="flex items-center text-gray-600 hover:text-primary-600"
          >
            <ChevronLeft className="w-4 h-4" />
            返回全部
          </button>
          <span className="text-gray-400">|</span>
          {selectedCategory && (
            <span className="flex items-center gap-1">
              <span>{selectedCategory.icon}</span>
              <span className="font-medium">{selectedCategory.name}</span>
            </span>
          )}
          {searchQuery && (
            <span className="text-gray-600">
              搜索: "<span className="font-medium text-primary-600">{searchQuery}</span>"
            </span>
          )}
          <span className="text-gray-400">({pagination.total} 篇文档)</span>
        </div>
      )}

      {/* 文档列表 */}
      <div className="mb-8">
        {!currentCategory && !searchQuery && (
          <h2 className="text-xl font-bold text-gray-900 mb-4">最新文档</h2>
        )}

        {loading ? (
          <LoadingSpinner />
        ) : documents.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border">
            <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">暂无文档</p>
          </div>
        ) : (
          <div className="space-y-4">
            {documents.map(doc => (
              <DocumentCard
                key={doc.id}
                document={doc}
                onFavorite={user ? handleFavorite : null}
              />
            ))}
          </div>
        )}
      </div>

      {/* 分页 */}
      {pagination.totalPages > 1 && (
        <div className="flex justify-center items-center gap-2">
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="flex items-center px-4 py-2 border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            上一页
          </button>
          <span className="px-4 py-2 text-gray-600">
            第 {currentPage} / {pagination.totalPages} 页
          </span>
          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage >= pagination.totalPages}
            className="flex items-center px-4 py-2 border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            下一页
            <ChevronRight className="w-4 h-4 ml-1" />
          </button>
        </div>
      )}
      </div>
    </div>
  );
}
