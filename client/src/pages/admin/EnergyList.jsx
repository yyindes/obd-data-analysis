import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    Zap, TrendingUp, TrendingDown, Calendar, BarChart, AlertTriangle,
    Droplets, Flame, Factory
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function EnergyList() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [period, setPeriod] = useState('month');
    const [stats, setStats] = useState({
        electricity: { current: 45678, previous: 42350, unit: 'kWh' },
        water: { current: 1234, previous: 1180, unit: '吨' },
        gas: { current: 567, previous: 520, unit: '立方米' }
    });

    useEffect(() => { loadData(); }, [period]);

    const loadData = async () => {
        setLoading(true);
        try {
            await new Promise(r => setTimeout(r, 500));
        } catch (error) { toast.error('加载失败'); }
        finally { setLoading(false); }
    };

    const calcChange = (current, previous) => {
        const change = ((current - previous) / previous * 100).toFixed(1);
        return { value: change, isUp: current > previous };
    };

    return (
        <div className="space-y-6">
            <div className="relative bg-gradient-to-r from-green-500 via-emerald-500 to-teal-500 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 rounded-xl"><Zap size={32} /></div>
                        <div><h1 className="text-2xl font-bold">能耗管理</h1><p className="text-white/80 mt-1">用电统计、用水统计、能耗分析</p></div>
                    </div>
                    <select value={period} onChange={(e) => setPeriod(e.target.value)} className="px-4 py-2 bg-white/20 rounded-lg text-white border-none">
                        <option value="week" className="text-gray-800">本周</option>
                        <option value="month" className="text-gray-800">本月</option>
                        <option value="year" className="text-gray-800">本年</option>
                    </select>
                </div>
            </div>

            {/* 能耗统计 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 用电 */}
                <div className="bg-white rounded-xl border p-5">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-yellow-100 rounded-xl"><Zap size={24} className="text-yellow-600" /></div>
                            <span className="font-medium text-gray-700">用电量</span>
                        </div>
                        {(() => {
                            const change = calcChange(stats.electricity.current, stats.electricity.previous);
                            return (
                                <span className={`flex items-center gap-1 text-sm ${change.isUp ? 'text-red-500' : 'text-green-500'}`}>
                                    {change.isUp ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                                    {change.value}%
                                </span>
                            );
                        })()}
                    </div>
                    <div className="text-3xl font-bold text-gray-800">{stats.electricity.current.toLocaleString()}</div>
                    <div className="text-sm text-gray-500 mt-1">{stats.electricity.unit}</div>
                </div>

                {/* 用水 */}
                <div className="bg-white rounded-xl border p-5">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-blue-100 rounded-xl"><Droplets size={24} className="text-blue-600" /></div>
                            <span className="font-medium text-gray-700">用水量</span>
                        </div>
                        {(() => {
                            const change = calcChange(stats.water.current, stats.water.previous);
                            return (
                                <span className={`flex items-center gap-1 text-sm ${change.isUp ? 'text-red-500' : 'text-green-500'}`}>
                                    {change.isUp ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                                    {change.value}%
                                </span>
                            );
                        })()}
                    </div>
                    <div className="text-3xl font-bold text-gray-800">{stats.water.current.toLocaleString()}</div>
                    <div className="text-sm text-gray-500 mt-1">{stats.water.unit}</div>
                </div>

                {/* 用气 */}
                <div className="bg-white rounded-xl border p-5">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-orange-100 rounded-xl"><Flame size={24} className="text-orange-600" /></div>
                            <span className="font-medium text-gray-700">用气量</span>
                        </div>
                        {(() => {
                            const change = calcChange(stats.gas.current, stats.gas.previous);
                            return (
                                <span className={`flex items-center gap-1 text-sm ${change.isUp ? 'text-red-500' : 'text-green-500'}`}>
                                    {change.isUp ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                                    {change.value}%
                                </span>
                            );
                        })()}
                    </div>
                    <div className="text-3xl font-bold text-gray-800">{stats.gas.current.toLocaleString()}</div>
                    <div className="text-sm text-gray-500 mt-1">{stats.gas.unit}</div>
                </div>
            </div>

            {/* 趋势图表占位 */}
            <div className="bg-white rounded-xl border p-6">
                <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <BarChart size={20} className="text-gray-400" />
                    能耗趋势
                </h3>
                <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                    <div className="text-center text-gray-500">
                        <BarChart size={48} className="mx-auto mb-2 text-gray-300" />
                        <p>图表展示区域</p>
                        <p className="text-sm">可集成 ECharts / Chart.js</p>
                    </div>
                </div>
            </div>

            {/* 预警信息 */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                <div className="flex items-center gap-3">
                    <AlertTriangle size={20} className="text-yellow-600" />
                    <div>
                        <div className="font-medium text-yellow-800">能耗预警</div>
                        <p className="text-sm text-yellow-700 mt-1">本月用电量较上月增长 7.9%，建议检查空调使用情况</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
