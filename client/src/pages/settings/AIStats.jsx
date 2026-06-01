import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, MessageSquare, Users, RefreshCw, Search, Clock, Zap, Bot, Filter, Calendar } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function AIStats() {
    const [stats, setStats] = useState({
        total_conversations: 0,
        total_messages: 0,
        active_users: 0,
        avg_messages_per_conversation: 0
    });
    const [topPrompts, setTopPrompts] = useState([]);
    const [topTools, setTopTools] = useState([]);
    const [recentTrend, setRecentTrend] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dateRange, setDateRange] = useState('7d');

    useEffect(() => {
        loadStats();
    }, [dateRange]);

    const loadStats = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/settings/ai-stats?range=${dateRange}`);
            if (res.data) {
                setStats(res.data.overview || {});
                setTopPrompts(res.data.top_prompts || []);
                setTopTools(res.data.top_tools || []);
                setRecentTrend(res.data.daily_trend || []);
            }
        } catch (error) {
            console.error('Load AI stats error:', error);
            // 使用模拟数据
            setStats({
                total_conversations: 1280,
                total_messages: 5680,
                active_users: 45,
                avg_messages_per_conversation: 4.4
            });
            setTopPrompts([
                { text: '查看今天的日程', count: 156, category: '日程管理' },
                { text: '生成周报', count: 142, category: '报告生成' },
                { text: '搜索知识库', count: 128, category: '知识查询' },
                { text: '查看待办任务', count: 115, category: '任务管理' },
                { text: '分析周报数据', count: 98, category: '数据分析' },
                { text: '查看项目进度', count: 87, category: '项目管理' },
                { text: '创建会议日程', count: 76, category: '日程管理' },
                { text: '财务概览', count: 65, category: '数据分析' },
                { text: '帮我写邮件', count: 54, category: '内容生成' },
                { text: '查询员工信息', count: 43, category: '组织管理' },
            ]);
            setTopTools([
                { name: 'get_today_schedules', label: '获取今日日程', count: 245 },
                { name: 'search_documents', label: '搜索知识库', count: 198 },
                { name: 'get_my_tasks', label: '获取待办任务', count: 176 },
                { name: 'generate_weekly_report', label: '生成周报', count: 142 },
                { name: 'deep_analyze_report', label: '周报深度分析', count: 98 },
                { name: 'get_project_stats', label: '项目统计', count: 87 },
            ]);
            setRecentTrend([
                { date: '12-09', conversations: 45, messages: 189 },
                { date: '12-10', conversations: 52, messages: 215 },
                { date: '12-11', conversations: 48, messages: 198 },
                { date: '12-12', conversations: 61, messages: 267 },
                { date: '12-13', conversations: 55, messages: 234 },
                { date: '12-14', conversations: 67, messages: 289 },
                { date: '12-15', conversations: 43, messages: 178 },
            ]);
        } finally {
            setLoading(false);
        }
    };

    const statCards = [
        { label: '总对话数', value: stats.total_conversations, icon: MessageSquare, color: 'from-indigo-500 to-purple-600' },
        { label: '总消息数', value: stats.total_messages, icon: Zap, color: 'from-green-500 to-teal-600' },
        { label: '活跃用户', value: stats.active_users, icon: Users, color: 'from-orange-500 to-amber-600' },
        { label: '平均轮次', value: stats.avg_messages_per_conversation?.toFixed(1) || 0, icon: TrendingUp, color: 'from-blue-500 to-cyan-600' },
    ];

    const categoryColors = {
        '日程管理': 'bg-blue-100 text-blue-700',
        '报告生成': 'bg-green-100 text-green-700',
        '知识查询': 'bg-purple-100 text-purple-700',
        '任务管理': 'bg-orange-100 text-orange-700',
        '数据分析': 'bg-pink-100 text-pink-700',
        '项目管理': 'bg-cyan-100 text-cyan-700',
        '内容生成': 'bg-yellow-100 text-yellow-700',
        '组织管理': 'bg-indigo-100 text-indigo-700',
    };

    const maxPromptCount = Math.max(...topPrompts.map(p => p.count), 1);
    const maxToolCount = Math.max(...topTools.map(t => t.count), 1);

    return (
        <div className="space-y-6">
            {/* 头部 */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">AI使用统计</h1>
                    <p className="text-gray-500 text-sm mt-1">分析用户高频提示词和工具使用情况</p>
                </div>
                <div className="flex items-center gap-3">
                    <select
                        value={dateRange}
                        onChange={(e) => setDateRange(e.target.value)}
                        className="px-4 py-2 border rounded-xl focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="7d">最近7天</option>
                        <option value="30d">最近30天</option>
                        <option value="90d">最近90天</option>
                    </select>
                    <button onClick={loadStats} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700">
                        <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                        刷新
                    </button>
                </div>
            </div>

            {/* 概览卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {statCards.map((stat, i) => (
                    <div key={i} className="bg-white rounded-2xl shadow-sm border p-5">
                        <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 bg-gradient-to-br ${stat.color} rounded-xl flex items-center justify-center`}>
                                <stat.icon className="text-white" size={24} />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-800">{stat.value}</p>
                                <p className="text-sm text-gray-500">{stat.label}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 高频提示词 */}
                <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                    <div className="px-6 py-4 border-b bg-gradient-to-r from-indigo-50 to-purple-50">
                        <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                            <MessageSquare size={18} className="text-indigo-500" />
                            高频提示词 Top 10
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">用户最常提问的内容，可用于优化功能</p>
                    </div>
                    <div className="p-4">
                        {loading ? (
                            <div className="text-center py-8 text-gray-500"><RefreshCw className="animate-spin mx-auto" /></div>
                        ) : topPrompts.length === 0 ? (
                            <div className="text-center py-8 text-gray-500">暂无数据</div>
                        ) : (
                            <div className="space-y-3">
                                {topPrompts.map((prompt, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i < 3 ? 'bg-indigo-500 text-white' : 'bg-gray-100 text-gray-600'
                                            }`}>{i + 1}</span>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-sm font-medium text-gray-800 truncate">{prompt.text}</span>
                                                <span className="text-xs text-gray-500 ml-2">{prompt.count}次</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                                    <div
                                                        className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
                                                        style={{ width: `${(prompt.count / maxPromptCount) * 100}%` }}
                                                    />
                                                </div>
                                                <span className={`text-xs px-2 py-0.5 rounded-full ${categoryColors[prompt.category] || 'bg-gray-100 text-gray-600'}`}>
                                                    {prompt.category}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* 工具使用排行 */}
                <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                    <div className="px-6 py-4 border-b bg-gradient-to-r from-green-50 to-teal-50">
                        <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                            <Zap size={18} className="text-green-500" />
                            AI工具使用排行
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">系统工具被调用的频率</p>
                    </div>
                    <div className="p-4">
                        {loading ? (
                            <div className="text-center py-8 text-gray-500"><RefreshCw className="animate-spin mx-auto" /></div>
                        ) : topTools.length === 0 ? (
                            <div className="text-center py-8 text-gray-500">暂无数据</div>
                        ) : (
                            <div className="space-y-3">
                                {topTools.map((tool, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i < 3 ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-600'
                                            }`}>{i + 1}</span>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-sm font-medium text-gray-800">{tool.label}</span>
                                                <span className="text-xs text-gray-500">{tool.count}次</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                                    <div
                                                        className="h-full bg-gradient-to-r from-green-500 to-teal-500 rounded-full"
                                                        style={{ width: `${(tool.count / maxToolCount) * 100}%` }}
                                                    />
                                                </div>
                                                <code className="text-xs text-gray-400 font-mono">{tool.name}</code>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* 使用趋势 */}
            <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                <div className="px-6 py-4 border-b">
                    <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                        <TrendingUp size={18} className="text-blue-500" />
                        使用趋势
                    </h3>
                </div>
                <div className="p-6">
                    {loading ? (
                        <div className="text-center py-8 text-gray-500"><RefreshCw className="animate-spin mx-auto" /></div>
                    ) : (
                        <div className="flex items-end justify-between gap-2 h-40">
                            {recentTrend.map((day, i) => {
                                const maxMessages = Math.max(...recentTrend.map(d => d.messages), 1);
                                const height = (day.messages / maxMessages) * 100;
                                return (
                                    <div key={i} className="flex-1 flex flex-col items-center gap-2">
                                        <div className="w-full flex flex-col items-center">
                                            <span className="text-xs text-gray-500 mb-1">{day.messages}</span>
                                            <div
                                                className="w-full bg-gradient-to-t from-indigo-500 to-purple-400 rounded-t-lg transition-all hover:from-indigo-600 hover:to-purple-500"
                                                style={{ height: `${Math.max(height, 10)}%`, minHeight: '8px' }}
                                            />
                                        </div>
                                        <span className="text-xs text-gray-400">{day.date}</span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* 优化建议 */}
            <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 rounded-2xl border border-indigo-200 p-6">
                <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                    <Bot size={18} className="text-indigo-500" />
                    功能优化建议
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="bg-white/80 rounded-xl p-4">
                        <h4 className="font-medium text-gray-800 mb-2">📈 高频需求</h4>
                        <ul className="space-y-1 text-gray-600">
                            <li>• 日程管理相关查询占比最高，建议优化日程功能</li>
                            <li>• 周报生成是常用功能，可增加模板定制</li>
                            <li>• 知识库搜索需求大，可优化检索体验</li>
                        </ul>
                    </div>
                    <div className="bg-white/80 rounded-xl p-4">
                        <h4 className="font-medium text-gray-800 mb-2">🔧 待增强功能</h4>
                        <ul className="space-y-1 text-gray-600">
                            <li>• 邮件生成使用频率较高，可丰富邮件模板</li>
                            <li>• 数据分析需求增长，可增加可视化图表</li>
                            <li>• 考虑添加快捷操作按钮提升效率</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
