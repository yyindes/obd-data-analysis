import { useState } from 'react';
import {
    DndContext,
    closestCorners,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragOverlay,
    defaultDropAnimationSideEffects
} from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CheckCircle, Clock, Zap, User, Calendar, Tag, MoreHorizontal } from 'lucide-react';
import toast from 'react-hot-toast';

const priorityConfig = {
    high: { label: 'High', color: 'bg-red-50 text-red-600 ring-1 ring-red-100', icon: '🔴' },
    medium: { label: 'Medium', color: 'bg-orange-50 text-orange-600 ring-1 ring-orange-100', icon: '🟠' },
    low: { label: 'Low', color: 'bg-blue-50 text-blue-600 ring-1 ring-blue-100', icon: '🔵' },
    urgent: { label: 'Urgent', color: 'bg-purple-50 text-purple-600 ring-1 ring-purple-100', icon: '🟣' }
};

const statusColumns = [
    { id: 'pending', title: '待开始', icon: Clock, color: 'text-gray-500', bg: 'bg-gray-100' },
    { id: 'in_progress', title: '进行中', icon: Zap, color: 'text-blue-500', bg: 'bg-blue-100' },
    { id: 'completed', title: '已完成', icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-100' }
];

// 可排序的任务卡片组件
function SortableItem({ task, onClick }) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id: task.id, data: { type: 'Task', task } });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            onClick={() => onClick(task)}
            className="group bg-white p-4 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all duration-200 cursor-grab active:cursor-grabbing mb-3 relative overflow-hidden"
        >
            {/* Priority Stripe */}
            <div className={`absolute top-0 bottom-0 left-0 w-1 ${priorityConfig[task.priority]?.color.replace('bg-', 'bg-').split(' ')[0].replace('50', '500')} opacity-80`}></div>

            <div className="pl-3">
                <div className="flex justify-between items-start mb-2">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${priorityConfig[task.priority]?.color}`}>
                        {priorityConfig[task.priority]?.label}
                    </span>
                    {task.subtasks?.length > 0 && (
                        <div className="flex items-center gap-1 text-[10px] text-gray-400 bg-gray-50 px-1.5 py-0.5 rounded-full">
                            <span className={task.subtasks.every(s => s.status === 'completed') ? 'text-green-500 font-bold' : ''}>
                                {task.subtasks.filter(s => s.status === 'completed').length}
                            </span>
                            <span>/</span>
                            <span>{task.subtasks.length}</span>
                        </div>
                    )}
                </div>

                <h4 className="font-bold text-gray-800 mb-3 text-sm leading-snug line-clamp-2 group-hover:text-blue-600 transition-colors">
                    {task.title}
                </h4>

                <div className="flex items-center justify-between pt-3 border-t border-gray-50/50">
                    <div className="flex items-center gap-2">
                        {task.assignee_id ? (
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-gray-50 border border-gray-100">
                                <div className="w-4 h-4 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-[8px] text-white font-bold">
                                    {task.assignee_name?.[0] || 'U'}
                                </div>
                                <span className="text-[10px] text-gray-600 font-medium truncate max-w-[60px]">
                                    {task.assignee_name}
                                </span>
                            </div>
                        ) : (
                            <span className="text-[10px] text-gray-400 bg-gray-50 px-2 py-1 rounded-full border border-dashed border-gray-200">
                                Unassigned
                            </span>
                        )}
                    </div>

                    {task.due_date && (
                        <div className={`flex items-center gap-1 text-[10px] font-medium ${new Date(task.due_date) < new Date() ? 'text-red-500 bg-red-50 px-1.5 py-0.5 rounded' : 'text-gray-400'}`}>
                            <Calendar size={10} />
                            <span>{new Date(task.due_date).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })}</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// 列组件
function Column({ id, title, tasks, icon: Icon, color, bg, onTaskClick }) {
    const { setNodeRef } = useSortable({ id: id, data: { type: 'Column' } });

    return (
        <div ref={setNodeRef} className="flex-1 min-w-[300px] flex flex-col h-full bg-gray-50/50 rounded-2xl border border-gray-200/60 shadow-inner">
            {/* Glassy Header */}
            <div className="p-4 bg-white/60 backdrop-blur-sm border-b border-gray-100 rounded-t-2xl sticky top-0 z-10">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-xl ${bg} ${color} shadow-sm`}>
                            <Icon size={18} />
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-800 text-sm">{title}</h3>
                            <p className="text-[10px] text-gray-400 font-medium mt-0.5">
                                {tasks.length} TASKS
                            </p>
                        </div>
                    </div>
                    <button className="text-gray-300 hover:text-gray-600 transition-colors p-1 hover:bg-gray-100 rounded-lg">
                        <MoreHorizontal size={16} />
                    </button>
                </div>
            </div>

            {/* Scrollable Task Area */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
                <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
                    {tasks.map(task => (
                        <SortableItem key={task.id} task={task} onClick={onTaskClick} />
                    ))}
                </SortableContext>

                {tasks.length === 0 && (
                    <div className="h-32 border-2 border-dashed border-gray-200/50 rounded-2xl flex flex-col items-center justify-center text-gray-400 gap-2 bg-gray-50/30">
                        <div className={`p-2 rounded-full ${bg} opacity-50`}>
                            <Icon size={16} className={color} />
                        </div>
                        <span className="text-xs font-medium opacity-70">No Tasks</span>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function TaskBoard({ tasks, onTaskUpdate, onTaskClick }) {
    const [activeId, setActiveId] = useState(null);
    const [activeTask, setActiveTask] = useState(null);

    const sensors = useSensors(
        useSensor(PointerSensor, { // More compatible than PointerSensor for touch/mouse
            activationConstraint: { distance: 5 } // Smoother start
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleDragStart = (event) => {
        const { active } = event;
        setActiveId(active.id);
        setActiveTask(active.data.current?.task);
    };

    const handleDragEnd = async (event) => {
        const { active, over } = event;
        setActiveId(null);
        setActiveTask(null);

        if (!over) return;

        const activeId = active.id;
        const overId = over.id;
        const activeTask = tasks.find(t => t.id === activeId);

        let overContainerId = null;
        // Check if over is a column
        if (statusColumns.find(col => col.id === overId)) {
            overContainerId = overId;
        } else {
            // If over is a task, find its status
            const overTask = tasks.find(t => t.id === overId);
            if (overTask) {
                overContainerId = overTask.status;
            }
        }

        if (activeTask && overContainerId && activeTask.status !== overContainerId) {
            // 禁止通过拖拽标记为已完成
            if (overContainerId === 'completed') {
                toast.error('任务需通过详情页更新进度至100%来完成', {
                    icon: 'ℹ️',
                    duration: 4000
                });
                return;
            }
            try {
                // Optimistic UI update could be handled here if tasks state was local
                // But we rely on parent update
                await onTaskUpdate(activeTask.id, overContainerId);
            } catch (e) {
                console.error('Update status failed', e);
            }
        }
    };

    const dropAnimation = {
        sideEffects: defaultDropAnimationSideEffects({
            styles: {
                active: {
                    opacity: '0.4',
                },
            },
        }),
    };

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
        >
            <div className="flex gap-6 h-full overflow-x-auto pb-2 px-2">
                {statusColumns.map(col => (
                    <Column
                        key={col.id}
                        id={col.id}
                        title={col.title}
                        icon={col.icon}
                        color={col.color}
                        bg={col.bg}
                        tasks={tasks.filter(t => t.status === col.id)}
                        onTaskClick={onTaskClick}
                    />
                ))}
            </div>

            <DragOverlay dropAnimation={dropAnimation}>
                {activeTask ? (
                    <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-2xl w-[300px] rotate-2 cursor-grabbing ring-4 ring-blue-500/10 scale-105">
                        <div className={`absolute top-0 bottom-0 left-0 w-1 ${priorityConfig[activeTask.priority]?.color.replace('bg-', 'bg-').split(' ')[0].replace('50', '500')} opacity-80 rounded-l-2xl`}></div>
                        <div className="pl-3">
                            <div className="flex justify-between items-start mb-2">
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${priorityConfig[activeTask.priority]?.color}`}>
                                    {priorityConfig[activeTask.priority]?.label}
                                </span>
                            </div>
                            <h4 className="font-bold text-gray-800 mb-3 text-sm">{activeTask.title}</h4>
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                                <User size={12} />
                                <span>{activeTask.assignee_name || 'Unassigned'}</span>
                            </div>
                        </div>
                    </div>
                ) : null}
            </DragOverlay>
        </DndContext>
    );
}
