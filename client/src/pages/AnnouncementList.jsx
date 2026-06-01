import { useState, useEffect } from 'react';
import { announcementsAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Bell, Plus, Calendar, User, AlertCircle, X, Eye, Megaphone, ArrowRight, Search, Filter, CheckCircle, Paperclip, Download, FileText, Trash2, Upload, Building2, Users, CalendarPlus, ChevronLeft, ChevronRight, ChevronUp, Pin, Clock, Edit2 } from 'lucide-react';
import { uploadAPI, schedulesAPI } from '../services/api';
import RichTextEditor from '../components/RichTextEditor';
import toast from 'react-hot-toast';
import PageHeader from '../components/common/PageHeader';

export default function AnnouncementList() {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [readStatus, setReadStatus] = useState({});
  const pageSize = 10;
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    is_important: false,
    is_top: false,
    type: 'notice',
    expire_at: '',
    attachments: []
  });
  const [uploading, setUploading] = useState(false);
  const [detailAttachments, setDetailAttachments] = useState([]);
  const [readers, setReaders] = useState([]);
  const [showReaders, setShowReaders] = useState(false);
  const [loadingReaders, setLoadingReaders] = useState(false);

  // 检查用户是否有公告发布权限
  const canPublishAnnouncement = () => {
    if (!user) return false;
    if (user.role === 'admin' || user.role === 'superadmin') return true;
    const permissions = user.permissions || '';
    return permissions.includes('announcement:publish') || permissions.includes('*');
  };

  const announcementTypes = [
    { value: 'all', label: '全部', color: 'gray' },
    { value: 'notice', label: '通知', color: 'blue' },
    { value: 'policy', label: '政策', color: 'purple' },
    { value: 'event', label: '活动', color: 'green' },
    { value: 'urgent', label: '紧急', color: 'red' }
  ];

  useEffect(() => {
    loadAnnouncements();
  }, [currentPage, filterType]);

  const loadAnnouncements = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: pageSize
      };
      if (filterType !== 'all') {
        params.type = filterType;
      }
      const response = await announcementsAPI.getAll(params);
      setAnnouncements(response.data.data || []);
      setTotalPages(response.data.pagination?.totalPages || 1);
    } catch (error) {
      console.error('Load announcements error:', error);
    } finally {
      setLoading(false);
    }
  };

  // 搜索过滤
  const filteredAnnouncements = announcements.filter(item => {
    if (!searchQuery) return true;
    return item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.content.toLowerCase().includes(searchQuery.toLowerCase());
  });

  // 标记已读
  const markAsRead = async (id) => {
    try {
      await announcementsAPI.markRead(id);
      setReadStatus(prev => ({ ...prev, [id]: true }));
    } catch (error) {
      console.error('Mark read error:', error);
    }
  };

  // 打开公告详情
  const openAnnouncement = async (item) => {
    try {
      // 获取公告详情（包含附件）
      const response = await announcementsAPI.getOne(item.id);
      setSelectedAnnouncement(response.data);
      setDetailAttachments(response.data.attachments || []);
      setReaders([]);
      setShowReaders(false);
      if (!readStatus[item.id]) {
        markAsRead(item.id);
      }
    } catch (error) {
      console.error('Load announcement detail error:', error);
      setSelectedAnnouncement(item);
      setDetailAttachments([]);
    }
  };

  // 加载已读人列表
  const loadReaders = async (announcementId) => {
    try {
      setLoadingReaders(true);
      const response = await announcementsAPI.getReaders(announcementId);
      setReaders(response.data || []);
      setShowReaders(true);
    } catch (error) {
      console.error('Load readers error:', error);
      toast.error('加载已读列表失败');
    } finally {
      setLoadingReaders(false);
    }
  };

  // 添加到日程
  const addToSchedule = async (announcement) => {
    try {
      const now = new Date();
      const endTime = new Date(now.getTime() + 30 * 60000); // 30分钟后

      const scheduleData = {
        title: `[公告] ${announcement.title}`,
        description: announcement.content.substring(0, 200) + '...',
        start_time: now.toISOString(),
        end_time: endTime.toISOString(),
        type: 'reminder',
        reminder: 15
      };

      await schedulesAPI.create(scheduleData);
      toast.success('已添加到日程');
    } catch (error) {
      console.error('Add to schedule error:', error);
      toast.error('添加日程失败');
    }
  };

  // 编辑公告
  const handleEditAnnouncement = (item) => {
    setEditingAnnouncement(item);
    setFormData({
      title: item.title,
      content: item.content,
      is_important: item.is_important === 1 || item.priority === 'high',
      is_top: item.is_top === 1,
      type: item.type || 'notice',
      expire_at: item.expire_at ? item.expire_at.split('T')[0] : '',
      attachments: detailAttachments || []
    });
    setShowCreateModal(true);
    setSelectedAnnouncement(null);
  };

  // 文件上传
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploading(true);
    try {
      const uploadedFiles = [];
      for (const file of files) {
        const response = await uploadAPI.uploadFile(file);
        uploadedFiles.push({
          file_name: response.data.originalName || file.name,
          file_url: response.data.url,
          file_size: file.size,
          file_type: file.type
        });
      }
      setFormData(prev => ({
        ...prev,
        attachments: [...prev.attachments, ...uploadedFiles]
      }));
      toast.success(`成功上传 ${files.length} 个文件`);
    } catch (error) {
      toast.error('文件上传失败');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  // 删除附件
  const removeAttachment = (index) => {
    setFormData(prev => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index)
    }));
  };

  // 格式化文件大小
  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // 下载附件
  const downloadAttachment = (attachment) => {
    const link = document.createElement('a');
    link.href = attachment.file_url;
    link.download = attachment.file_name;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.content.trim()) {
      toast.error('请填写标题和内容');
      return;
    }
    try {
      const submitData = {
        title: formData.title,
        content: formData.content,
        type: formData.type,
        priority: formData.is_important ? 'high' : 'normal',
        is_top: formData.is_top,
        expire_at: formData.expire_at || null,
        attachments: formData.attachments
      };

      if (editingAnnouncement) {
        await announcementsAPI.update(editingAnnouncement.id, submitData);
        toast.success('公告更新成功');
      } else {
        await announcementsAPI.create(submitData);
        toast.success('公告发布成功');
      }
      resetForm();
      loadAnnouncements();
    } catch (error) {
      toast.error(error.response?.data?.error || '操作失败');
    }
  };

  const resetForm = () => {
    setShowCreateModal(false);
    setEditingAnnouncement(null);
    setFormData({ title: '', content: '', is_important: false, is_top: false, type: 'notice', expire_at: '', attachments: [] });
  };

  const getTypeLabel = (type) => {
    const found = announcementTypes.find(t => t.value === type);
    return found ? found.label : '通知';
  };

  const getTypeColor = (type) => {
    const colors = {
      notice: 'bg-blue-100 text-blue-600',
      policy: 'bg-purple-100 text-purple-600',
      event: 'bg-green-100 text-green-600',
      urgent: 'bg-red-100 text-red-600'
    };
    return colors[type] || 'bg-gray-100 text-gray-600';
  };

  const handleDeleteAnnouncement = async (id) => {
    if (!confirm('确定要删除这条公告吗？')) return;
    try {
      await announcementsAPI.delete(id);
      toast.success('公告已删除');
      setSelectedAnnouncement(null);
      loadAnnouncements();
    } catch (error) {
      toast.error('删除失败');
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="公告通知"
        icon={<Megaphone size={20} />}
        gradient="from-red-500 via-pink-500 to-rose-500"
        stats={[
          { label: '全部公告', value: announcements.length, icon: Megaphone },
          { label: '重要', value: announcements.filter(a => a.is_important === 1 || a.priority === 'high').length, icon: AlertCircle },
          { label: '本月发布', value: announcements.filter(a => new Date(a.created_at) > new Date(new Date().setDate(1))).length, icon: Calendar },
        ]}
        actions={
          canPublishAnnouncement() && (
            <button
              onClick={() => { resetForm(); setShowCreateModal(true); }}
              className="inline-flex items-center px-3 py-1.5 bg-white text-red-600 rounded-lg hover:bg-white/90 transition-all shadow-sm text-sm font-medium border border-transparent"
            >
              <Plus size={16} className="mr-1.5" />
              发布公告
            </button>
          )
        }
      />

      {/* 搜索和筛选栏 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* 搜索框 */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="搜索公告标题或内容..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all"
            />
          </div>
          {/* 分类筛选 */}
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-gray-400" />
            <div className="flex gap-1 flex-wrap">
              {announcementTypes.map(type => (
                <button
                  key={type.value}
                  onClick={() => { setFilterType(type.value); setCurrentPage(1); }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${filterType === type.value
                    ? 'bg-red-500 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 公告列表 */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
        </div>
      ) : filteredAnnouncements.length > 0 ? (
        <div className="space-y-4">
          {filteredAnnouncements.map(item => (
            <div
              key={item.id}
              onClick={() => openAnnouncement(item)}
              className={`bg-white rounded-2xl shadow-sm border p-5 hover:shadow-lg transition-all cursor-pointer group ${readStatus[item.id] ? 'border-gray-100' : 'border-l-4 border-l-red-500 border-gray-100'
                }`}
            >
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-xl shadow-lg transition-transform group-hover:scale-110 ${item.is_important === 1 || item.priority === 'high'
                  ? 'bg-gradient-to-br from-red-500 to-pink-500 shadow-red-200'
                  : 'bg-gradient-to-br from-blue-500 to-cyan-500 shadow-blue-200'
                  }`}>
                  {item.is_important === 1 || item.priority === 'high' ? (
                    <AlertCircle className="text-white" size={24} />
                  ) : (
                    <Bell className="text-white" size={24} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {item.is_top === 1 && (
                      <span className="px-2 py-0.5 bg-orange-100 text-orange-600 text-xs rounded-lg font-medium flex items-center">
                        <Pin size={10} className="mr-1" />置顶
                      </span>
                    )}
                    {(item.is_important === 1 || item.priority === 'high') && (
                      <span className="px-2 py-0.5 bg-gradient-to-r from-red-500 to-pink-500 text-white text-xs rounded-lg font-medium shadow-sm">
                        重要
                      </span>
                    )}
                    <span className={`px-2 py-0.5 text-xs rounded-lg font-medium ${getTypeColor(item.type)}`}>
                      {getTypeLabel(item.type)}
                    </span>
                    <h3 className="font-semibold text-gray-900 truncate group-hover:text-red-600 transition-colors">{item.title}</h3>
                  </div>
                  <p className="text-gray-500 text-sm line-clamp-2 mb-3">
                    {item.content.replace(/[#*`]/g, '').substring(0, 100)}...
                  </p>
                  <div className="flex items-center gap-3 text-xs text-gray-400 flex-wrap">
                    <span className="flex items-center px-2 py-1 bg-gray-50 rounded-lg">
                      <User size={12} className="mr-1" />
                      {item.author_name}
                    </span>
                    {item.department_name && (
                      <span className="flex items-center px-2 py-1 bg-blue-50 text-blue-600 rounded-lg">
                        <Building2 size={12} className="mr-1" />
                        {item.department_name}
                      </span>
                    )}
                    <span className="flex items-center px-2 py-1 bg-gray-50 rounded-lg">
                      <Calendar size={12} className="mr-1" />
                      {formatDate(item.created_at)}
                    </span>
                    <span className="flex items-center px-2 py-1 bg-gray-50 rounded-lg">
                      <Eye size={12} className="mr-1" />
                      {item.view_count || 0} 浏览
                    </span>
                    {item.expire_at && (
                      <span className="flex items-center px-2 py-1 bg-yellow-50 text-yellow-600 rounded-lg">
                        <Clock size={12} className="mr-1" />
                        {new Date(item.expire_at).toLocaleDateString('zh-CN')} 过期
                      </span>
                    )}
                    {readStatus[item.id] && (
                      <span className="flex items-center px-2 py-1 bg-green-50 text-green-600 rounded-lg">
                        <CheckCircle size={12} className="mr-1" />已读
                      </span>
                    )}
                  </div>
                </div>
                <ArrowRight size={20} className="text-gray-300 group-hover:text-red-500 group-hover:translate-x-1 transition-all" />
              </div>
            </div>
          ))}

          {/* 分页 */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="px-4 py-2 text-sm text-gray-600">
                第 {currentPage} / {totalPages} 页
              </span>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center">
          <div className="w-20 h-20 bg-red-100 rounded-full mx-auto flex items-center justify-center mb-4">
            <Bell size={40} className="text-red-400" />
          </div>
          <h3 className="text-gray-500 mb-4">暂无公告</h3>
          {canPublishAnnouncement() && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-red-500 to-pink-500 text-white rounded-xl hover:shadow-lg transition-all font-medium"
            >
              <Plus size={16} className="mr-2" />
              发布第一条公告
            </button>
          )}
        </div>
      )}

      {/* 公告详情侧边栏 */}
      <div className={`fixed inset-y-0 right-0 w-full max-w-2xl bg-white shadow-2xl transform transition-transform duration-300 ease-in-out z-50 ${selectedAnnouncement ? 'translate-x-0' : 'translate-x-full'
        }`}>
        {selectedAnnouncement && (
          <div className="h-full flex flex-col">
            {/* 头部 */}
            <div className={`px-6 py-4 flex-shrink-0 ${selectedAnnouncement.is_important === 1 || selectedAnnouncement.priority === 'high'
              ? 'bg-gradient-to-r from-red-500 to-pink-500'
              : 'bg-gradient-to-r from-blue-500 to-cyan-500'
              }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  {(selectedAnnouncement.is_important === 1 || selectedAnnouncement.priority === 'high') && (
                    <span className="px-3 py-1 bg-white/20 text-white text-xs rounded-lg font-medium flex-shrink-0">
                      重要
                    </span>
                  )}
                  <h2 className="text-xl font-bold text-white truncate">{selectedAnnouncement.title}</h2>
                </div>
                <button
                  onClick={() => setSelectedAnnouncement(null)}
                  className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white flex-shrink-0"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* 内容区域 */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex items-center gap-4 text-sm text-gray-500 mb-6 flex-wrap">
                <span className="flex items-center px-3 py-1 bg-gray-100 rounded-lg">
                  <User size={14} className="mr-1" />
                  {selectedAnnouncement.author_name}
                </span>
                {selectedAnnouncement.department_name && (
                  <span className="flex items-center px-3 py-1 bg-blue-100 text-blue-600 rounded-lg">
                    <Building2 size={14} className="mr-1" />
                    {selectedAnnouncement.department_name}
                  </span>
                )}
                <span className="flex items-center px-3 py-1 bg-gray-100 rounded-lg">
                  <Calendar size={14} className="mr-1" />
                  {formatDate(selectedAnnouncement.created_at)}
                </span>
                <span className="flex items-center px-3 py-1 bg-gray-100 rounded-lg">
                  <Eye size={14} className="mr-1" />
                  {selectedAnnouncement.view_count || 0} 浏览
                </span>
              </div>
              <div className="prose prose-sm max-w-none prose-headings:text-gray-900" dangerouslySetInnerHTML={{ __html: selectedAnnouncement.content }}>
              </div>

              {/* 附件列表 */}
              {detailAttachments.length > 0 && (
                <div className="mt-6 pt-6 border-t">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                    <Paperclip size={16} className="mr-2" />
                    附件 ({detailAttachments.length})
                  </h4>
                  <div className="space-y-2">
                    {detailAttachments.map((att, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2 bg-blue-100 rounded-lg">
                            <FileText size={18} className="text-blue-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-700 truncate">{att.file_name}</p>
                            <p className="text-xs text-gray-400">{formatFileSize(att.file_size)}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => downloadAttachment(att)}
                          className="flex items-center gap-1 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                        >
                          <Download size={16} />
                          下载
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 已读人列表 */}
              <div className="mt-6 pt-6 border-t">
                <button
                  onClick={() => showReaders ? setShowReaders(false) : loadReaders(selectedAnnouncement.id)}
                  className="flex items-center justify-between w-full text-sm font-semibold text-gray-700 hover:text-blue-600 transition-colors"
                >
                  <span className="flex items-center">
                    <Users size={16} className="mr-2" />
                    已读人员 {readers.length > 0 && `(${readers.length})`}
                  </span>
                  {loadingReaders ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent"></div>
                  ) : (
                    showReaders ? <ChevronUp size={16} /> : <ChevronRight size={16} />
                  )}
                </button>
                {showReaders && readers.length > 0 && (
                  <div className="mt-3 space-y-2 max-h-48 overflow-y-auto">
                    {readers.map((reader, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
                            <span className="text-white text-xs font-bold">
                              {(reader.real_name || reader.username)?.[0]?.toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-700">{reader.real_name || reader.username}</p>
                            {reader.department_name && (
                              <p className="text-xs text-gray-400">{reader.department_name}</p>
                            )}
                          </div>
                        </div>
                        <span className="text-xs text-gray-400">
                          {new Date(reader.read_at).toLocaleDateString('zh-CN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {showReaders && readers.length === 0 && (
                  <p className="mt-3 text-sm text-gray-400 text-center py-4">暂无已读记录</p>
                )}
              </div>
            </div>

            {/* 底部操作栏 */}
            <div className="flex justify-between items-center p-5 border-t bg-gray-50 flex-shrink-0">
              {/* 添加到日程按钮 */}
              <button
                onClick={() => addToSchedule(selectedAnnouncement)}
                className="px-4 py-2 text-green-600 hover:bg-green-100 rounded-xl transition-colors font-medium flex items-center"
              >
                <CalendarPlus size={16} className="mr-1" />添加到日程
              </button>

              {canPublishAnnouncement() && (
                <div className="flex gap-3">
                  <button
                    onClick={() => handleEditAnnouncement(selectedAnnouncement)}
                    className="px-4 py-2 text-blue-600 hover:bg-blue-100 rounded-xl transition-colors font-medium flex items-center"
                  >
                    <Edit2 size={16} className="mr-1" />编辑
                  </button>
                  <button
                    onClick={() => handleDeleteAnnouncement(selectedAnnouncement.id)}
                    className="px-4 py-2 text-red-600 hover:bg-red-100 rounded-xl transition-colors font-medium"
                  >
                    删除公告
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {/* 背景遮罩 */}
      {selectedAnnouncement && (
        <div
          className="fixed inset-0 bg-black/30 z-40 transition-opacity"
          onClick={() => setSelectedAnnouncement(null)}
        />
      )}

      {/* 创建/编辑公告模态框 - Wide 2-Column Layout */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-fade-in-up">
            <div className="bg-gradient-to-r from-red-500 to-pink-500 px-6 py-4 flex-shrink-0 flex justify-between items-center">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Megaphone size={20} />
                {editingAnnouncement ? '编辑公告' : '发布新公告'}
              </h2>
              <button onClick={resetForm} className="text-white/80 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleCreateAnnouncement} className="flex-1 overflow-hidden flex flex-col">
              <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Left Column: Main Content */}
                  <div className="md:col-span-2 space-y-5">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">标题</label>
                      <input
                        type="text"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all font-medium"
                        placeholder="输入公告标题..."
                        autoFocus
                      />
                    </div>

                    <div className="flex flex-col h-[500px]">
                      <label className="block text-sm font-semibold text-gray-700 mb-2">公告内容</label>
                      <div className="flex-1 border border-gray-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-red-500 transition-all">
                        <RichTextEditor
                          content={formData.content}
                          onChange={(html) => setFormData({ ...formData, content: html })}
                          placeholder="撰写公告详情..."
                          className="h-full"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Metadata & Settings */}
                  <div className="space-y-6">
                    {/* Publishing Settings */}
                    <div className="bg-gray-50 rounded-xl p-5 space-y-4 border border-gray-100">
                      <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                        <Filter size={18} className="text-gray-500" />
                        发布设置
                      </h3>

                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-2">公告类型</label>
                        <div className="grid grid-cols-2 gap-2">
                          {announcementTypes.filter(t => t.value !== 'all').map(type => (
                            <button
                              key={type.value}
                              type="button"
                              onClick={() => setFormData({ ...formData, type: type.value })}
                              className={`px-3 py-2 rounded-lg text-sm transition-all ${formData.type === type.value
                                ? 'bg-white border-2 border-red-500 text-red-600 shadow-sm font-medium'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border-2 border-transparent'
                                }`}
                            >
                              {type.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-2">过期时间 (可选)</label>
                        <div className="relative">
                          <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="date"
                            value={formData.expire_at}
                            onChange={(e) => setFormData({ ...formData, expire_at: e.target.value })}
                            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-red-500"
                          />
                        </div>
                      </div>

                      <div className="pt-2 space-y-3">
                        <label className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 cursor-pointer hover:border-red-300 transition-colors">
                          <input
                            type="checkbox"
                            checked={formData.is_important}
                            onChange={(e) => setFormData({ ...formData, is_important: e.target.checked })}
                            className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                          />
                          <div className="flex-1">
                            <span className="text-sm font-medium text-gray-700 block">重要公告</span>
                            <span className="text-xs text-gray-400">标记为高优先级</span>
                          </div>
                          <AlertCircle size={16} className="text-red-500" />
                        </label>

                        <label className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 cursor-pointer hover:border-orange-300 transition-colors">
                          <input
                            type="checkbox"
                            checked={formData.is_top}
                            onChange={(e) => setFormData({ ...formData, is_top: e.target.checked })}
                            className="w-4 h-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500"
                          />
                          <div className="flex-1">
                            <span className="text-sm font-medium text-gray-700 block">置顶显示</span>
                            <span className="text-xs text-gray-400">在列表顶部显示</span>
                          </div>
                          <Pin size={16} className="text-orange-500" />
                        </label>
                      </div>
                    </div>

                    {/* Attachments Section */}
                    <div className="bg-gray-50 rounded-xl p-5 space-y-3 border border-gray-100">
                      <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                        <Paperclip size={18} className="text-gray-500" />
                        附件
                      </h3>

                      <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                        {formData.attachments.map((att, index) => (
                          <div key={index} className="flex items-center justify-between p-2 bg-white rounded-lg border border-gray-100 text-sm">
                            <span className="truncate flex-1 text-gray-600 mr-2" title={att.file_name}>{att.file_name}</span>
                            <button
                              type="button"
                              onClick={() => removeAttachment(index)}
                              className="text-gray-400 hover:text-red-500"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="relative group">
                        <input
                          type="file"
                          multiple
                          onChange={handleFileUpload}
                          className="absolute inset-0 opacity-0 cursor-pointer z-10"
                        />
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center bg-white group-hover:border-red-400 transition-colors">
                          {uploading ? (
                            <div className="animate-spin w-5 h-5 border-2 border-red-500 border-t-transparent rounded-full mx-auto" />
                          ) : (
                            <>
                              <Upload size={20} className="mx-auto text-gray-400 mb-1 group-hover:text-red-500" />
                              <span className="text-xs text-gray-500">点击上传附件</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-gray-50 border-t flex justify-between items-center flex-shrink-0">
                <span className="text-xs text-gray-400">
                  {formData.content.length > 0 ? `当前内容长度: ${formData.content.length} 字符` : ''}
                </span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-gradient-to-r from-red-500 to-pink-500 text-white rounded-xl hover:shadow-lg transition-all font-medium"
                  >
                    {editingAnnouncement ? '保存更改' : '立即发布'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
