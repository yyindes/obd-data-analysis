import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    BarChart3, PieChart, TrendingUp, Download, Calendar, Filter,
    FileText, Table, LineChart, RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';

// 报表类型
const REPORT_TYPES = [
    { key: 'weekly', label: '周报', icon: Calendar, color: 'bg-blue-100 text-blue-600' },
    { key: 'monthly', label: '月报', icon: BarChart3, color: 'bg-green-100 text-green-600' },
    { key: 'quarterly', label: '季报', icon: PieChart, color: 'bg-purple-100 text-purple-600' },
    { key: 'yearly', label: '年报', icon: TrendingUp, color: 'bg-orange-100 text-orange-600' }
];

export default function ReportList() {
    const { user } = useAuth();
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [selectedType, setSelectedType] = useState('weekly');

    useEffect(() => {
        loadReports();
    }, [selectedType]);

    const loadReports = async () => {
        setLoading(true);
        try {
            // 模拟数据
            setReports([
                {
                    id: 1,
                    title: '2024年第3周工作周报',
                    type: 'weekly',
                    period: '2024-01-15 ~ 2024-01-21',
                    created_at: '2024-01-21',
                    status: 'completed',
                    summary: {
                        tasks_completed: 45,
                        new_documents: 12,
                        meetings_held: 8,
                        projects_updated: 5
                    }
                },
                {
                    id: 2,
                    title: '2024年第2周工作周报',
                    type: 'weekly',
                    period: '2024-01-08 ~ 2024-01-14',
                    created_at: '2024-01-14',
                    status: 'completed',
                    summary: {
                        tasks_completed: 38,
                        new_documents: 9,
                        meetings_held: 6,
                        projects_updated: 3
                    }
                },
                {
                    id: 3,
                    title: '2023年12月工作月报',
                    type: 'monthly',
                    period: '2023年12月',
                    created_at: '2024-01-02',
                    status: 'completed',
                    summary: {
                        tasks_completed: 156,
                        new_documents: 42,
                        meetings_held: 28,
                        projects_updated: 12
                    }
                }
            ].filter(r => selectedType === 'all' || r.type === selectedType));
        } catch (error) {
            toast.error('加载报表失败');
        } finally {
            setLoading(false);
        }
    };

    const handleGenerate = async () => {
        setGenerating(true);
        try {
            // 模拟生成
            await new Promise(resolve => setTimeout(resolve, 2000));
            toast.success('报表生成成功');
            loadReports();
        } catch (error) {
            toast.error('生成失败');
        } finally {
            setGenerating(false);
        }
    };

    const handleExport = (report, format) => {
        toast.success(`正在导出 ${format.toUpperCase()} 格式...`);
    };

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="relative bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
                            <BarChart3 size={32} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold">智能报表</h1>
                            <p className="text-white/80 mt-1">自动生成周报、月报、季报、年报</p>
                        </div>
                    </div>
                    <button
                        onClick={handleGenerate}
                        disabled={generating}
                        className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors disabled:opacity-50"
                    >
                        <RefreshCw size={18} className={generating ? 'animate-spin' : ''} />
                        <span>{generating ? '生成中...' : '生成报表'}</span>
                    </button>
                </div>
            </div>

            {/* 报表类型选择 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {REPORT_TYPES.map(type => (
                    <button
                        key={type.key}
                        onClick={() => setSelectedType(type.key)}
                        className={`bg-white rounded-xl border p-4 transition-all ${selectedType === type.key ? 'ring-2 ring-blue-500 border-blue-500' : 'hover:shadow-md'
                            }`}
                    >
                        <div className={`w-10 h-10 rounded-lg ${type.color} flex items-center justify-center mb-3`}>
                            <type.icon size={20} />
                        </div>
                        <div className="font-medium text-gray-900">{type.label}</div>
                    </button>
                ))}
            </div>

            {/* 报表列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
                </div>
            ) : (
                <div className="space-y-4">
                    {reports.map(report => (
                        <div key={report.id} className="bg-white rounded-xl border p-5 hover:shadow-md transition-all">
                            <div className="flex items-start justify-between">
                                <div>
                                    <div className="flex items-center gap-3">
                                        <h3 className="font-semibold text-gray-900">{report.title}</h3>
                                        <span className="px-2 py-0.5 bg-green-100 text-green-600 text-xs rounded-full">
                                            已生成
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-500 mt-1">统计周期: {report.period}</p>

                                    {/* 摘要数据 */}
                                    <div className="flex items-center gap-6 mt-4 text-sm">
                                        <div className="text-center">
                                            <div className="text-xl font-bold text-blue-600">{report.summary.tasks_completed}</div>
                                            <div className="text-gray-500">完成任务</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-xl font-bold text-green-600">{report.summary.new_documents}</div>
                                            <div className="text-gray-500">新增文档</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-xl font-bold text-purple-600">{report.summary.meetings_held}</div>
                                            <div className="text-gray-500">会议纪要</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-xl font-bold text-orange-600">{report.summary.projects_updated}</div>
                                            <div className="text-gray-500">项目更新</div>
                                        </div>
                                    </div>
                                </div>

                                {/* 导出按钮 */}
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleExport(report, 'pdf')}
                                        className="px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 text-sm flex items-center gap-1"
                                    >
                                        <Download size={14} />
                                        PDF
                                    </button>
                                    <button
                                        onClick={() => handleExport(report, 'excel')}
                                        className="px-3 py-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 text-sm flex items-center gap-1"
                                    >
                                        <Table size={14} />
                                        Excel
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}

                    {reports.length === 0 && (
                        <div className="text-center py-12 text-gray-500">
                            <BarChart3 size={48} className="mx-auto mb-4 text-gray-300" />
                            <p>暂无报表，点击"生成报表"创建</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
