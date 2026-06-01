import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, CheckCircle } from 'lucide-react';

export default function TaskCalendar({ tasks, onTaskClick }) {
    const [currentDate, setCurrentDate] = useState(new Date());

    // Helper to get days in month
    const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();

    // Helper to get day of week for first day (0-6, Sun-Sat)
    const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);

    // Generate calendar grid array
    const days = [];
    // Padding for previous month
    for (let i = 0; i < firstDay; i++) {
        days.push(null);
    }
    // Days of current month
    for (let i = 1; i <= daysInMonth; i++) {
        days.push(new Date(year, month, i));
    }

    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
    const goToToday = () => setCurrentDate(new Date());

    const getTasksForDate = (date) => {
        if (!date) return [];
        return tasks.filter(task => {
            if (!task.due_date) return false;
            const d = new Date(task.due_date);
            return d.getDate() === date.getDate() &&
                d.getMonth() === date.getMonth() &&
                d.getFullYear() === date.getFullYear();
        });
    };

    const isToday = (date) => {
        if (!date) return false;
        const today = new Date();
        return date.getDate() === today.getDate() &&
            date.getMonth() === today.getMonth() &&
            today.getFullYear() === date.getFullYear();
    };

    const priorityColors = {
        high: 'bg-red-100 text-red-700 border-red-200',
        medium: 'bg-orange-100 text-orange-700 border-orange-200',
        low: 'bg-blue-50 text-blue-700 border-blue-100'
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 flex flex-col h-[calc(100vh-240px)]">
            {/* Header */}
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <h2 className="text-lg font-bold text-gray-800 flex items-center">
                        {year}年 {month + 1}月
                    </h2>
                    <div className="flex items-center bg-gray-50 rounded-lg p-1">
                        <button onClick={prevMonth} className="p-1 hover:bg-white hover:shadow-sm rounded transition-all">
                            <ChevronLeft size={18} className="text-gray-600" />
                        </button>
                        <button onClick={goToToday} className="px-3 text-sm font-medium text-gray-600 hover:text-purple-600">
                            今天
                        </button>
                        <button onClick={nextMonth} className="p-1 hover:bg-white hover:shadow-sm rounded transition-all">
                            <ChevronRight size={18} className="text-gray-600" />
                        </button>
                    </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                        <span className="w-2 h-2 bg-red-100 border border-red-200 rounded-full"></span> 高优
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="w-2 h-2 bg-orange-100 border border-orange-200 rounded-full"></span> 中优
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="w-2 h-2 bg-blue-50 border border-blue-100 rounded-full"></span> 低优
                    </div>
                </div>
            </div>

            {/* Week Header */}
            <div className="grid grid-cols-7 border-b border-gray-100">
                {['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map(day => (
                    <div key={day} className="py-2 text-center text-sm font-medium text-gray-500 bg-gray-50">
                        {day}
                    </div>
                ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 flex-1 auto-rows-fr overflow-y-auto">
                {days.map((date, index) => {
                    const dayTasks = getTasksForDate(date);

                    return (
                        <div
                            key={index}
                            className={`min-h-[100px] border-b border-r border-gray-50 p-2 transition-colors ${!date ? 'bg-gray-50/30' :
                                    isToday(date) ? 'bg-purple-50/30' : 'hover:bg-gray-50'
                                }`}
                        >
                            {date && (
                                <>
                                    <div className={`text-sm font-medium mb-1 flex justify-between items-center ${isToday(date) ? 'text-purple-600' : 'text-gray-700'
                                        }`}>
                                        <span className={`w-7 h-7 flex items-center justify-center rounded-full ${isToday(date) ? 'bg-purple-600 text-white shadow-sm' : ''
                                            }`}>
                                            {date.getDate()}
                                        </span>
                                        {dayTasks.length > 0 && (
                                            <span className="text-xs text-gray-400 font-normal">
                                                {dayTasks.length} 个任务
                                            </span>
                                        )}
                                    </div>

                                    <div className="space-y-1 overflow-y-auto max-h-[80px] custom-scrollbar">
                                        {dayTasks.map(task => (
                                            <button
                                                key={task.id}
                                                onClick={() => onTaskClick(task)}
                                                className={`w-full text-left px-1.5 py-1 rounded text-xs border truncate transition-all flex items-center gap-1 ${task.status === 'completed'
                                                        ? 'bg-gray-100 text-gray-400 border-gray-200 line-through'
                                                        : priorityColors[task.priority] || priorityColors.low
                                                    }`}
                                            >
                                                {task.status === 'completed' && <CheckCircle size={10} />}
                                                <span className="truncate">{task.title}</span>
                                            </button>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
