import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  ClipboardCheck, Clock, Calendar, LogIn, LogOut, RefreshCw,
  CheckCircle, XCircle, AlertTriangle, TrendingUp, BarChart3,
  Bot, Sparkles, ChevronLeft, ChevronRight, Sun, Moon,
  Timer, Coffee, Briefcase, Users
} from 'lucide-react';

export default function AttendanceList() {
  const { token, user } = useAuth();
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [todayRecord, setTodayRecord] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 获取当前时间
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 获取考勤记录
  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const startDate = `${selectedMonth.year}-${String(selectedMonth.month).padStart(2, '0')}-01`;
      const endDate = new Date(selectedMonth.year, selectedMonth.month, 0).toISOString().split('T')[0];
      
      const res = await api.get(`/hr/attendance?start_date=${startDate}&end_date=${endDate}`);
      if (res.data.success) {
        setRecords(res.data.data);
        // 查找今日记录
        const today = new Date().toISOString().split('T')[0];
        setTodayRecord(res.data.data.find(r => r.date === today) || null);
      }
    } catch (error) {
      console.error('获取考勤记录失败:', error);
    } finally {
      setLoading(false);
    }
  }, [token, selectedMonth]);

  // 获取考勤统计
  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get(`/hr/attendance/stats?year=${selectedMonth.year}&month=${selectedMonth.month}`);
      if (res.data.success) {
        setStats(res.data.data);
      }
    } catch (error) {
      console.error('获取考勤统计失败:', error);
    }
  }, [token, selectedMonth]);

  useEffect(() => {
    fetchRecords();
    fetchStats();
  }, [fetchRecords, fetchStats]);

  // 打卡
  const handleCheck = async (type) => {
    setChecking(true);
    try {
      const res = await api.post('/hr/attendance/check', { type });
      if (res.data.success) {
        alert(res.data.message);
        fetchRecords();
      }
    } catch (error) {
      console.error('打卡失败:', error);
      alert('打卡失败: ' + (error.response?.data?.message || error.message));
    } finally {
      setChecking(false);
    }
  };

  // 月份切换
  const changeMonth = (delta) => {
    setSelectedMonth(prev => {
      let newMonth = prev.month + delta;
      let newYear = prev.year;
      if (newMonth > 12) {
        newMonth = 1;
        newYear++;
      } else if (newMonth < 1) {
        newMonth = 12;
        newYear--;
      }
      return { year: newYear, month: newMonth };
    });
  };

  // 状态标签
  const StatusBadge = ({ status }) => {
    const styles = {
      normal: { bg: 'bg-green-100', text: 'text-green-700', icon: CheckCircle },
      late: { bg: 'bg-yellow-100', text: 'text-yellow-700', icon: AlertTriangle },
      early: { bg: 'bg-orange-100', text: 'text-orange-700', icon: Clock },
      absent: { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle }
    };
    const labels = { normal: '正常', late: '迟到', early: '早退', absent: '缺勤' };
    const style = styles[status] || styles.normal;
    const Icon = style.icon;
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
        <Icon size={12} />
        {labels[status] || '正常'}
      </span>
    );
  };

  // 格式化时间
  const formatTime = (isoString) => {
    if (!isoString) return '-';
    return new Date(isoString).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  // 判断是否工作日
  const isWeekday = (dateStr) => {
    const day = new Date(dateStr).getDay();
    return day !== 0 && day !== 6;
  };

  // 生成日历视图
  const generateCalendar = () => {
    const year = selectedMonth.year;
    const month = selectedMonth.month;
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const daysInMonth = lastDay.getDate();
    const startWeekday = firstDay.getDay();
    
    const days = [];
    // 填充前面的空白
    for (let i = 0; i < startWeekday; i++) {
      days.push(null);
    }
    // 填充日期
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const record = records.find(r => r.date === dateStr);
      days.push({ day: i, date: dateStr, record });
    }
    return days;
  };

  const calendarDays = generateCalendar();
  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl shadow-lg">
            <ClipboardCheck className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">考勤管理</h1>
            <p className="text-gray-500 text-sm">打卡签到、考勤记录查询</p>
          </div>
        </div>
      </div>

      {/* 打卡区域 */}
      <div className="bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-blue-100 mb-1">当前时间</p>
            <p className="text-4xl font-bold tracking-wider mb-2">
              {currentTime.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
            <p className="text-blue-200">
              {currentTime.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
            </p>
          </div>
          
          <div className="flex items-center gap-4">
            {/* 今日状态 */}
            <div className="text-center px-6 border-r border-white/20">
              <p className="text-blue-200 text-sm mb-1">今日上班</p>
              <p className="text-xl font-semibold">
                {todayRecord?.check_in_time ? formatTime(todayRecord.check_in_time) : '--:--'}
              </p>
              {todayRecord?.check_in_status && todayRecord.check_in_status !== 'normal' && (
                <span className="text-xs bg-yellow-400/20 px-2 py-0.5 rounded-full">
                  {todayRecord.check_in_status === 'late' ? '迟到' : ''}
                </span>
              )}
            </div>
            <div className="text-center px-6">
              <p className="text-blue-200 text-sm mb-1">今日下班</p>
              <p className="text-xl font-semibold">
                {todayRecord?.check_out_time ? formatTime(todayRecord.check_out_time) : '--:--'}
              </p>
              {todayRecord?.check_out_status && todayRecord.check_out_status !== 'normal' && (
                <span className="text-xs bg-orange-400/20 px-2 py-0.5 rounded-full">
                  {todayRecord.check_out_status === 'early' ? '早退' : ''}
                </span>
              )}
            </div>
            
            {/* 打卡按钮 */}
            <div className="flex gap-3 ml-4">
              <button
                onClick={() => handleCheck('in')}
                disabled={checking || todayRecord?.check_in_time}
                className="flex flex-col items-center gap-1 px-6 py-4 bg-white/20 hover:bg-white/30 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <LogIn size={24} />
                <span className="text-sm font-medium">上班打卡</span>
              </button>
              <button
                onClick={() => handleCheck('out')}
                disabled={checking || !todayRecord?.check_in_time || todayRecord?.check_out_time}
                className="flex flex-col items-center gap-1 px-6 py-4 bg-white/20 hover:bg-white/30 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <LogOut size={24} />
                <span className="text-sm font-medium">下班打卡</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 统计卡片 */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 shadow-sm border">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="text-green-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-gray-500">正常出勤</p>
                <p className="text-2xl font-bold text-gray-800">{stats.normal_days || 0}<span className="text-sm font-normal text-gray-400">天</span></p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <AlertTriangle className="text-yellow-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-gray-500">迟到次数</p>
                <p className="text-2xl font-bold text-gray-800">{stats.late_days || 0}<span className="text-sm font-normal text-gray-400">次</span></p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Clock className="text-orange-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-gray-500">早退次数</p>
                <p className="text-2xl font-bold text-gray-800">{stats.early_days || 0}<span className="text-sm font-normal text-gray-400">次</span></p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Timer className="text-blue-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-gray-500">累计工时</p>
                <p className="text-2xl font-bold text-gray-800">{parseFloat(stats.total_work_hours || 0).toFixed(1)}<span className="text-sm font-normal text-gray-400">小时</span></p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 日历视图 */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            <Calendar size={20} className="text-blue-500" />
            考勤日历
          </h3>
          <div className="flex items-center gap-4">
            <button
              onClick={() => changeMonth(-1)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <span className="text-lg font-medium w-32 text-center">
              {selectedMonth.year}年{selectedMonth.month}月
            </span>
            <button
              onClick={() => changeMonth(1)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronRight size={20} />
            </button>
            <button
              onClick={() => { fetchRecords(); fetchStats(); }}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* 星期标题 */}
        <div className="grid grid-cols-7 gap-2 mb-2">
          {['日', '一', '二', '三', '四', '五', '六'].map((d, i) => (
            <div key={d} className={`text-center py-2 text-sm font-medium ${i === 0 || i === 6 ? 'text-gray-400' : 'text-gray-600'}`}>
              {d}
            </div>
          ))}
        </div>

        {/* 日历格子 */}
        <div className="grid grid-cols-7 gap-2">
          {calendarDays.map((item, index) => {
            if (!item) {
              return <div key={`empty-${index}`} className="aspect-square"></div>;
            }
            const isToday = item.date === today;
            const isWeekend = !isWeekday(item.date);
            const hasCheckedIn = item.record?.check_in_time;
            const hasCheckedOut = item.record?.check_out_time;
            const hasIssue = item.record?.check_in_status === 'late' || item.record?.check_out_status === 'early';
            
            return (
              <div
                key={item.date}
                className={`
                  aspect-square p-2 rounded-xl border transition-all cursor-pointer hover:shadow-md
                  ${isToday ? 'ring-2 ring-blue-500 bg-blue-50 border-blue-200' : 'border-gray-100 hover:border-gray-200'}
                  ${isWeekend && !isToday ? 'bg-gray-50' : 'bg-white'}
                `}
              >
                <div className="h-full flex flex-col">
                  <span className={`text-sm font-medium ${isToday ? 'text-blue-600' : isWeekend ? 'text-gray-400' : 'text-gray-700'}`}>
                    {item.day}
                  </span>
                  {item.record && (
                    <div className="flex-1 flex flex-col justify-center items-center gap-1">
                      {hasCheckedIn && (
                        <div className="flex items-center gap-1">
                          <LogIn size={12} className={item.record.check_in_status === 'late' ? 'text-yellow-500' : 'text-green-500'} />
                          <span className="text-xs text-gray-500">{formatTime(item.record.check_in_time)}</span>
                        </div>
                      )}
                      {hasCheckedOut && (
                        <div className="flex items-center gap-1">
                          <LogOut size={12} className={item.record.check_out_status === 'early' ? 'text-orange-500' : 'text-blue-500'} />
                          <span className="text-xs text-gray-500">{formatTime(item.record.check_out_time)}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 图例 */}
        <div className="flex items-center justify-center gap-6 mt-6 pt-4 border-t">
          <div className="flex items-center gap-2">
            <LogIn size={14} className="text-green-500" />
            <span className="text-sm text-gray-500">正常上班</span>
          </div>
          <div className="flex items-center gap-2">
            <LogIn size={14} className="text-yellow-500" />
            <span className="text-sm text-gray-500">迟到</span>
          </div>
          <div className="flex items-center gap-2">
            <LogOut size={14} className="text-blue-500" />
            <span className="text-sm text-gray-500">正常下班</span>
          </div>
          <div className="flex items-center gap-2">
            <LogOut size={14} className="text-orange-500" />
            <span className="text-sm text-gray-500">早退</span>
          </div>
        </div>
      </div>
    </div>
  );
}
