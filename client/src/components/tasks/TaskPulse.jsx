import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import {
    Activity,
    CheckCircle2,
    Clock,
    AlertCircle,
    ArrowRight,
    ClipboardList,
    Target
} from 'lucide-react';

const TaskPulse = () => {
    const [pulseData, setPulseData] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        fetchPulse();
    }, []);

    const fetchPulse = async () => {
        try {
            const res = await api.get('/dashboard/pulse');
            setPulseData(res.data.data || []);
        } catch (error) {
            console.error('Pulse fetch error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleItemClick = (item) => {
        if (item.source === 'workflow') {
            navigate(`/workflow/${item.id}`);
        } else if (item.source === 'project') {
            navigate(`/projects/${item.id}`);
        } else {
            // task or collaboration
            navigate(`/tasks/${item.id}`);
        }
    };

    if (loading) return <div className="p-4 text-gray-500">Loading collaboration pulse...</div>;

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden h-full flex flex-col">
            <div className="p-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-blue-500" />
                    协作脉动
                </h3>
                <span className="text-xs text-gray-500">实时同步项目、任务与审批状态</span>
            </div>

            <div className="divide-y divide-gray-100 flex-1 overflow-y-auto">
                {pulseData.length === 0 ? (
                    <div className="p-8 text-center text-gray-400 italic">暂无活跃的协作流程</div>
                ) : (
                    pulseData.slice(0, 4).map((item) => (
                        <div key={item.id} className="p-4 hover:bg-gray-50 transition-colors">
                            <div className="flex items-start gap-3">
                                <div className={`mt-1 p-2 rounded-lg ${item.source === 'project' ? 'bg-indigo-50 text-indigo-600' :
                                    item.source === 'workflow' ? 'bg-amber-50 text-amber-600' :
                                        item.source === 'collaboration' ? 'bg-green-50 text-green-600' :
                                            'bg-blue-50 text-blue-600'
                                    }`}>
                                    {item.source === 'project' ? <Target className="w-4 h-4" /> :
                                        item.source === 'workflow' ? <ClipboardList className="w-4 h-4" /> :
                                            item.source === 'collaboration' ? <CheckCircle2 className="w-4 h-4" /> :
                                                <Clock className="w-4 h-4" />}
                                </div>

                                <div className="flex-1">
                                    <div className="flex justify-between items-start">
                                        <h4
                                            className="font-medium text-gray-900 leading-tight cursor-pointer hover:text-blue-600 transition-colors"
                                            onClick={() => handleItemClick(item)}
                                        >
                                            {item.title}
                                        </h4>
                                        <span className={`text-xs px-2 py-0.5 rounded-full ${item.status === 'completed' ? 'bg-green-100 text-green-700' :
                                            item.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                                                'bg-gray-100 text-gray-600'
                                            }`}>
                                            {item.status === 'completed' ? '已完成' :
                                                item.status === 'in_progress' ? '进行中' : '待处理'}
                                        </span>
                                    </div>

                                    <div className="mt-2 flex items-center gap-4 text-xs text-gray-500">
                                        <span className="flex items-center gap-1">
                                            <Target className="w-3 h-3" />
                                            {item.source === 'project' ? '项目任务' :
                                                item.source === 'workflow' ? '待办/审批' :
                                                    item.source === 'collaboration' ? '协办任务' : '个人任务'}
                                        </span>
                                        {item.due_date && (
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-3 h-3" />
                                                {new Date(item.due_date).toLocaleDateString()}
                                            </span>
                                        )}
                                    </div>

                                    {/* Flow Visualization (Simplified Pulse) */}
                                    <div className="mt-3 flex items-center gap-2">
                                        <div className="h-1.5 flex-1 bg-gray-100 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full transition-all duration-500 ${item.status === 'completed' ? 'bg-green-500' :
                                                    item.status === 'in_progress' ? 'bg-blue-500' :
                                                        item.is_overdue ? 'bg-red-500' : 'bg-amber-500'
                                                    }`}
                                                style={{ width: `${item.progress || (item.status === 'completed' ? 100 : 30)}%` }}
                                            />
                                        </div>
                                        <span className="text-[10px] text-gray-400 font-medium whitespace-nowrap">
                                            {item.progress || (item.status === 'completed' ? 100 : 30)}%
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

        </div>
    );
};

export default TaskPulse;
