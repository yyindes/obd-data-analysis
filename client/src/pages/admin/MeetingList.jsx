import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  Video, Plus, Eye, Edit, Search, RefreshCw, Calendar, Clock,
  MapPin, Users, Bot, Sparkles, CheckCircle, AlertCircle
} from 'lucide-react';

export default function MeetingList() {
  const { token, user } = useAuth();
  const [meetings, setMeetings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ date: '', room_id: '', status: '' });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [showAiPanel, setShowAiPanel] = useState(false);

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 状态配置
  const statusConfig = {
    scheduled: { label: '已安排', color: 'bg-blue-100 text-blue-700' },
    ongoing: { label: '进行中', color: 'bg-green-100 text-green-700' },
    completed: { label: '已结束', color: 'bg-gray-100 text-gray-600' },
    cancelled: { label: '已取消', color: 'bg-red-100 text-red-700' }
  };

  // 获取会议列表
  const fetchMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([_, v]) => v)));
      const res = await api.get(`/admin/meetings?${params}`);
      if (res.data.success) {
        setMeetings(res.data.data);
      }
    } catch (error) {
      console.error('获取会议列表失败:', error);
    } finally {
      setLoading(false);
    }
  }, [token, filters]);

  // 获取会议室列表
  const fetchRooms = useCallback(async () => {
    try {
      const res = await api.get('/admin/rooms');
      if (res.data.success) {
        setRooms(res.data.data);
      }
    } catch (error) {
      console.error('获取会议室失败:', error);
    }
  }, [token]);

  // AI分析
  const fetchAiAnalysis = async () => {
    try {
      const res = await api.get('/admin/ai/analysis');
      if (res.data.success) {
        setAiAnalysis(res.data.data);
      }
    } catch (error) {
      console.error('AI分析失败:', error);
    }
  };

  useEffect(() => {
    fetchMeetings();
    fetchRooms();
  }, [fetchMeetings, fetchRooms]);

  // 创建会议
  const [newMeeting, setNewMeeting] = useState({
    title: '', room_id: '', start_time: '', end_time: '', description: ''
  });

  const handleCreate = async () => {
    if (!newMeeting.title || !newMeeting.start_time || !newMeeting.end_time) {
      alert('请填写完整信息');
      return;
    }
    try {
      const res = await api.post('/admin/meetings', newMeeting);
      if (res.data.success) {
        alert('会议创建成功');
        setShowCreateModal(false);
        setNewMeeting({ title: '', room_id: '', start_time: '', end_time: '', description: '' });
        fetchMeetings();
      }
    } catch (error) {
      console.error('创建失败:', error);
      alert('创建失败: ' + (error.response?.data?.message || error.message));
    }
  };

  // 格式化时间
  const formatDateTime = (isoStr) => {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl shadow-lg">
            <Video className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">会议管理</h1>
            <p className="text-gray-500 text-sm">会议室预约、会议日程、会议纪要</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setShowAiPanel(!showAiPanel); if (!aiAnalysis) fetchAiAnalysis(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              showAiPanel 
                ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white' 
                : 'bg-gradient-to-r from-blue-50 to-cyan-50 text-blue-600 border border-blue-200'
            }`}
          >
            <Bot size={18} /><Sparkles size={14} /><span>AI分析</span>
          </button>
          <button 
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 shadow-lg"
          >
            <Plus size={18} /><span>预约会议</span>
          </button>
        </div>
      </div>

      {/* AI面板 */}
      {showAiPanel && aiAnalysis && (
        <div className="bg-gradient-to-r from-blue-50 via-cyan-50 to-teal-50 rounded-2xl p-6 border border-blue-100">
          <div className="flex items-center gap-2 mb-4">
            <Bot className="text-blue-600" size={24} />
            <h3 className="text-lg font-bold text-blue-800">AI行政分析</h3>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {aiAnalysis.insights.map((insight, idx) => (
              <div key={idx} className={`bg-white rounded-xl p-4 border ${
                insight.type === 'warning' ? 'border-yellow-200' : 'border-gray-200'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  {insight.type === 'warning' ? <AlertCircle className="text-yellow-500" size={18} /> : <CheckCircle className="text-green-500" size={18} />}
                  <span className="font-medium text-gray-700">{insight.title}</span>
                </div>
                <p className="text-sm text-gray-600">{insight.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 筛选栏 */}
      <div className="flex flex-wrap gap-4 bg-white p-4 rounded-xl shadow-sm border">
        <input
          type="date"
          value={filters.date}
          onChange={(e) => setFilters(prev => ({ ...prev, date: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={filters.room_id}
          onChange={(e) => setFilters(prev => ({ ...prev, room_id: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value="">全部会议室</option>
          {rooms.map(room => (
            <option key={room.id} value={room.id}>{room.name}</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
          className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value="">全部状态</option>
          {Object.entries(statusConfig).map(([key, val]) => (
            <option key={key} value={key}>{val.label}</option>
          ))}
        </select>
        <button onClick={fetchMeetings} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* 会议列表 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500"></div>
          </div>
        ) : meetings.length === 0 ? (
          <div className="col-span-full text-center py-16 text-gray-500">
            <Video size={48} className="mx-auto mb-4 text-gray-300" />
            <p>暂无会议安排</p>
          </div>
        ) : (
          meetings.map(meeting => {
            const status = statusConfig[meeting.status] || statusConfig.scheduled;
            return (
              <div key={meeting.id} className="bg-white rounded-xl shadow-sm border hover:shadow-md transition-all p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Video className="text-blue-600" size={20} />
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                    {status.label}
                  </span>
                </div>
                <h3 className="font-semibold text-gray-800 mb-3 line-clamp-2">{meeting.title}</h3>
                <div className="space-y-2 text-sm text-gray-500">
                  <div className="flex items-center gap-2">
                    <Clock size={14} />
                    <span>{formatDateTime(meeting.start_time)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin size={14} />
                    <span>{meeting.room_name || '待定'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users size={14} />
                    <span>{meeting.organizer_name || '未知'} 组织</span>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t flex justify-end gap-2">
                  <button className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg"><Eye size={16} /></button>
                  <button className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg"><Edit size={16} /></button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 创建会议弹窗 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b">
              <h2 className="text-xl font-bold text-gray-800">预约会议</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">会议主题</label>
                <input
                  type="text"
                  value={newMeeting.title}
                  onChange={(e) => setNewMeeting(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="请输入会议主题"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">会议室</label>
                <select
                  value={newMeeting.room_id}
                  onChange={(e) => setNewMeeting(prev => ({ ...prev, room_id: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">请选择会议室</option>
                  {rooms.map(room => (
                    <option key={room.id} value={room.id}>{room.name} (容纳{room.capacity}人)</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">开始时间</label>
                  <input
                    type="datetime-local"
                    value={newMeeting.start_time}
                    onChange={(e) => setNewMeeting(prev => ({ ...prev, start_time: e.target.value }))}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">结束时间</label>
                  <input
                    type="datetime-local"
                    value={newMeeting.end_time}
                    onChange={(e) => setNewMeeting(prev => ({ ...prev, end_time: e.target.value }))}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">会议说明</label>
                <textarea
                  value={newMeeting.description}
                  onChange={(e) => setNewMeeting(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 h-20"
                  placeholder="请输入会议说明..."
                />
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg">取消</button>
              <button onClick={handleCreate} className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600">创建会议</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
