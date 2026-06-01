/**
 * ReportChartCard - 周报分析图表展示组件
 * 支持折线图、面积图、饼图
 */

import {
    LineChart, Line, AreaChart, Area, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { TrendingUp, PieChart as PieChartIcon, BarChart3 } from 'lucide-react';

// 颜色配置
const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#0088FE'];
const CHART_COLORS = {
    line: '#8b5cf6',
    area: '#10b981',
    pie: ['#8b5cf6', '#10b981', '#f59e0b', '#ef4444']
};

/**
 * 渲染单个图表
 */
const ChartRenderer = ({ chart }) => {
    const { type, title, data, color } = chart;

    if (!data || data.length === 0) {
        return (
            <div className="text-center text-gray-500 py-8">
                暂无数据
            </div>
        );
    }

    switch (type) {
        case 'line':
            return (
                <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={data}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis
                            dataKey="name"
                            tick={{ fontSize: 11 }}
                            stroke="#9ca3af"
                        />
                        <YAxis
                            tick={{ fontSize: 11 }}
                            stroke="#9ca3af"
                            domain={['dataMin - 10', 'dataMax + 10']}
                        />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: '#fff',
                                border: '1px solid #e5e7eb',
                                borderRadius: '8px',
                                fontSize: '12px'
                            }}
                        />
                        <Line
                            type="monotone"
                            dataKey="value"
                            stroke={color || CHART_COLORS.line}
                            strokeWidth={2}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                        />
                    </LineChart>
                </ResponsiveContainer>
            );

        case 'area':
            return (
                <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={data}>
                        <defs>
                            <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={color || CHART_COLORS.area} stopOpacity={0.3} />
                                <stop offset="95%" stopColor={color || CHART_COLORS.area} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis
                            dataKey="name"
                            tick={{ fontSize: 11 }}
                            stroke="#9ca3af"
                        />
                        <YAxis
                            tick={{ fontSize: 11 }}
                            stroke="#9ca3af"
                        />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: '#fff',
                                border: '1px solid #e5e7eb',
                                borderRadius: '8px',
                                fontSize: '12px'
                            }}
                        />
                        <Area
                            type="monotone"
                            dataKey="value"
                            stroke={color || CHART_COLORS.area}
                            strokeWidth={2}
                            fillOpacity={1}
                            fill="url(#colorValue)"
                        />
                    </AreaChart>
                </ResponsiveContainer>
            );

        case 'pie':
            return (
                <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                        <Pie
                            data={data}
                            cx="50%"
                            cy="50%"
                            labelLine={false}
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                            outerRadius={70}
                            fill="#8884d8"
                            dataKey="value"
                        >
                            {data.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={CHART_COLORS.pie[index % CHART_COLORS.pie.length]} />
                            ))}
                        </Pie>
                        <Tooltip
                            formatter={(value) => `${value} 万辆`}
                            contentStyle={{
                                backgroundColor: '#fff',
                                border: '1px solid #e5e7eb',
                                borderRadius: '8px',
                                fontSize: '12px'
                            }}
                        />
                        <Legend />
                    </PieChart>
                </ResponsiveContainer>
            );

        default:
            return null;
    }
};

/**
 * 图表图标
 */
const ChartIcon = ({ type }) => {
    switch (type) {
        case 'line':
            return <TrendingUp size={16} className="text-violet-500" />;
        case 'area':
            return <BarChart3 size={16} className="text-emerald-500" />;
        case 'pie':
            return <PieChartIcon size={16} className="text-orange-500" />;
        default:
            return <TrendingUp size={16} className="text-gray-500" />;
    }
};

/**
 * 主组件 - 图表卡片
 */
const ReportChartCard = ({ charts = [], summary = '' }) => {
    if (!charts || charts.length === 0) {
        return null;
    }

    return (
        <div className="space-y-4">
            {/* 摘要 */}
            {summary && (
                <div className="text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg">
                    📊 {summary}
                </div>
            )}

            {/* 图表列表 */}
            {charts.map((chart, index) => (
                <div
                    key={chart.id || index}
                    className="bg-white border border-gray-200 rounded-xl overflow-hidden"
                >
                    {/* 图表标题 */}
                    <div className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-gray-50 to-white border-b">
                        <ChartIcon type={chart.type} />
                        <span className="font-medium text-gray-800 text-sm">{chart.title}</span>
                    </div>

                    {/* 图表内容 */}
                    <div className="p-4">
                        <ChartRenderer chart={chart} />
                    </div>
                </div>
            ))}
        </div>
    );
};

export default ReportChartCard;
