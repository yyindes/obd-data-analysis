import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { documentsAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import DocumentCard from '../components/DocumentCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { Star, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Favorites() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (!user) {
      toast.error('请先登录');
      navigate('/login');
      return;
    }
    loadFavorites();
  }, [user, currentPage]);

  const loadFavorites = async () => {
    try {
      setLoading(true);
      const response = await documentsAPI.getFavorites({ page: currentPage, limit: 10 });
      setDocuments(response.data.documents);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error('Load favorites error:', error);
      toast.error('加载失败');
    } finally {
      setLoading(false);
    }
  };

  const handleFavorite = async (docId) => {
    try {
      const response = await documentsAPI.toggleFavorite(docId);
      if (!response.data.is_favorited) {
        // 取消收藏后从列表中移除
        setDocuments(docs => docs.filter(d => d.id !== docId));
        setPagination(prev => ({ ...prev, total: prev.total - 1 }));
      }
      toast.success(response.data.message);
    } catch (error) {
      toast.error('操作失败');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Star className="w-6 h-6 text-yellow-500" />
        <h1 className="text-2xl font-bold text-gray-900">我的收藏</h1>
        <span className="text-gray-500">({pagination.total} 篇)</span>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : documents.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border">
          <Star className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 mb-4">还没有收藏任何文档</p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            去探索文档
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {documents.map(doc => (
              <DocumentCard
                key={doc.id}
                document={doc}
                onFavorite={handleFavorite}
              />
            ))}
          </div>

          {/* 分页 */}
          {pagination.totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-8">
              <button
                onClick={() => setCurrentPage(p => p - 1)}
                disabled={currentPage <= 1}
                className="flex items-center px-4 py-2 border rounded-lg disabled:opacity-50 hover:bg-gray-50"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                上一页
              </button>
              <span className="px-4 py-2 text-gray-600">
                {currentPage} / {pagination.totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(p => p + 1)}
                disabled={currentPage >= pagination.totalPages}
                className="flex items-center px-4 py-2 border rounded-lg disabled:opacity-50 hover:bg-gray-50"
              >
                下一页
                <ChevronRight className="w-4 h-4 ml-1" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
