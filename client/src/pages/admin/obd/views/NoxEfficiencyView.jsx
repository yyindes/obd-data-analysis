import React, { useState, useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { AreaChart, RefreshCw, Calendar } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';
import api from '../../../../services/api';

const NoxEfficiencyView = ({ viewMode, setViewMode }) => {
    const { selectedVin, dateRange, customDateRange, config } = useOBD();
    const [loading, setLoading] = useState(false);
    const chartRef = useRef(null);
    const chartInstance = useRef(null);

    useEffect(() => {
        fetchData();
    }, [selectedVin, dateRange, customDateRange]);

    useEffect(() => {
        const handleResize = () => chartInstance.current?.resize();
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
            chartInstance.current?.dispose();
        };
    }, []);

    const fetchData = async () => {
        if (!selectedVin) return;
        if (dateRange === 'custom' && (!customDateRange?.startDate || !customDateRange?.endDate)) return;

        setLoading(true);
        try {
            const token = localStorage.getItem('obd_token');
            const params = new URLSearchParams({ vin: selectedVin, range: dateRange });
            if (config?.analysisYear) {
                params.append('year', config.analysisYear);
            }
            if (dateRange === 'custom') {
                params.append('startDate', customDateRange.startDate);
                params.append('endDate', customDateRange.endDate);
            }

            const res = await api.get(`/obd/environmental/efficiency?${params.toString()}`);
            const data = res.data;

            if (Array.isArray(data)) {
                initChart(data);
            } else {
                console.warn('NoxEfficiency API did not return an array:', data);
                initChart([]);
            }
        } catch (error) {
            console.error(error);
            toast.error('获取 SCR 效率数据失败');
        } finally {
            setLoading(false);
        }
    };

    const initChart = (data) => {
        if (!chartRef.current) return;

        if (!chartInstance.current) {
            chartInstance.current = echarts.init(chartRef.current);
        }

        const option = {
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                valueFormatter: (value) => value !== undefined ? Number(value).toFixed(2) : '-'
            },
            grid: { top: 40, right: 20, bottom: 30, left: 40, containLabel: true },
            xAxis: {
                type: 'category',
                name: '转化效率 %',
                data: Array.isArray(data) ? data.map(item => `${item.bucket}%-${item.bucket + 10}%`) : [],
                axisLine: { lineStyle: { color: '#64748b' } },
                axisLabel: { color: '#94a3b8' }
            },
            yAxis: {
                type: 'value',
                splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
                axisLabel: { color: '#94a3b8' }
            },
            series: [{
                name: '数据点数',
                type: 'bar',
                data: Array.isArray(data) ? data.map(item => item.count) : [],
                itemStyle: {
                    color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                        { offset: 0, color: '#22d3ee' }, // Cyan 400
                        { offset: 1, color: '#0891b2' }  // Cyan 600
                    ]),
                    borderRadius: [4, 4, 0, 0]
                },
                barWidth: '60%'
            }]
        };

        chartInstance.current.setOption(option);
    };

    return (
        <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Simple Controls - No legacy navigation */}
            <div className="bg-slate-900/50 p-3 rounded-xl border border-white/10 mb-4 flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-2">
                    <Calendar size={16} className="text-cyan-400" />
                    <span className="text-sm font-medium text-slate-300">NOx效率排名</span>
                </div>
                <button onClick={fetchData} className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all shadow-lg shadow-indigo-900/40 flex items-center gap-2">
                    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                    同步审计数据
                </button>
            </div>

            <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 min-h-[400px]">
                <div ref={chartRef} className="w-full h-[400px]" />
            </div>
        </div>
    );
};

export default NoxEfficiencyView;
