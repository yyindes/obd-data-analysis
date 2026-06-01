import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { documentsAPI, categoriesAPI, uploadAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { Save, Eye, X, Plus, Upload, FileText, FileSpreadsheet, File } from 'lucide-react';
import toast from 'react-hot-toast';

export default function DocumentEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isEdit = !!id;

  const [formData, setFormData] = useState({
    title: '',
    content: '',
    summary: '',
    category_id: '',
    tags: [],
    is_published: true
  });
  const [categories, setCategories] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!user) {
      toast.error('请先登录');
      navigate('/login');
      return;
    }
    loadCategories();
    if (isEdit) {
      loadDocument();
    }
  }, [id, user]);

  const loadCategories = async () => {
    try {
      const response = await categoriesAPI.getAll();
      setCategories(response.data);
    } catch (error) {
      console.error('Load categories error:', error);
    }
  };

  const loadDocument = async () => {
    try {
      setLoading(true);
      const response = await documentsAPI.getOne(id);
      const doc = response.data;

      // 检查权限
      if (doc.author_id !== user.id && user.role !== 'admin' && user.role !== 'superadmin') {
        toast.error('没有权限编辑此文档');
        navigate('/documents');
        return;
      }

      setFormData({
        title: doc.title,
        content: doc.content,
        summary: doc.summary || '',
        category_id: doc.category_id || '',
        tags: doc.tags || [],
        is_published: doc.is_published
      });
    } catch (error) {
      toast.error('文档不存在');
      navigate('/documents');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast.error('请输入标题');
      return;
    }

    if (!formData.content.trim()) {
      toast.error('请输入内容');
      return;
    }

    try {
      setSaving(true);

      if (isEdit) {
        await documentsAPI.update(id, formData);
        toast.success('文档更新成功');
      } else {
        const response = await documentsAPI.create(formData);
        toast.success('文档创建成功');
        navigate(`/documents/${response.data.id}`);
        return;
      }

      navigate(`/documents/${id}`);
    } catch (error) {
      toast.error(error.response?.data?.error || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !formData.tags.includes(tag)) {
      setFormData(prev => ({ ...prev, tags: [...prev.tags, tag] }));
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTag();
    }
  };

  // 文件上传处理
  const handleFileUpload = async (file) => {
    if (!file) return;
    
    const allowedExts = [
      // 文档类
      '.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt',
      // 文本类
      '.txt', '.md', '.csv', '.rtf',
      // 图片类 (OCR识别)
      '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.tif', '.webp'
    ];
    const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    
    if (!allowedExts.includes(ext)) {
      toast.error(`不支持的文件格式。支持: ${allowedExts.join(', ')}`);
      return;
    }
    
    if (file.size > 100 * 1024 * 1024) {
      toast.error('文件大小不能超过 100MB');
      return;
    }
    
    try {
      setUploading(true);
      setUploadProgress(0);
      const response = await uploadAPI.uploadDocument(file, (percent) => {
        setUploadProgress(percent);
      });
      const data = response.data;
      
      if (data.success) {
        setFormData(prev => ({
          ...prev,
          title: prev.title || data.title,
          content: data.content
        }));
        setUploadProgress(100);
        toast.success(`✅ 文档解析成功，共 ${data.content.length} 个字符`, { duration: 4000 });
      }
    } catch (error) {
      toast.error(error.response?.data?.error || '文档解析失败');
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 2000);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const getFileIcon = (ext) => {
    if (['.pdf', '.doc', '.docx'].includes(ext)) return <FileText className="w-8 h-8 text-red-500" />;
    if (['.xls', '.xlsx', '.csv'].includes(ext)) return <FileSpreadsheet className="w-8 h-8 text-green-500" />;
    return <File className="w-8 h-8 text-gray-500" />;
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="bg-white rounded-2xl shadow-sm border p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            {isEdit ? '编辑文档' : '新建文档'}
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode(!previewMode)}
              className="flex items-center gap-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              <Eye className="w-4 h-4" />
              {previewMode ? '编辑' : '预览'}
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 文件上传区域 - 仅新建时显示 */}
          {!isEdit && (
            <div
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all ${
                dragActive ? 'border-primary-500 bg-primary-50' : 'border-gray-300 hover:border-gray-400'
              } ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,.xlsx,.xls,.txt,.md,.csv"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="hidden"
              />
              {uploading ? (
                <div className="flex flex-col items-center">
                  <div className="w-full max-w-xs mb-3">
                    <div className="flex justify-between text-sm text-gray-600 mb-1">
                      <span>上传中...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3">
                      <div 
                        className="bg-primary-500 h-3 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      ></div>
                    </div>
                  </div>
                  <p className="text-gray-500 text-sm">
                    {uploadProgress < 100 ? '正在上传文件...' : '正在解析文档...'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <Upload className="w-10 h-10 text-gray-400 mb-3" />
                  <p className="text-gray-600 mb-2">
                    拖放文档到这里，或
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-primary-600 hover:text-primary-700 font-medium mx-1"
                    >
                      点击上传
                    </button>
                  </p>
                  <p className="text-sm text-gray-400">
                    支持 PDF、Word、Excel、PPT、图片(OCR)、TXT 等格式，最大 50MB
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 分隔线 */}
          {!isEdit && (
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-4 text-sm text-gray-500">或手动输入</span>
              </div>
            </div>
          )}

          {/* 标题 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              标题 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="请输入文档标题"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          {/* 分类 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              分类
            </label>
            <select
              value={formData.category_id}
              onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="">选择分类（可选）</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.icon} {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* 摘要 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              摘要
            </label>
            <textarea
              value={formData.summary}
              onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
              placeholder="简短描述文档内容（可选）"
              rows={2}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            />
          </div>

          {/* 标签 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              标签
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {formData.tags.map((tag, index) => (
                <span
                  key={index}
                  className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-primary-50 text-primary-600"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="ml-1.5 hover:text-primary-800"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="输入标签后按回车添加"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
              <button
                type="button"
                onClick={addTag}
                className="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 内容 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              内容 <span className="text-red-500">*</span>
              <span className="text-gray-400 font-normal ml-2">（支持 Markdown 格式）</span>
            </label>
            {previewMode ? (
              <div className="min-h-[400px] p-4 border border-gray-300 rounded-lg bg-gray-50 prose max-w-none overflow-auto">
                {formData.content ? (
                  <div dangerouslySetInnerHTML={{ __html: formData.content.replace(/\n/g, '<br/>') }} />
                ) : (
                  <p className="text-gray-400">暂无内容</p>
                )}
              </div>
            ) : (
              <textarea
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="请输入文档内容，支持 Markdown 格式..."
                rows={15}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent font-mono text-sm resize-y"
              />
            )}
          </div>

          {/* 发布状态 */}
          <div className="flex items-center">
            <input
              type="checkbox"
              id="is_published"
              checked={formData.is_published}
              onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <label htmlFor="is_published" className="ml-2 text-sm text-gray-700">
              立即发布（不勾选则保存为草稿）
            </label>
          </div>

          {/* 提交按钮 */}
          <div className="flex items-center justify-end gap-4 pt-4 border-t">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-6 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? '保存中...' : (isEdit ? '更新文档' : '创建文档')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
