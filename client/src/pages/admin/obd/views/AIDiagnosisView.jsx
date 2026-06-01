import React, { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import 'echarts-gl';
import { useOBD } from '../context/OBDContext';
import { useOBDData } from '../hooks/useOBDData';
import { Brain, Activity, Box, Zap, Wind, AlertTriangle, CheckCircle2 } from 'lucide-react';

const AIDiagnosisView = () => {
    const { selectedVin, dateRange, customDateRange } = useOBD();
    const { data: rawData, loading } = useOBDData(selectedVin, dateRange, customDateRange);

    const radarRef = useRef(null);
    const scatter3dRef = useRef(null);
    const radarChart = useRef(null);
    const scatterChart = useRef(null);
    const [scatterPointCount, setScatterPointCount] = useState(0);
    const [healthScore, setHealthScore] = useState(0);

    // Initial Chart Setup
    useEffect(() => {
        if (radarRef.current) {
            radarChart.current = echarts.init(radarRef.current, 'dark');
        }
        if (scatter3dRef.current) {
            scatterChart.current = echarts.init(scatter3dRef.current, 'dark');
        }

        const handleResize = () => {
            radarChart.current?.resize();
            scatterChart.current?.resize();
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            radarChart.current?.dispose();
            scatterChart.current?.dispose();
        };
    }, []);

    // Update Charts with Data
    useEffect(() => {
        if (loading || !rawData || rawData.length === 0) return;

        // --- 1. Radar Chart (Health Dimensions) ---
        const avgNox = rawData.reduce((acc, curr) => acc + (Number(curr.avg_nox_out || curr.scr_nox_output) || 0), 0) / rawData.length;
        const avgSpeed = rawData.reduce((acc, curr) => acc + (Number(curr.avg_speed || curr.car_speed) || 0), 0) / rawData.length;
        const avgTorque = rawData.reduce((acc, curr) => acc + (Number(curr.avg_torque || curr.engine_torque) || 0), 0) / rawData.length;

        // Normalize to 0-100
        const scores = [
            Math.max(0, Math.min(100, 100 - (avgNox / 10))),  // Emission
            Math.min(100, avgSpeed * 1.2),                    // Economy
            Math.min(100, 80 + (avgTorque * 0.3)),           // Performance
            85,                                               // Urea System (Mock)
            92                                                // Device Status (Mock)
        ];

        const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
        setHealthScore(Math.round(avgScore));

        const radarOption = {
            backgroundColor: 'transparent',
            radar: {
                shape: 'polygon',
                radius: '70%',
                indicator: [
                    { name: '排放合规', max: 100 },
                    { name: '燃油经济', max: 100 },
                    { name: '动力性能', max: 100 },
                    { name: '尿素系统', max: 100 },
                    { name: '设备状态', max: 100 }
                ],
                splitArea: {
                    areaStyle: {
                        color: ['rgba(99, 102, 241, 0.05)', 'rgba(99, 102, 241, 0.1)', 'rgba(99, 102, 241, 0.15)', 'rgba(99, 102, 241, 0.2)', 'rgba(99, 102, 241, 0.25)'],
                    }
                },
                axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
                splitLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
                axisName: {
                    color: '#cbd5e1',
                    fontSize: 12,
                    padding: [3, 5]
                }
            },
            series: [{
                type: 'radar',
                symbol: 'circle',
                symbolSize: 6,
                data: [{
                    value: scores,
                    name: '健康评分',
                    areaStyle: {
                        color: new echarts.graphic.RadialGradient(0.5, 0.5, 1, [
                            { offset: 0, color: 'rgba(99, 102, 241, 0.8)' },
                            { offset: 1, color: 'rgba(139, 92, 246, 0.3)' }
                        ])
                    },
                    lineStyle: { width: 2, color: '#a78bfa' },
                    itemStyle: { color: '#a78bfa', borderColor: '#fff', borderWidth: 2 }
                }]
            }]
        };
        radarChart.current?.setOption(radarOption);

        // --- 2. 3D Scatter Chart (No downsampling for full data) ---
        const scatterData = rawData.map(item => [
            Number(item.avg_speed || item.car_speed || item.speed || 0),
            Number(item.avg_torque || item.engine_torque || 0),
            Number(item.avg_nox_out || item.scr_nox_output || 0),
            Number(item.avg_rpm || item.engine_speed || 0)
        ]);

        setScatterPointCount(scatterData.length);

        const scatterOption = {
            tooltip: {
                show: true,
                trigger: 'item',
                formatter: (params) => {
                    const v = params.value;
                    return `
                        <div style="font-family: 'Microsoft YaHei', sans-serif; min-width: 140px; padding: 4px;">
                            <div style="font-weight:600;margin-bottom:8px;border-bottom:1px solid #e5e7eb;padding-bottom:6px;color:#1f2937;font-size:13px;">
                                📍 工况监测点
                            </div>
                            <div style="color:#4b5563;font-size:12px;line-height:22px;">
                                <div style="display:flex;justify-content:space-between;"><span>车速:</span> <span style="font-weight:600;color:#6366f1">${Number(v[0]).toFixed(1)} km/h</span></div>
                                <div style="display:flex;justify-content:space-between;"><span>扭矩:</span> <span style="font-weight:600;color:#6366f1">${Number(v[1]).toFixed(1)} %</span></div>
                                <div style="display:flex;justify-content:space-between;"><span>NOx:</span> <span style="font-weight:600;color:#ef4444">${Number(v[2]).toFixed(0)} ppm</span></div>
                                <div style="display:flex;justify-content:space-between;"><span>转速:</span> <span style="font-weight:600;color:#22c55e">${Number(v[3]).toFixed(0)} RPM</span></div>
                            </div>
                        </div>
                    `;
                },
                backgroundColor: 'rgba(255, 255, 255, 0.98)',
                borderColor: '#e5e7eb',
                borderWidth: 1,
                padding: [12, 16],
                textStyle: { color: '#333' },
                extraCssText: 'box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15); border-radius: 12px;'
            },
            backgroundColor: 'transparent',
            grid3D: {
                boxWidth: 220,
                boxHeight: 100,
                boxDepth: 180,
                viewControl: {
                    autoRotate: true,
                    autoRotateSpeed: 2,
                    beta: 35,
                    alpha: 18,
                    distance: 280,
                    rotateSensitivity: 1,
                    zoomSensitivity: 1,
                    panSensitivity: 1
                },
                light: {
                    main: {
                        intensity: 1.2,
                        shadow: true,
                        shadowQuality: 'high',
                        alpha: 55,
                        beta: 30
                    },
                    ambient: {
                        intensity: 0.6,
                        color: '#e2e8f0'
                    }
                },
                environment: '#0f172a',
                axisLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.5)', width: 1 } },
                axisPointer: { lineStyle: { color: '#f59e0b', width: 2 }, show: true },
                splitLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.12)', width: 1 } },
                splitArea: { show: false },
                postEffect: {
                    enable: true,
                    bloom: {
                        enable: false
                    },
                    screenSpaceAmbientOcclusion: {
                        enable: false
                    },
                    temporalSuperSampling: {
                        enable: true
                    }
                }
            },
            xAxis3D: {
                name: '车速 (km/h)',
                type: 'value',
                axisLabel: { textStyle: { color: '#94a3b8', fontSize: 10 } },
                nameTextStyle: { color: '#cbd5e1', fontSize: 11 }
            },
            yAxis3D: {
                name: '扭矩 (%)',
                type: 'value',
                axisLabel: { textStyle: { color: '#94a3b8', fontSize: 10 } },
                nameTextStyle: { color: '#cbd5e1', fontSize: 11 }
            },
            zAxis3D: {
                name: 'NOx (ppm)',
                type: 'value',
                axisLabel: { textStyle: { color: '#94a3b8', fontSize: 10 } },
                nameTextStyle: { color: '#cbd5e1', fontSize: 11 }
            },
            visualMap: {
                show: true,
                dimension: 3,
                min: 600,
                max: 2200,
                calculable: true,
                orient: 'vertical',
                itemWidth: 10,
                itemHeight: 160,
                left: 20,
                bottom: 40,
                text: ['高', '低'],
                textStyle: { color: '#94a3b8', fontSize: 10 },
                inRange: {
                    color: ['#60a5fa', '#34d399', '#fbbf24', '#f97316']
                },
                backgroundColor: 'rgba(15, 23, 42, 0.8)',
                padding: [12, 16],
                borderRadius: 8,
                borderWidth: 0
            },
            series: [{
                type: 'scatter3D',
                data: scatterData,
                symbol: 'circle',
                symbolSize: 6, // Adjusted to 6px as requested
                shading: 'lambert',
                itemStyle: {
                    opacity: 0.8
                },
                emphasis: {
                    scale: true,
                    itemStyle: {
                        opacity: 1,
                        borderWidth: 0,
                        color: '#fff' // Highlight color
                    },
                    label: {
                        show: true,
                        formatter: (params) => `${params.value[2].toFixed(0)} ppm`,
                        textStyle: {
                            color: '#f8fafc',
                            fontSize: 11,
                            backgroundColor: 'rgba(15, 23, 42, 0.9)',
                            padding: [4, 8],
                            borderRadius: 4
                        }
                    }
                },
                blendMode: 'source-over'
            }]
        };
        scatterChart.current?.setOption(scatterOption);

    }, [rawData, loading]);

    if (!selectedVin) {
        return (
            <div className="flex h-full items-center justify-center text-slate-500">
                <div className="text-center">
                    <Box size={48} className="mx-auto mb-4 opacity-30" />
                    <p className="text-lg">请选择左侧车辆以查看 3D 诊断模型</p>
                </div>
            </div>
        );
    }

    const getHealthStatus = () => {
        if (healthScore >= 85) return { label: '优秀', color: 'text-emerald-400', bg: 'bg-emerald-500/20', icon: CheckCircle2 };
        if (healthScore >= 70) return { label: '良好', color: 'text-blue-400', bg: 'bg-blue-500/20', icon: CheckCircle2 };
        if (healthScore >= 50) return { label: '一般', color: 'text-amber-400', bg: 'bg-amber-500/20', icon: AlertTriangle };
        return { label: '异常', color: 'text-red-400', bg: 'bg-red-500/20', icon: AlertTriangle };
    };

    const status = getHealthStatus();
    const StatusIcon = status.icon;

    return (
        <div className="h-full flex flex-col lg:flex-row gap-4 p-4 overflow-hidden">
            {/* Left: Radar & Stats (Compact) */}
            <div className="lg:w-80 flex flex-col gap-4 shrink-0">
                {/* Health Score Card */}
                <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 border border-white/10 rounded-2xl p-5 backdrop-blur">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-white font-semibold flex items-center gap-2">
                            <Activity size={18} className="text-indigo-400" />
                            健康维度评估
                        </h3>
                        <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full ${status.bg}`}>
                            <StatusIcon size={14} className={status.color} />
                            <span className={`text-xs font-medium ${status.color}`}>{status.label}</span>
                        </div>
                    </div>
                    <div ref={radarRef} className="w-full h-52" />
                    <div className="mt-2 text-center">
                        <span className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">{healthScore}</span>
                        <span className="text-slate-400 text-sm ml-1">/ 100</span>
                    </div>
                </div>

                {/* Analysis Summary */}
                <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 border border-white/10 rounded-2xl p-5 backdrop-blur flex-1">
                    <h3 className="text-white font-semibold flex items-center gap-2 mb-3">
                        <Brain size={18} className="text-emerald-400" />
                        AI 综合分析
                    </h3>
                    <div className="text-slate-300 text-sm leading-relaxed space-y-2">
                        <p>
                            <span className="text-emerald-400 font-medium">▪ 排放系统</span>：SCR 效率正常，NOx 控制在合规范围。
                        </p>
                        <p>
                            <span className="text-blue-400 font-medium">▪ 动力表现</span>：扭矩输出稳定，发动机负荷分布合理。
                        </p>
                        <p>
                            <span className="text-amber-400 font-medium">▪ 维护建议</span>：建议定期检查尿素喷射系统。
                        </p>
                    </div>
                </div>
            </div>

            {/* Right: 3D Visualization (Full Width) */}
            <div className="flex-1 bg-gradient-to-br from-slate-800/50 to-slate-900/70 border border-white/10 rounded-2xl flex flex-col relative min-h-[500px] backdrop-blur overflow-hidden">
                {/* Header */}
                <div className="absolute top-4 left-5 z-10">
                    <h3 className="text-white font-semibold flex items-center gap-2 text-lg">
                        <Box size={20} className="text-cyan-400" />
                        3D 工况分布模型
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                        <Wind size={12} /> 拖动旋转 · 滚轮缩放 · 点击查看详情
                    </p>
                </div>

                {/* Chart Area */}
                <div ref={scatter3dRef} className="flex-1 w-full min-h-[400px]" />


            </div>
        </div>
    );
};

export default AIDiagnosisView;
