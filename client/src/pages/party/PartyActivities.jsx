import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  Heart, Calendar, MapPin, Users, Plus, Eye, Edit, RefreshCw,
  CheckCircle, Clock, AlertCircle, Bot, Sparkles, Flag,
  BookOpen, MessageSquare, FileText, Star
} from 'lucide-react';

export default function PartyActivities() {
  const { token, user } = useAuth();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ type: '', status: '' });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState(null);

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 获取活动列表
  const fetchActivities = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([_, v]) => v)));
      const res = await api.get(`/party/activities?${params}`);
      if (res.data.success) {
        setActivities(res.data.data);
      }
    } catch (error) {
      console.error('获取活动列表失败:', error);
    } finally {
      setLoading(false);
    }
  }, [token, filters]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  // 活动类型配置
  const activityTypes = {
    branch_meeting: { label: '支部大会', icon: Users, color: 'bg-red-100 text-red-700' },
    committee_meeting: { label: '支委会', icon: MessageSquare, color: 'bg-orange-100 text-orange-700' },
    party_class: { label: '党课', icon: BookOpen, color: 'bg-blue-100 text-blue-700' },
    group_meeting: { label: '党小组会', icon: Users, color: 'bg-green-100 text-green-700' },
    theme_day: { label: '主题党日', icon: Flag, color: 'bg-purple-100 text-purple-700' },
    democratic_review: { label: '民主评议', icon: Star, color: 'bg-yellow-100 text-yellow-700' },
    other: { label: '其他活动', icon: Heart, color: 'bg-gray-100 text-gray-600' }
  };

  // 状态配置
  const statusConfig = {
    planned: { label: '计划中', color: 'bg-blue-100 text-blue-700' },
    ongoing: { label: '进行中', color: 'bg-green-100 text-green-700' },
    completed: { label: '已完成', color: 'bg-gray-100 text-gray-600' },
    cancelled: { label: '已取消', color: 'bg-red-100 text-red-700' }
  };

  // 创建活动
  const [newActivity, setNewActivity] = useState({
    title: '', type: 'theme_day', activity_date: '', location: '', content: ''
  });

  const handleCreate = async () => {
    try {
      const res = await api.post('/party/activities', newActivity);
      if (res.data.success) {
        alert('活动创建成功');
        setShowCreateModal(false);
        setNewActivity({ title: '', type: 'theme_day', activity_date: '', location: '', content: '' });
        fetchActivities();
      }
    } catch (error) {
      console.error('创建活动失败:', error);
      alert('创建失败: ' + (error.response?.data?.message || error.message));
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-red-500 to-pink-600 rounded-xl shadow-lg">
            <Heart className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">组织生活</h1>
            <p className="text-gray-500 text-sm">三会一课、主题党日、民主评议</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {user?.role === 'admin' && (
            <button 
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors shadow-lg"
            >
              <Plus size={18} />
              <span>创建活动</span>
            </button>
          )}
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Calendar className="text-blue-600" size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">计划中</p>
              <p className="text-2xl font-bold text-gray-800">
                {activities.filter(a => a.status === 'planned').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <Clock className="text-green-600" size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">进行中</p>
              <p className="text-2xl font-bold text-gray-800">
                {activities.filter(a => a.status === 'ongoing').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gray-100 rounded-lg">
              <CheckCircle className="text-gray-600" size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">已完成</p>
              <p className="text-2xl font-bold text-gray-800">
                {activities.filter(a => a.status === 'completed').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg">
              <Heart className="text-red-600" size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">活动总数</p>
              <p className="text-2xl font-bold text-gray-800">{activities.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 筛选栏 */}
      <div className="flex flex-wrap gap-4 bg-white p-4 rounded-xl shadow-sm border">
        <select
          value={filters.type}
          onChange={(e) => setFilters(prev => ({ ...prev, type: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
        >
          <option value="">全部类型</option>
          {Object.entries(activityTypes).map(([key, val]) => (
            <option key={key} value={key}>{val.label}</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
        >
          <option value="">全部状态</option>
          {Object.entries(statusConfig).map(([key, val]) => (
            <option key={key} value={key}>{val.label}</option>
          ))}
        </select>
        <button onClick={fetchActivities} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          刷新
        </button>
      </div>

      {/* 活动列表 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600"></div>
          </div>
        ) : activities.length === 0 ? (
          <div className="col-span-full text-center py-16 text-gray-500">
            <Heart size={48} className="mx-auto mb-4 text-gray-300" />
            <p>暂无组织活动</p>
          </div>
        ) : (
          activities.map(activity => {
            const typeConfig = activityTypes[activity.type] || activityTypes.other;
            const TypeIcon = typeConfig.icon;
            const status = statusConfig[activity.status] || statusConfig.planned;
            
            return (
              <div key={activity.id} className="bg-white rounded-xl shadow-sm border hover:shadow-md transition-all">
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`p-2 rounded-lg ${typeConfig.color}`}>
                      <TypeIcon size={20} />
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                      {status.label}
                    </span>
                  </div>
                  
                  <h3 className="font-semibold text-gray-800 mb-2 line-clamp-2">{activity.title}</h3>
                  
                  <div className="space-y-2 text-sm text-gray-500">
                    <div className="flex items-center gap-2">
                      <Calendar size={14} />
                      <span>{activity.activity_date ? new Date(activity.activity_date).toLocaleDateString('zh-CN') : '-'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin size={14} />
                      <span>{activity.location || '待定'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users size={14} />
                      <span>{activity.participant_count || 0} 人参与</span>
                    </div>
                  </div>
                  
                  <div className="mt-4 pt-4 border-t flex items-center justify-between">
                    <span className="text-xs text-gray-400">{typeConfig.label}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSelectedActivity(activity)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Eye size={16} />
                      </button>
                      {user?.role === 'admin' && (
                        <button className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors">
                          <Edit size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 创建活动弹窗 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b">
              <h2 className="text-xl font-bold text-gray-800">创建组织活动</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">活动名称</label>
                <input
                  type="text"
                  value={newActivity.title}
                  onChange={(e) => setNewActivity(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                  placeholder="请输入活动名称"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">活动类型</label>
                <select
                  value={newActivity.type}
                  onChange={(e) => setNewActivity(prev => ({ ...prev, type: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                >
                  {Object.entries(activityTypes).map(([key, val]) => (
                    <option key={key} value={key}>{val.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">活动日期</label>
                  <input
                    type="date"
                    value={newActivity.activity_date}
                    onChange={(e) => setNewActivity(prev => ({ ...prev, activity_date: e.target.value }))}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">活动地点</label>
                  <input
                    type="text"
                    value={newActivity.location}
                    onChange={(e) => setNewActivity(prev => ({ ...prev, location: e.target.value }))}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                    placeholder="会议室/线上"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">活动内容</label>
                <textarea
                  value={newActivity.content}
                  onChange={(e) => setNewActivity(prev => ({ ...prev, content: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 h-24"
                  placeholder="请输入活动内容..."
                />
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg">
                取消
              </button>
              <button onClick={handleCreate} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
                创建
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 活动详情弹窗 */}
      {selectedActivity && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setSelectedActivity(null)}>
          <div className="bg-white rounded-2xl w-full max-w-lg m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b bg-gradient-to-r from-red-50 to-pink-50">
              <h2 className="text-xl font-bold text-gray-800">{selectedActivity.title}</h2>
              <p className="text-gray-500 mt-1">{activityTypes[selectedActivity.type]?.label || '其他活动'}</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><span className="text-gray-500">活动日期：</span><span className="font-medium">{selectedActivity.activity_date || '-'}</span></div>
                <div><span className="text-gray-500">活动地点：</span><span className="font-medium">{selectedActivity.location || '-'}</span></div>
                <div><span className="text-gray-500">组织者：</span><span className="font-medium">{selectedActivity.organizer_name || '-'}</span></div>
                <div><span className="text-gray-500">参与人数：</span><span className="font-medium">{selectedActivity.participant_count || 0}人</span></div>
              </div>
              {selectedActivity.content && (
                <div>
                  <span className="text-gray-500">活动内容：</span>
                  <p className="mt-2 text-gray-700 bg-gray-50 p-3 rounded-lg">{selectedActivity.content}</p>
                </div>
              )}
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end">
              <button onClick={() => setSelectedActivity(null)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg">
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
