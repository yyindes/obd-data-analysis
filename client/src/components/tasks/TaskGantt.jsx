/**
 * TaskGantt.jsx - 任务甘特图视图 (基于 Frappe Gantt)
 */

import { useEffect, useRef, useState } from 'react';
import Gantt from 'frappe-gantt';
import './frappe-gantt.css'; // Use local copy to bypass export restriction
import { tasksAPI } from '../../services/api';
import toast from 'react-hot-toast';

export default function TaskGantt({ tasks: propTasks, viewMode = 'Week', onTaskClick }) {
    const [tasks, setTasks] = useState(propTasks || []);
    const [loading, setLoading] = useState(!propTasks);
    // const [viewMode, setViewMode] = useState('Week'); // Managed by parent
    const ganttRef = useRef(null);
    const containerRef = useRef(null);

    useEffect(() => {
        if (!propTasks) {
            loadTasks();
        } else {
            setTasks(propTasks);
        }
    }, [propTasks]);

    useEffect(() => {
        if (tasks.length > 0 && containerRef.current) {
            initGantt();
        }
    }, [tasks, viewMode]);

    const loadTasks = async () => {
        try {
            setLoading(true);
            const res = await tasksAPI.getAll({ limit: 100 });
            setTasks(res.data?.data || []);
        } catch (error) {
            console.error('Failed to load tasks:', error);
            toast.error('加载任务失败');
        } finally {
            setLoading(false);
        }
    };

    const handleDateChange = async (task, start, end) => {
        // frappe-gantt returns Date objects
        const startDate = new Date(start).toISOString();
        const endDate = new Date(end).toISOString();

        try {
            await tasksAPI.update(task.id, {
                start_date: startDate,
                due_date: endDate
            });
            toast.success(`已更新: ${task.name} 排期`);
        } catch (error) {
            console.error('Update date error:', error);
            toast.error('更排期失败');
            // Revert changes if needed by ensuring next render fixes it
            loadTasks();
        }
    };

    const handleProgressChange = async (task, progress) => {
        try {
            await tasksAPI.updateProgress(task.id, progress, "Gantt图表直接拖动更新进度", []);
            toast.success(`已更新进度: ${progress}%`);
        } catch (error) {
            console.error('Update progress error:', error);
            toast.error('更新进度失败');
            // Revert
            loadTasks();
        }
    };

    const initGantt = () => {
        if (!containerRef.current) return;

        // 清空旧图表
        containerRef.current.innerHTML = '';

        // 转换数据格式
        const ganttTasks = tasks.map(t => ({
            id: t.id,
            name: t.title,
            start: t.start_date?.split('T')[0] || t.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
            end: t.due_date?.split('T')[0] || new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
            progress: t.progress || 0,
            dependencies: t.parent_id || '',
            custom_class: `gantt-task-${t.status || 'pending'}`
        }));

        if (ganttTasks.length === 0) return;

        console.log('[Gantt] Initializing with viewMode:', viewMode);

        try {
            ganttRef.current = new Gantt(containerRef.current, ganttTasks, {
                header_height: 50,
                column_width: viewMode === 'Day' ? 38 : viewMode === 'Week' ? 60 : 80,
                step: 24,
                view_modes: ['Day', 'Week', 'Month'],
                bar_height: 24,
                bar_corner_radius: 4,
                arrow_curve: 5,
                padding: 18,
                view_mode: viewMode,
                date_format: 'YYYY-MM-DD',
                language: 'zh',
                infinite_padding: false,
                custom_popup_html: (task) => {
                    return `
                        <div class="p-3 text-sm min-w-[200px]">
                            <div class="font-bold mb-1">${task.name}</div>
                            <div class="text-gray-500 text-xs mb-2">
                                ${task.start} - ${task.end}
                            </div>
                            <div class="flex items-center gap-2">
                                <div class="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                    <div class="h-full bg-blue-500" style="width: ${task.progress}%"></div>
                                </div>
                                <span class="text-xs font-medium">${task.progress}%</span>
                            </div>
                            <div class="text-xs text-gray-400 mt-1 italic">拖动条形图调整排期，拖动进度块调整进度</div>
                        </div>
                    `;
                },
                on_click: (task) => {
                    const originalTask = tasks.find(t => t.id === task.id);
                    if (originalTask && onTaskClick) {
                        onTaskClick(originalTask);
                    }
                },
                on_date_change: handleDateChange,
                on_progress_change: handleProgressChange
            });
        } catch (e) {
            console.error('Gantt init error:', e);
        }
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col h-[600px] relative z-0">
            {/* Gantt Container */}
            <div className="flex-1 overflow-hidden relative">
                {loading ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-500 border-t-transparent"></div>
                    </div>
                ) : tasks.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-gray-400">
                        暂无任务数据
                    </div>
                ) : (
                    <div className="h-full overflow-auto custom-scrollbar p-4">
                        <div ref={containerRef} id="gantt"></div>
                    </div>
                )}
            </div>

            {/* Custom Styles for Frappe Gantt */}
            <style jsx global>{`
                .gantt .bar-progress { fill: #3B82F6 !important; }
                .gantt .bar-label { fill: #4B5563 !important; }
                .gantt-task-pending .bar { fill: #9CA3AF !important; }
                .gantt-task-in_progress .bar { fill: #60A5FA !important; }
                .gantt-task-submitted .bar { fill: #FBBF24 !important; }
                .gantt-task-completed .bar { fill: #34D399 !important; }
                .gantt-task-cancelled .bar { fill: #F87171 !important; }
                
                .gantt-container {
                    height: 100%;
                    position: relative;
                    z-index: 1;
                }
                .popup-wrapper {
                    background: white;
                    border-radius: 8px;
                    box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
                    border: 1px solid #E5E7EB;
                    z-index: 10 !important;
                }
            `}</style>
        </div>
    );
}
