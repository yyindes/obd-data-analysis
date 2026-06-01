import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'moment/locale/zh-cn';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { schedulesAPI, tasksAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Plus, MapPin, X, Calendar as CalendarIcon, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../components/common/PageHeader';

// Setup moment localizer
moment.locale('zh-cn');
const localizer = momentLocalizer(moment);

// Custom Toolbar
const CustomToolbar = (toolbar) => {
  const goToBack = () => {
    toolbar.onNavigate('PREV');
  };

  const goToNext = () => {
    toolbar.onNavigate('NEXT');
  };

  const goToCurrent = () => {
    toolbar.onNavigate('TODAY');
  };

  const label = () => {
    const date = moment(toolbar.date);
    return (
      <span className="text-lg font-bold text-gray-800">
        {date.format('YYYY年 M月')}
      </span>
    );
  };

  return (
    <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-gray-50 to-white mb-4 rounded-t-xl">
      <div className="flex items-center gap-2">
        <div className="p-2 bg-green-100 rounded-lg mr-2">
          <CalendarIcon size={20} className="text-green-600" />
        </div>
        <button
          onClick={goToBack}
          className="p-1.5 hover:bg-white rounded-lg transition-colors text-gray-600 border border-transparent hover:border-gray-200"
        >
          &lt;
        </button>
        <button
          onClick={goToNext}
          className="p-1.5 hover:bg-white rounded-lg transition-colors text-gray-600 border border-transparent hover:border-gray-200"
        >
          &gt;
        </button>
        <button
          onClick={goToCurrent}
          className="ml-2 px-3 py-1.5 text-sm text-green-600 bg-green-50 hover:bg-green-100 rounded-lg transition-colors font-medium"
        >
          今天
        </button>
        <div className="ml-4">{label()}</div>
      </div>

      <div className="flex bg-gray-100 p-1 rounded-lg">
        <button
          onClick={() => toolbar.onView('month')}
          className={`px-3 py-1.5 text-sm rounded-md transition-all ${toolbar.view === 'month' ? 'bg-white text-green-600 shadow-sm font-medium' : 'text-gray-500 hover:text-gray-700'}`}
        >
          月
        </button>
        <button
          onClick={() => toolbar.onView('week')}
          className={`px-3 py-1.5 text-sm rounded-md transition-all ${toolbar.view === 'week' ? 'bg-white text-green-600 shadow-sm font-medium' : 'text-gray-500 hover:text-gray-700'}`}
        >
          周
        </button>
        <button
          onClick={() => toolbar.onView('day')}
          className={`px-3 py-1.5 text-sm rounded-md transition-all ${toolbar.view === 'day' ? 'bg-white text-green-600 shadow-sm font-medium' : 'text-gray-500 hover:text-gray-700'}`}
        >
          日
        </button>
      </div>
    </div>
  );
};

export default function ScheduleList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    id: null, // Added ID for edit mode
    title: '',
    description: '',
    start_date: moment().format('YYYY-MM-DD'),
    start_time: '09:00',
    end_date: moment().format('YYYY-MM-DD'),
    end_time: '10:00',
    location: '',
    reminder_minutes: 15,
  });

  const loadSchedules = useCallback(async () => {
    try {
      setLoading(true);
      // Use Unified Endpoint
      const res = await schedulesAPI.getUnified({
        start_date: moment().subtract(2, 'months').format('YYYY-MM-DD'),
        end_date: moment().add(4, 'months').format('YYYY-MM-DD')
      });

      const events = (res.data || []).map(e => ({
        ...e,
        start: new Date(e.start),
        end: new Date(e.end),
        resource: e // Keep original data for details
      }));

      setEvents(events);
    } catch (error) {
      console.error('Load data error:', error);
      toast.error('加载日程失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  // Reset form
  const resetForm = () => {
    setFormData({
      id: null,
      title: '',
      description: '',
      start_date: moment().format('YYYY-MM-DD'),
      start_time: '09:00',
      end_date: moment().format('YYYY-MM-DD'),
      end_time: '10:00',
      location: '',
      reminder_minutes: 15,
    });
  };

  const handleSelectSlot = ({ start, end }) => {
    resetForm();
    setFormData(prev => ({
      ...prev,
      start_date: moment(start).format('YYYY-MM-DD'),
      start_time: moment(start).format('HH:mm'),
      end_date: moment(end).format('YYYY-MM-DD'),
      end_time: moment(end).format('HH:mm'),
    }));
    setShowCreateModal(true);
  };

  const handleSelectEvent = (event) => {
    if (event.type === 'task') {
      // Navigate to focused task view (or just TaskList with filter if possible)
      // For now, simple navigation to TaskList
      navigate('/tasks');
      return;
    }

    const s = event.resource;
    const isSchedule = event.type === 'schedule' || event.type === 'reminder';

    // Parse start/end from the event object directly (Unified API style)
    const startDate = s.start_date || moment(event.start).format('YYYY-MM-DD');
    const startTime = s.start_time || moment(event.start).format('HH:mm');
    const endDate = s.end_date || moment(event.end).format('YYYY-MM-DD');
    const endTime = s.end_time || moment(event.end).format('HH:mm');

    setFormData({
      id: s.id,
      title: s.title, // Ensure title is mapped
      description: s.description || (event.type === 'announcement' ? '公告事件' : ''),
      start_date: startDate,
      start_time: startTime,
      end_date: endDate,
      end_time: endTime,
      location: s.location || '',
      reminder_minutes: s.reminder_minutes || 15,
      isReadOnly: !isSchedule // Mark as read-only if not a schedule/reminder
    });
    setShowCreateModal(true);
  };

  const handleDelete = async () => {
    if (!formData.id) return;
    if (confirm('确定要删除这个日程吗？')) {
      try {
        await schedulesAPI.delete(formData.id);
        toast.success('日程已删除');
        setShowCreateModal(false);
        loadSchedules();
      } catch (error) {
        toast.error('删除失败');
      }
    }
  };

  const handleCreateOrUpdate = async (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.start_date) {
      toast.error('请填写标题和日期');
      return;
    }

    const payload = { ...formData };

    try {
      if (formData.id) {
        await schedulesAPI.update(formData.id, payload);
        toast.success('日程已更新');
      } else {
        await schedulesAPI.create(payload);
        toast.success('日程创建成功');
      }
      setShowCreateModal(false);
      loadSchedules();
    } catch (error) {
      toast.error(error.response?.data?.error || (formData.id ? '更新失败' : '创建失败'));
    }
  };

  const eventStyleGetter = (event, start, end, isSelected) => {
    // Dynamic color from backend
    if (event.color) {
      return {
        style: {
          backgroundColor: event.color,
          borderRadius: '6px',
          opacity: 0.9,
          color: 'white',
          border: '0px',
          display: 'block'
        }
      };
    }

    return {
      style: {
        backgroundColor: '#10B981', // Fallback Emerald
        borderRadius: '6px',
        opacity: 0.8,
        color: 'white',
        border: '0px',
        display: 'block'
      }
    };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="日程安排"
        icon={<CalendarIcon size={20} />}
        gradient="from-green-500 via-emerald-500 to-teal-500"
        stats={[
          {
            label: '今日日程',
            value: events.filter(e => moment(e.start).isSame(moment(), 'day')).length,
            icon: Clock
          },
          {
            label: '本周',
            value: events.filter(e => moment(e.start).isSame(moment(), 'week')).length,
            icon: CalendarIcon
          },
          {
            label: '本月',
            value: events.filter(e => moment(e.start).isSame(moment(), 'month')).length,
            icon: CalendarIcon
          }
        ]}
        actions={
          <button
            onClick={() => { resetForm(); setShowCreateModal(true); }}
            className="inline-flex items-center px-3 py-1.5 bg-white text-green-600 rounded-lg hover:bg-white/90 transition-all shadow-sm text-sm font-medium border border-transparent"
          >
            <Plus size={16} className="mr-1.5" />
            新建日程
          </button>
        }
      />

      <div className="h-[calc(100vh-180px)] flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Calendar Component */}
        <div className="flex-1 p-4">
          <Calendar
            localizer={localizer}
            events={events}
            startAccessor="start"
            endAccessor="end"
            style={{ height: '100%' }}
            selectable
            onSelectSlot={handleSelectSlot}
            onSelectEvent={handleSelectEvent}
            eventPropGetter={eventStyleGetter}
            components={{
              toolbar: CustomToolbar
            }}
            messages={{
              week: '周',
              work_week: '工作周',
              day: '日',
              month: '月',
              previous: '上一个',
              next: '下一个',
              today: '今天',
              agenda: '日程',
              date: '日期',
              time: '时间',
              event: '事件',
              noEventsInRange: '此时间段无日程'
            }}
          />
        </div>

        {/* Create/Edit Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
              <div className="bg-gradient-to-r from-green-500 to-emerald-500 px-6 py-4 flex justify-between items-center">
                <h2 className="text-xl font-bold text-white">
                  {formData.id ? (formData.isReadOnly ? '日程详情' : '编辑日程') : '新建日程'}
                </h2>
                <button onClick={() => setShowCreateModal(false)} className="text-white/80 hover:text-white">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleCreateOrUpdate} className="p-6 space-y-5 overflow-y-auto">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">标题 *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className={`w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all ${formData.isReadOnly ? 'bg-gray-50 text-gray-500 cursor-not-allowed' : ''}`}
                    placeholder="日程标题"
                    autoFocus={!formData.isReadOnly}
                    readOnly={formData.isReadOnly}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">开始日期 *</label>
                    <input
                      type="date"
                      value={formData.start_date}
                      onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                      className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">开始时间</label>
                    <input
                      type="time"
                      value={formData.start_time}
                      onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                      className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">结束日期</label>
                    <input
                      type="date"
                      value={formData.end_date}
                      onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                      className={`w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all ${formData.isReadOnly ? 'bg-gray-50 text-gray-500 cursor-not-allowed' : ''}`}
                      readOnly={formData.isReadOnly}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">结束时间</label>
                    <input
                      type="time"
                      value={formData.end_time}
                      onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                      className={`w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all ${formData.isReadOnly ? 'bg-gray-50 text-gray-500 cursor-not-allowed' : ''}`}
                      readOnly={formData.isReadOnly}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">地点</label>
                  <div className="relative">
                    <MapPin size={18} className="absolute left-3 top-3 text-gray-400" />
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      className="w-full pl-10 pr-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all"
                      placeholder="会议室/地点（可选）"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">描述</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className={`w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all resize-none ${formData.isReadOnly ? 'bg-gray-50 text-gray-500 cursor-not-allowed' : ''}`}
                    rows={3}
                    placeholder="日程描述（可选）"
                    readOnly={formData.isReadOnly}
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  {formData.id && !formData.isReadOnly && (
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="mr-auto px-5 py-2.5 text-red-500 hover:bg-red-50 rounded-xl transition-colors font-medium"
                    >
                      删除
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium"
                  >
                    {formData.isReadOnly ? '关闭' : '取消'}
                  </button>
                  {!formData.isReadOnly && (
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl hover:shadow-lg hover:shadow-green-200 transition-all font-medium"
                    >
                      {formData.id ? '更新' : '创建'}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
