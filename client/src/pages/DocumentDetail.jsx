import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { documentsAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { Calendar, Eye, User, Tag, Star, Edit, Trash2, ArrowLeft, FileText, ChevronRight, Download, ExternalLink, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function DocumentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [relatedDocs, setRelatedDocs] = useState([]);

  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [viewMode, setViewMode] = useState('original'); // 'original' 或 'parsed'

  useEffect(() => {
    loadDocument();
    loadRelatedDocs();
  }, [id]);

  const loadDocument = async () => {
    try {
      setLoading(true);
      const response = await documentsAPI.getOne(id);
      setDocument(response.data);
    } catch (error) {
      console.error('Load document error:', error);
      toast.error('文档不存在或已被删除');
      navigate('/documents');
    } finally {
      setLoading(false);
    }
  };

  const loadRelatedDocs = async () => {
    try {
      const res = await documentsAPI.getRelated(id, 4);
      setRelatedDocs(res.data || []);
    } catch (e) {
      console.log('Load related docs failed');
    }
  };

  const handleFavorite = async () => {
    if (!user) {
      toast.error('请先登录');
      return;
    }

    try {
      const response = await documentsAPI.toggleFavorite(id);
      setDocument(prev => ({ ...prev, is_favorited: response.data.is_favorited }));
      toast.success(response.data.message);
    } catch (error) {
      toast.error('操作失败');
    }
  };

  const handleDelete = async () => {
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    try {
      setDeleting(true);
      await documentsAPI.delete(id);
      toast.success('文档已删除');
      navigate('/documents');
    } catch (error) {
      toast.error(error.response?.data?.error || '删除失败');
      setShowDeleteModal(false);
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleDownload = () => {
    if (document?.file_path) {
      window.open(`/api/documents/${id}/download`, '_blank');
    }
  };

  const handlePreview = () => {
    if (document?.file_type === '.pdf') {
      setShowPdfPreview(true);
    } else {
      window.open(`/api/documents/${id}/preview`, '_blank');
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!document) {
    return null;
  }

  const canEdit = user && (user.id === document.author_id || user.role === 'admin' || user.role === 'superadmin');

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* 返回按钮 */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center text-gray-600 hover:text-primary-600 mb-6"
      >
        <ArrowLeft className="w-4 h-4 mr-1" />
        返回
      </button>

      {/* 文档头部 */}
      <div className="bg-white rounded-2xl shadow-sm border p-6 md:p-8 mb-6">
        {/* 分类标签 */}
        {document.category_name && (
          <Link
            to={`/documents?category=${document.category_id}`}
            className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium mb-4"
            style={{ backgroundColor: `${document.category_color}20`, color: document.category_color }}
          >
            {document.category_icon} {document.category_name}
          </Link>
        )}

        {/* 标题 */}
        <h1 className="text-3xl font-bold text-gray-900 mb-4">{document.title}</h1>

        {/* 元信息 */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 mb-4">
          <span className="flex items-center">
            <User className="w-4 h-4 mr-1" />
            {document.author_name}
          </span>
          <span className="flex items-center">
            <Calendar className="w-4 h-4 mr-1" />
            {formatDate(document.created_at)}
          </span>
          <span className="flex items-center">
            <Eye className="w-4 h-4 mr-1" />
            {document.view_count} 次浏览
          </span>
        </div>

        {/* 标签 */}
        {document.tags && document.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {document.tags.map((tag, index) => (
              <Link
                key={index}
                to={`/documents?search=${encodeURIComponent(tag)}`}
                className="inline-flex items-center px-2.5 py-1 rounded-full text-sm bg-gray-100 text-gray-600 hover:bg-gray-200"
              >
                <Tag className="w-3 h-3 mr-1" />
                {tag}
              </Link>
            ))}
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex items-center gap-3 pt-4 border-t">
          {/* 原文件预览/下载 */}
          {document.file_path && (
            <>
              <button
                onClick={handlePreview}
                className="flex items-center gap-1 px-4 py-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-100"
              >
                <ExternalLink className="w-4 h-4" />
                原文件预览
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center gap-1 px-4 py-2 bg-green-50 text-green-600 border border-green-200 rounded-lg hover:bg-green-100"
              >
                <Download className="w-4 h-4" />
                下载原文件
              </button>
            </>
          )}
          
          {user && (
            <button
              onClick={handleFavorite}
              className={`flex items-center gap-1 px-4 py-2 rounded-lg transition ${
                document.is_favorited
                  ? 'bg-yellow-50 text-yellow-600 border border-yellow-200'
                  : 'bg-gray-50 text-gray-600 border border-gray-200 hover:bg-yellow-50 hover:text-yellow-600'
              }`}
            >
              <Star className={`w-4 h-4 ${document.is_favorited ? 'fill-current' : ''}`} />
              {document.is_favorited ? '已收藏' : '收藏'}
            </button>
          )}

          {canEdit && (
            <>
              <Link
                to={`/documents/${document.id}/edit`}
                className="flex items-center gap-1 px-4 py-2 bg-primary-50 text-primary-600 border border-primary-200 rounded-lg hover:bg-primary-100"
              >
                <Edit className="w-4 h-4" />
                编辑
              </Link>
              <button
                onClick={handleDelete}
                className="flex items-center gap-1 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100"
              >
                <Trash2 className="w-4 h-4" />
                删除
              </button>
            </>
          )}
        </div>
      </div>

      {/* PDF预览弹窗 */}
      {showPdfPreview && document.file_type === '.pdf' && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-5xl h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-bold text-lg">{document.file_name || document.title}</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1 px-3 py-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100"
                >
                  <Download className="w-4 h-4" />
                  下载
                </button>
                <button
                  onClick={() => setShowPdfPreview(false)}
                  className="p-2 hover:bg-gray-100 rounded-lg"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="flex-1 p-4">
              <iframe
                src={`/api/documents/${id}/preview`}
                className="w-full h-full rounded-lg border"
                title="PDF预览"
              />
            </div>
          </div>
        </div>
      )}

      {/* 文档内容 */}
      <div className="bg-white rounded-2xl shadow-sm border p-6 md:p-8">
        {/* 如果有原始文件，显示切换按钮 */}
        {document.file_path && (
          <div className="flex items-center gap-2 mb-4 pb-4 border-b">
            <span className="text-sm text-gray-500 mr-2">查看模式：</span>
            <button
              onClick={() => setViewMode('original')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                viewMode === 'original'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              📄 原文件
            </button>
            <button
              onClick={() => setViewMode('parsed')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                viewMode === 'parsed'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              🤖 AI解析内容
            </button>
          </div>
        )}
        
        {/* 原文件预览 */}
        {document.file_path && viewMode === 'original' ? (
          <div className="w-full" style={{ height: '80vh' }}>
            {document.file_type === '.pdf' ? (
              <iframe
                src={`/api/documents/${id}/preview`}
                className="w-full h-full rounded-lg border"
                title="文档预览"
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full bg-gray-50 rounded-lg border">
                <FileText size={64} className="text-gray-300 mb-4" />
                <p className="text-gray-500 mb-4">该文件格式不支持在线预览</p>
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                >
                  <Download size={20} />
                  下载原文件查看
                </button>
              </div>
            )}
          </div>
        ) : (
          /* AI解析内容 */
          <div className="prose max-w-none">
            <ReactMarkdown>{document.content}</ReactMarkdown>
          </div>
        )}
      </div>

      {/* 相关文档推荐 */}
      {relatedDocs.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border p-6 mt-6">
          <h3 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-4">
            <FileText size={20} className="text-blue-500" />
            相关文档
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {relatedDocs.map(doc => (
              <Link
                key={doc.id}
                to={`/documents/${doc.id}`}
                className="group flex items-start gap-3 p-4 bg-gray-50 hover:bg-blue-50 rounded-xl transition-colors"
              >
                <div className="flex-1">
                  {doc.category_name && (
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mb-1"
                      style={{ backgroundColor: `${doc.category_color}20`, color: doc.category_color }}
                    >
                      {doc.category_icon} {doc.category_name}
                    </span>
                  )}
                  <h4 className="font-medium text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                    {doc.title}
                  </h4>
                  {doc.summary && (
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{doc.summary}</p>
                  )}
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                    <span className="flex items-center"><Eye size={12} className="mr-1" />{doc.view_count}</span>
                  </div>
                </div>
                <ChevronRight size={16} className="text-gray-400 group-hover:text-blue-500 mt-1" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 删除确认弹窗 */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div 
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              {/* 红色警告图标 */}
              <div className="w-16 h-16 bg-red-100 rounded-full mx-auto flex items-center justify-center mb-4">
                <AlertTriangle size={32} className="text-red-500" />
              </div>
              
              <h3 className="text-xl font-bold text-gray-900 mb-2">
                删除文档
              </h3>
              
              <p className="text-gray-600 mb-4">
                确定要删除「{document?.title}」吗？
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
                onClick={() => setShowDeleteModal(false)}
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
