import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { documentsAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import DocumentCard from '../components/DocumentCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { FileText, PlusCircle, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function MyDocuments() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteModal, setDeleteModal] = useState({ show: false, doc: null });
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) {
      toast.error('请先登录');
      navigate('/login');
      return;
    }
    loadDocuments();
  }, [user, currentPage]);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const response = await documentsAPI.getMyDocs({ page: currentPage, limit: 10 });
      setDocuments(response.data.documents);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error('Load documents error:', error);
      toast.error('加载失败');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (docId) => {
    const doc = documents.find(d => d.id === docId);
    if (!doc) return;
    setDeleteModal({ show: true, doc });
  };

  const confirmDelete = async () => {
    if (!deleteModal.doc) return;
    try {
      setDeleting(true);
      await documentsAPI.delete(deleteModal.doc.id);
      toast.success('文档已删除');
      setDeleteModal({ show: false, doc: null });
      loadDocuments();
    } catch (error) {
      toast.error(error.response?.data?.error || '删除失败');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">我的文档</h1>
        <button
          onClick={() => navigate('/create')}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          <PlusCircle className="w-4 h-4" />
          新建文档
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : documents.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border">
          <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 mb-4">您还没有创建任何文档</p>
          <button
            onClick={() => navigate('/create')}
            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            创建第一篇文档
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {documents.map(doc => (
              <div key={doc.id} className="relative">
                <DocumentCard document={doc} />
                {!doc.is_published && (
                  <span className="absolute top-3 right-3 px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded-full">
                    草稿
                  </span>
                )}
              </div>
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

      {/* 删除确认弹窗 */}
      {deleteModal.show && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div 
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full mx-auto flex items-center justify-center mb-4">
                <AlertTriangle size={32} className="text-red-500" />
              </div>
              
              <h3 className="text-xl font-bold text-gray-900 mb-2">删除文档</h3>
              
              <p className="text-gray-600 mb-4">
                确定要删除「{deleteModal.doc?.title}」吗？
              </p>
              
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
                <div className="flex items-center justify-center gap-2 text-red-600">
                  <AlertTriangle size={18} />
                  <span className="font-medium">此操作将删除 1 篇文档</span>
                </div>
                <p className="text-red-500 text-sm mt-2">删除后不可恢复，请谨慎操作！</p>
              </div>
            </div>
            
            <div className="flex border-t border-gray-100">
              <button
                onClick={() => setDeleteModal({ show: false, doc: null })}
                disabled={deleting}
                className="flex-1 px-6 py-4 text-gray-600 font-medium hover:bg-gray-50 transition-colors rounded-bl-2xl disabled:opacity-50"
              >
                取消
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="flex-1 px-6 py-4 bg-red-500 text-white font-medium hover:bg-red-600 transition-colors rounded-br-2xl disabled:opacity-50"
              >
                {deleting ? '删除中...' : '确认删除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
