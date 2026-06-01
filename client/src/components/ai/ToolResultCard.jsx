import { Link } from 'react-router-dom';
import {
    Calendar, CheckSquare, Sparkles, Bell, Clock, AlertTriangle,
    ChevronRight, Users, Check, Package, Wrench, BarChart3, TrendingUp
} from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import ReportChartCard from './ReportChartCard';

/**
 * 工具调用结果展示组件
 */
// 指标名称映射
const METRIC_NAMES = {
    vehicleCount: '机动车保有量',
    carCount: '汽车保有量',
    nevCount: '新能源汽车',
    nevRatio: '新能源占比',
    dieselTruckCount: '柴油货车',
    oldDieselTruckCount: '老旧柴油货车',
    natGasTruckCount: '燃气货车',
    oldCarCount: '老旧车辆',
    checkCount: '检测总量',
    exceedCount: '超标数量',
    exceedRatio: '超标率',
    firstCheckPassRatio: '初检合格率',
    roadCheckCount: '路检路查',
    remoteMonitorCount: '遥感监测',
    blackSmokeCount: '黑烟车抓拍',
    penaltyAmount: '处罚金额',
    nonRoadMachineryCount: '非道路机械',
    inspectionCount: '监督抽测',
    period: '期数',
    totalPeriod: '总期数'
};

/**
 * 工具调用结果展示组件
 */
const ToolResultCard = ({ toolCall }) => {
    const { tool, result } = toolCall || {};

    // 如果没有 result 对象，说明数据结构不完整
    if (!result) {
        return null; // 不显示任何错误卡片
    }

    // 更宽容的成功判断：如果 success 明确为 false 才显示失败
    // 有 data 或者没有明确失败标记的都认为是成功
    const isSuccess = result?.success !== false && (result?.success === true || result?.data !== undefined || result?.message);

    if (!isSuccess) {
        return (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-3">
                <div className="flex items-center gap-2 text-red-600">
                    <AlertTriangle size={16} />
                    <span className="font-medium">操作失败</span>
                </div>
                <p className="text-red-600 text-sm mt-1">{result?.message || '未知错误'}</p>
            </div>
        );
    }

    // 根据不同工具类型展示不同的卡片
    switch (tool) {
        case 'get_today_schedules':
        case 'search_schedules':
            return (
                <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-blue-600">
                            <Calendar size={18} />
                            <span className="font-semibold">日程安排</span>
                            <span className="text-xs bg-blue-100 px-2 py-0.5 rounded-full">{result.data?.length || 0} 项</span>
                        </div>
                        <Link
                            to="/schedules"
                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>查看日历</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    {result.data?.length > 0 ? (
                        <div className="space-y-2">
                            {result.data.map((item, idx) => (
                                <div key={idx} className="bg-white rounded-lg p-3 shadow-sm border border-blue-100">
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-gray-800">{item.title}</span>
                                        <span className={`text-xs px-2 py-0.5 rounded-full ${item.type === 'meeting' ? 'bg-blue-100 text-blue-600' :
                                            item.type === 'task' ? 'bg-green-100 text-green-600' :
                                                item.type === 'reminder' ? 'bg-yellow-100 text-yellow-600' :
                                                    'bg-gray-100 text-gray-600'
                                            }`}>{item.type === 'meeting' ? '会议' : item.type === 'task' ? '任务' : item.type === 'reminder' ? '提醒' : item.type || '其他'}</span>
                                    </div>
                                    {item.start_time && (
                                        <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                                            <Clock size={12} />
                                            <span>{item.start_time?.substring(11, 16) || ''} - {item.end_time?.substring(11, 16) || ''}</span>
                                            {item.location && <span className="ml-2">📍 {item.location}</span>}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-sm">暂无日程安排</p>
                    )}
                </div>
            );

        case 'get_my_tasks':
            return (
                <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-green-600">
                            <CheckSquare size={18} />
                            <span className="font-semibold">任务列表</span>
                            <span className="text-xs bg-green-100 px-2 py-0.5 rounded-full">{result.data?.length || 0} 项</span>
                        </div>
                        <Link
                            to="/tasks"
                            className="flex items-center gap-1 text-xs text-green-600 hover:text-green-800 hover:bg-green-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>查看全部</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    {result.data?.length > 0 ? (
                        <div className="space-y-2">
                            {result.data.map((item, idx) => (
                                <div key={idx} className="bg-white rounded-lg p-3 shadow-sm border border-green-100">
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-gray-800">{item.title}</span>
                                        <span className={`text-xs px-2 py-0.5 rounded-full ${item.status === 'completed' ? 'bg-green-100 text-green-600' :
                                            item.status === 'in_progress' ? 'bg-blue-100 text-blue-600' :
                                                item.status === 'pending' ? 'bg-yellow-100 text-yellow-600' :
                                                    'bg-gray-100 text-gray-600'
                                            }`}>
                                            {item.status === 'completed' ? '已完成' :
                                                item.status === 'in_progress' ? '进行中' :
                                                    item.status === 'pending' ? '待处理' : item.status}
                                        </span>
                                    </div>
                                    {item.due_date && (
                                        <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                                            <Clock size={12} />
                                            <span>截止: {item.due_date}</span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-sm">暂无任务</p>
                    )}
                </div>
            );

        case 'get_announcements':
            return (
                <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-purple-600">
                            <Bell size={18} />
                            <span className="font-semibold">公告通知</span>
                            <span className="text-xs bg-purple-100 px-2 py-0.5 rounded-full">{result.data?.length || 0} 条</span>
                        </div>
                        <Link
                            to="/announcements"
                            className="flex items-center gap-1 text-xs text-purple-600 hover:text-purple-800 hover:bg-purple-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>查看全部</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    {result.data?.length > 0 ? (
                        <div className="space-y-2">
                            {result.data.map((item, idx) => (
                                <div key={idx} className="bg-white rounded-lg p-3 shadow-sm border border-purple-100">
                                    <div className="flex items-center gap-2">
                                        {item.is_top === 1 && <span className="text-red-500">📌</span>}
                                        <span className="font-medium text-gray-800">{item.title}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                        <span>👤 {item.publisher}</span>
                                        {item.department && <span>🏢 {item.department}</span>}
                                        <span>📅 {item.created_at?.substring(0, 10)}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-sm">暂无公告</p>
                    )}
                </div>
            );

        case 'search_documents':
            return (
                <div className="bg-gradient-to-r from-slate-50 to-indigo-50 border border-slate-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center gap-2 text-indigo-600 mb-3">
                        <BookOpen size={18} />
                        <span className="font-semibold">知识库搜索</span>
                        <span className="text-xs bg-indigo-100 px-2 py-0.5 rounded-full">{result.items?.length || 0} 篇</span>
                    </div>
                    {result.items && result.items.length > 0 ? (
                        <div className="space-y-3">
                            {result.items.map((doc, idx) => (
                                <div key={idx} className="bg-white rounded-lg p-3 shadow-sm border border-slate-100 transition-all hover:shadow-md">
                                    <div className="flex justify-between items-start mb-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-gray-800 text-sm hover:text-indigo-600 cursor-pointer">{doc.title}</span>
                                            {doc.category && <span className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-500">{doc.category}</span>}
                                        </div>
                                        {doc.relevance && (
                                            <span className={`text-[10px] px-1.5 py-0.5 rounded ${doc.relevance > 0.8 ? 'bg-green-100 text-green-700' :
                                                    doc.relevance > 0.6 ? 'bg-yellow-100 text-yellow-700' :
                                                        'bg-gray-100 text-gray-500'
                                                }`}>
                                                {Math.round(doc.relevance * 100)}% 相关
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-600 line-clamp-3 leading-relaxed bg-gray-50 p-2 rounded">
                                        {doc.content}
                                    </p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-sm">未找到相关文档</p>
                    )}
                </div>
            );

        case 'get_work_summary':
            const data = result.data || {};
            return (
                <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-indigo-600">
                            <Sparkles size={18} />
                            <span className="font-semibold">工作概览</span>
                        </div>
                        <Link
                            to="/schedules"
                            className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 hover:bg-indigo-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>查看日历</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                        <div className="bg-white rounded-lg p-3 text-center shadow-sm">
                            <div className="text-2xl font-bold text-blue-600">{data.today_schedules || 0}</div>
                            <div className="text-xs text-gray-500">今日日程</div>
                        </div>
                        <div className="bg-white rounded-lg p-3 text-center shadow-sm">
                            <div className="text-2xl font-bold text-green-600">{data.pending_tasks || 0}</div>
                            <div className="text-xs text-gray-500">待办任务</div>
                        </div>
                        <div className="bg-white rounded-lg p-3 text-center shadow-sm">
                            <div className="text-2xl font-bold text-purple-600">{data.recent_announcements || 0}</div>
                            <div className="text-xs text-gray-500">近期公告</div>
                        </div>
                    </div>
                    {data.urgent_tasks?.length > 0 && (
                        <div className="mt-3 p-2 bg-red-50 rounded-lg border border-red-200">
                            <div className="text-xs text-red-600 font-medium mb-1">⚠️ 即将到期的任务:</div>
                            {data.urgent_tasks.map((t, i) => (
                                <div key={i} className="text-sm text-red-700">• {t.title} ({t.due_date})</div>
                            ))}
                        </div>
                    )}
                </div>
            );

        case 'create_schedule':
        case 'create_task':
            return (
                <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center gap-2 text-green-600">
                        <Check size={18} />
                        <span className="font-semibold">创建成功</span>
                    </div>
                    <p className="text-green-700 text-sm mt-1">{result.message}</p>
                </div>
            );

        case 'search_employees':
        case 'get_department_employees':
            return (
                <div className="bg-gradient-to-r from-cyan-50 to-teal-50 border border-cyan-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-cyan-600">
                            <Users size={18} />
                            <span className="font-semibold">员工信息</span>
                            <span className="text-xs bg-cyan-100 px-2 py-0.5 rounded-full">{result.data?.length || 0} 人</span>
                        </div>
                        <Link
                            to="/contacts"
                            className="flex items-center gap-1 text-xs text-cyan-600 hover:text-cyan-800 hover:bg-cyan-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>查看通讯录</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    {result.data?.length > 0 ? (
                        <div className="space-y-2">
                            {result.data.map((item, idx) => (
                                <div key={idx} className="bg-white rounded-lg p-3 shadow-sm border border-cyan-100 flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm">
                                        {item.avatar ? (
                                            <img src={item.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                                        ) : (
                                            (item.real_name || item.username)?.[0]?.toUpperCase() || 'U'
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-gray-800">{item.real_name || item.username}</span>
                                            {item.position && <span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-600">{item.position}</span>}
                                        </div>
                                        <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                                            {item.department && <span>🏢 {item.department}</span>}
                                            {item.phone && <span>📞 {item.phone}</span>}
                                            {item.email && <span>✉️ {item.email}</span>}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-sm">未找到匹配的员工</p>
                    )}
                </div>
            );

        case 'get_equipment_stats':
            return (
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-amber-600">
                            <Package size={18} />
                            <span className="font-semibold">设备统计</span>
                        </div>
                        <Link
                            to="/equipment"
                            className="flex items-center gap-1 text-xs text-amber-600 hover:text-amber-800 hover:bg-amber-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>管理设备</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    <div className="grid grid-cols-5 gap-2 mb-3">
                        <div className="bg-white rounded-lg p-2 text-center shadow-sm">
                            <div className="text-xl font-bold text-gray-800">{result.data?.total || 0}</div>
                            <div className="text-xs text-gray-500">总设备</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 text-center shadow-sm">
                            <div className="text-xl font-bold text-green-600">{result.data?.normal || 0}</div>
                            <div className="text-xs text-gray-500">正常</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 text-center shadow-sm">
                            <div className="text-xl font-bold text-blue-600">{result.data?.borrowed || 0}</div>
                            <div className="text-xs text-gray-500">借用中</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 text-center shadow-sm">
                            <div className="text-xl font-bold text-orange-600">{result.data?.maintenance || 0}</div>
                            <div className="text-xs text-gray-500">维护中</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 text-center shadow-sm">
                            <div className="text-xl font-bold text-red-600">{result.data?.scrapped || 0}</div>
                            <div className="text-xs text-gray-500">已报废</div>
                        </div>
                    </div>
                    {result.data?.byCategory?.length > 0 && (
                        <div className="bg-white rounded-lg p-3 shadow-sm">
                            <div className="text-xs text-gray-500 mb-2">分类统计</div>
                            <div className="flex flex-wrap gap-2">
                                {result.data.byCategory.map((cat, idx) => (
                                    <span key={idx} className="px-2 py-1 bg-amber-100 text-amber-700 rounded text-xs">
                                        {cat.name}: {cat.count}台
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            );

        case 'search_equipment':
        case 'get_my_borrowed_equipment':
        case 'get_pending_return_equipment':
            const statusColors = {
                '正常': 'bg-green-100 text-green-700',
                '借用中': 'bg-blue-100 text-blue-700',
                '共享中': 'bg-purple-100 text-purple-700',
                '维护中': 'bg-orange-100 text-orange-700',
                '待报废': 'bg-yellow-100 text-yellow-700',
                '已报废': 'bg-gray-100 text-gray-500'
            };
            return (
                <div className="bg-gradient-to-r from-slate-50 to-gray-50 border border-slate-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-slate-600">
                            <Package size={18} />
                            <span className="font-semibold">设备列表</span>
                            <span className="text-xs bg-slate-100 px-2 py-0.5 rounded-full">{result.data?.length || 0} 台</span>
                        </div>
                        <Link
                            to="/equipment"
                            className="flex items-center gap-1 text-xs text-slate-600 hover:text-slate-800 hover:bg-slate-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>查看全部</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    {result.data?.length > 0 ? (
                        <div className="space-y-2">
                            {result.data.map((item, idx) => (
                                <div key={idx} className="bg-white rounded-lg p-3 shadow-sm border border-slate-100">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-gray-800">{item.name}</span>
                                            <span className="text-xs text-gray-500">#{item.code}</span>
                                        </div>
                                        <span className={`text-xs px-2 py-0.5 rounded ${statusColors[item.status_label] || 'bg-gray-100 text-gray-600'}`}>
                                            {item.status_label || item.status}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-2">
                                        {item.category_name && <span>📁 {item.category_name}</span>}
                                        {item.model && <span>💻 {item.model}</span>}
                                        {item.location && <span>📍 {item.location}</span>}
                                        {item.custodian_name && <span>👤 {item.custodian_name}</span>}
                                    </div>
                                    {item.expected_return_date && (
                                        <div className="mt-2 text-xs">
                                            <span className={item.urgency === '已过期' ? 'text-red-600' : item.urgency === '即将到期' ? 'text-orange-600' : 'text-gray-500'}>
                                                📅 预计归还: {item.expected_return_date} {item.urgency && `(⚠️ ${item.urgency})`}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-sm">未找到设备</p>
                    )}
                </div>
            );

        case 'get_equipment_detail':
            const eq = result.data;
            return eq ? (
                <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-indigo-600">
                            <Package size={18} />
                            <span className="font-semibold">设备详情</span>
                        </div>
                        <Link
                            to="/equipment"
                            className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 hover:bg-indigo-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>管理设备</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                        <div className="flex justify-between items-start mb-3">
                            <div>
                                <h4 className="font-bold text-gray-800 text-lg">{eq.name}</h4>
                                <p className="text-sm text-gray-500">编码: {eq.code}</p>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded ${eq.status === 'normal' ? 'bg-green-100 text-green-700' :
                                eq.status === 'borrowed' ? 'bg-blue-100 text-blue-700' :
                                    eq.status === 'maintenance' ? 'bg-orange-100 text-orange-700' :
                                        'bg-gray-100 text-gray-700'
                                }`}>
                                {eq.status_label}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            {eq.category_name && <div><span className="text-gray-500">分类:</span> {eq.category_name}</div>}
                            {eq.brand && <div><span className="text-gray-500">品牌:</span> {eq.brand}</div>}
                            {eq.model && <div><span className="text-gray-500">型号:</span> {eq.model}</div>}
                            {eq.location && <div><span className="text-gray-500">位置:</span> {eq.location}</div>}
                            {eq.custodian_name && <div><span className="text-gray-500">保管人:</span> {eq.custodian_name}</div>}
                            {eq.purchase_date && <div><span className="text-gray-500">购买日期:</span> {eq.purchase_date}</div>}
                        </div>
                    </div>
                </div>
            ) : null;

        case 'get_equipment_categories':
            return (
                <div className="bg-gradient-to-r from-violet-50 to-fuchsia-50 border border-violet-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-violet-600">
                            <Package size={18} />
                            <span className="font-semibold">设备分类</span>
                        </div>
                        <Link
                            to="/equipment"
                            className="flex items-center gap-1 text-xs text-violet-600 hover:text-violet-800 hover:bg-violet-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>查看设备</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        {result.data?.map((cat, idx) => (
                            <div key={idx} className="bg-white rounded-lg p-3 shadow-sm border border-violet-100 flex items-center gap-3">
                                <span className="text-2xl">{cat.icon || '📦'}</span>
                                <div>
                                    <div className="font-medium text-gray-800">{cat.name}</div>
                                    <div className="text-xs text-gray-500">{cat.equipment_count || 0} 台设备</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            );

        case 'get_equipment_maintenance':
            return (
                <div className="bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-yellow-600">
                            <Wrench size={18} />
                            <span className="font-semibold">维护记录</span>
                            <span className="text-xs bg-yellow-100 px-2 py-0.5 rounded-full">{result.data?.length || 0} 条</span>
                        </div>
                        <Link
                            to="/equipment"
                            className="flex items-center gap-1 text-xs text-yellow-600 hover:text-yellow-800 hover:bg-yellow-100 px-2 py-1 rounded-md transition-colors"
                        >
                            <span>管理设备</span>
                            <ChevronRight size={14} />
                        </Link>
                    </div>
                    {result.data?.length > 0 ? (
                        <div className="space-y-2">
                            {result.data.map((item, idx) => (
                                <div key={idx} className="bg-white rounded-lg p-3 shadow-sm border border-yellow-100">
                                    <div className="flex justify-between items-center">
                                        <span className="font-medium text-gray-800">{item.equipment_name || '维护'}</span>
                                        <span className={`text-xs px-2 py-0.5 rounded ${item.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                                            item.status === 'completed' ? 'bg-green-100 text-green-700' :
                                                'bg-gray-100 text-gray-600'
                                            }`}>
                                            {item.status === 'pending' ? '待处理' : item.status === 'completed' ? '已完成' : item.status}
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-600 mt-1">{item.description || item.type}</p>
                                    {item.handler_name && <p className="text-xs text-gray-500 mt-1">处理人: {item.handler_name}</p>}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 text-sm">暂无维护记录</p>
                    )}
                </div>
            );

        // 图表生成工具
        case 'generate_report_charts':
            const chartsData = result.data?.charts || [];
            return (
                <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center gap-2 text-purple-600 mb-3">
                        <Sparkles size={18} />
                        <span className="font-semibold">数据图表</span>
                        <span className="text-xs bg-purple-100 px-2 py-0.5 rounded-full">{chartsData.length} 个</span>
                    </div>
                    {chartsData.length > 0 ? (
                        <div className="text-sm text-gray-600">
                            {result.data?.summary && <p className="mb-3 font-medium">{result.data.summary}</p>}
                            <ReportChartCard charts={chartsData} />
                        </div>
                    ) : (
                        <p className="text-gray-500 text-sm">暂无图表数据</p>
                    )}
                </div>
            );

        // 周报深度分析
        case 'deep_analyze_report':
            const analysis = result.data || {};
            return (
                <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center gap-2 text-indigo-600 mb-3">
                        <Sparkles size={18} />
                        <span className="font-semibold">深度分析</span>
                        <span className="text-xs bg-indigo-100 px-2 py-0.5 rounded-full">{analysis.title?.substring(0, 20) || '周报'}</span>
                    </div>

                    {/* 执行摘要 */}
                    {analysis.executive_summary && (
                        <div className="bg-white rounded-lg p-3 mb-3 border border-indigo-100">
                            <div className="text-xs text-indigo-600 font-medium mb-1">📋 执行摘要</div>
                            {/* Prevent showing [object Object] if backend sends raw json-stringified content */}
                            <p className="text-sm text-gray-700 whitespace-pre-wrap">{analysis.executive_summary}</p>
                        </div>
                    )}

                    {/* 关键指标 */}
                    {analysis.key_metrics?.length > 0 && (
                        <div className="mb-3">
                            <div className="text-xs text-indigo-600 font-medium mb-2">📊 关键指标</div>
                            <div className="grid grid-cols-2 gap-2">
                                {analysis.key_metrics.slice(0, 6).map((m, idx) => (
                                    <div key={idx} className="bg-white rounded-lg p-2 text-center border border-gray-100">
                                        <div className="text-xs text-gray-500">{m.name}</div>
                                        <div className="text-sm font-semibold text-indigo-600">{m.value}{m.unit}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 图表展示 (New P2 Feature) */}
                    {analysis.charts?.length > 0 && (
                        <div className="mb-3">
                            <div className="text-xs text-indigo-600 font-medium mb-2">📈 数据可视化</div>
                            <ReportChartCard charts={analysis.charts} />
                        </div>
                    )}

                    {/* 工作亮点 */}
                    {analysis.highlights?.length > 0 && (
                        <div className="mb-2">
                            <div className="text-xs text-green-600 font-medium mb-1">✨ 工作亮点</div>
                            <ul className="text-xs text-gray-600 space-y-1">
                                {analysis.highlights.slice(0, 3).map((h, idx) => (
                                    <li key={idx} className="flex items-start gap-1">
                                        <Check size={12} className="text-green-500 mt-0.5 flex-shrink-0" />
                                        <span>{h}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* 问题与建议 */}
                    {analysis.problems?.length > 0 && (
                        <div>
                            <div className="text-xs text-orange-600 font-medium mb-1">⚠️ 问题与建议</div>
                            <ul className="text-xs text-gray-600 space-y-1">
                                {analysis.problems.slice(0, 2).map((p, idx) => (
                                    <li key={idx} className="flex items-start gap-1">
                                        <AlertTriangle size={12} className="text-orange-500 mt-0.5 flex-shrink-0" />
                                        <span>{p}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            );

        // 多期对比 (New P3 Feature)
        case 'compare_report_metrics':
            const compData = result.data || {};
            const comparisons = compData.comparison || [];

            return (
                <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center gap-2 text-blue-600 mb-3">
                        <BarChart3 size={18} />
                        <span className="font-semibold">多期对比分析</span>
                        <span className="text-xs bg-blue-100 px-2 py-0.5 rounded-full">{compData.reports_count || 0} 期</span>
                    </div>

                    {/* 趋势摘要 */}
                    {compData.summary && (
                        <div className="bg-white rounded-lg p-3 mb-3 border border-blue-100 shadow-sm">
                            <div className="flex items-start gap-2">
                                <TrendingUp size={16} className="text-blue-500 mt-0.5" />
                                <div className="text-sm text-gray-700">{compData.summary}</div>
                            </div>
                        </div>
                    )}

                    {/* 对比图表 */}
                    {compData.charts?.length > 0 && (
                        <div className="mb-3">
                            <ReportChartCard charts={compData.charts} />
                        </div>
                    )}

                    {/* 详细数据列表 (Compact) */}
                    {comparisons.length > 0 && (
                        <div className="mt-3">
                            <div className="text-xs text-gray-500 mb-2">详细指标 (最近3期)</div>
                            <div className="space-y-2">
                                {comparisons.slice(0, 3).map((item, idx) => (
                                    <div key={idx} className="bg-white p-2 rounded border border-gray-100 flex justify-between items-center text-xs">
                                        <span className="font-medium text-gray-700">{item.periodStr}</span>
                                        <div className="flex gap-3 text-gray-600">
                                            {item.metrics.vehicle && <span>车: {item.metrics.vehicle}万</span>}
                                            {item.metrics.penalty && <span>罚: {item.metrics.penalty}万</span>}
                                            {item.metrics.roadCheck && <span>检: {item.metrics.roadCheck}</span>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            );

        // 周报问答
        case 'ask_report_question':
            const answer = result.data || {};
            return (
                <div className="bg-gradient-to-r from-cyan-50 to-blue-50 border border-cyan-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center gap-2 text-cyan-600 mb-2">
                        <Sparkles size={18} />
                        <span className="font-semibold">周报问答</span>
                    </div>
                    <div className="bg-white rounded-lg p-3 border border-cyan-100">
                        <div className="text-xs text-gray-500 mb-1">来源: {answer.source}</div>
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{answer.response}</p>
                        {answer.data?.length > 0 && (
                            <div className="mt-2 text-xs text-gray-500 border-t pt-2">
                                <span className="font-medium">参考数据: </span>
                                {answer.data.filter(d => typeof d !== 'object').slice(0, 5).join('；')}
                            </div>
                        )}
                    </div>
                </div>
            );

        // 获取最新周报
        case 'get_latest_report':
            const report = result.data || {};
            return (
                <div className="bg-gradient-to-r from-violet-50 to-purple-50 border border-violet-200 rounded-xl p-4 mb-3">
                    <div className="flex items-center gap-2 text-violet-600 mb-2">
                        <Sparkles size={18} />
                        <span className="font-semibold">最新周报</span>
                        <span className="text-xs bg-violet-100 px-2 py-0.5 rounded-full">第{report.period}期</span>
                    </div>
                    <div className="text-sm font-medium text-gray-800 mb-2">{report.title}</div>
                    {report.metrics && Object.keys(report.metrics).length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                            {Object.entries(report.metrics).slice(0, 4).map(([key, value], idx) => (
                                <div key={idx} className="bg-white rounded-lg p-2 text-center border border-gray-100">
                                    <div className="text-xs text-gray-500">{METRIC_NAMES[key] || key}</div>
                                    <div className="text-sm font-semibold text-violet-600">{value}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            );

        case 'visualize_data':
            const chartConfig = result.config || {};
            return (
                <div className="bg-white border border-gray-200 rounded-xl p-4 mb-3 shadow-sm overflow-hidden">
                    <div className="flex items-center gap-2 text-indigo-600 mb-3">
                        <BarChart3 size={18} />
                        <span className="font-semibold">{chartConfig.title?.text || chartConfig.title || '数据可视化'}</span>
                    </div>
                    <ReactECharts option={chartConfig} style={{ height: '350px', width: '100%' }} />
                </div>
            );

        default:
            return null;
    }
};

export default ToolResultCard;
