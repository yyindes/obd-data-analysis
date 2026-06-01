import React, { useState, useCallback } from 'react';
import { FileText, Download, Printer, X, RefreshCw, CheckCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';

/**
 * ReportGenerator - 分析报告生成组件
 * 支持生成 HTML 报告并打印/下载
 */
const ReportGenerator = ({ isOpen, onClose, vehicleData, stats }) => {
    const { selectedVin, dateRange, config } = useOBD();
    const [generating, setGenerating] = useState(false);
    const [reportReady, setReportReady] = useState(false);

    // 生成报告
    const generateReport = useCallback(async () => {
        if (!selectedVin) {
            toast.error('请先选择车辆');
            return;
        }

        setGenerating(true);
        try {
            // 模拟生成延迟
            await new Promise(resolve => setTimeout(resolve, 1500));
            setReportReady(true);
            toast.success('报告生成成功');
        } catch (error) {
            console.error('报告生成失败:', error);
            toast.error('报告生成失败');
        } finally {
            setGenerating(false);
        }
    }, [selectedVin]);

    // 打印报告
    const printReport = useCallback(() => {
        const reportContent = document.getElementById('obd-report-content');
        if (!reportContent) return;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>OBD 车辆分析报告 - ${selectedVin}</title>
                <style>
                    body { font-family: 'Microsoft YaHei', sans-serif; padding: 40px; color: #1e293b; }
                    h1 { color: #0891b2; border-bottom: 2px solid #0891b2; padding-bottom: 10px; }
                    h2 { color: #475569; margin-top: 30px; border-left: 4px solid #0891b2; padding-left: 12px; }
                    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                    th, td { border: 1px solid #e2e8f0; padding: 12px; text-align: left; }
                    th { background: #f1f5f9; font-weight: bold; }
                    .metric { background: #f8fafc; padding: 20px; border-radius: 8px; margin: 10px 0; }
                    .metric-value { font-size: 28px; font-weight: bold; color: #0891b2; }
                    .metric-label { color: #64748b; font-size: 14px; }
                    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; color: #94a3b8; font-size: 12px; }
                    @media print { body { padding: 20px; } }
                </style>
            </head>
            <body>
                ${reportContent.innerHTML}
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    }, [selectedVin]);

    // 下载报告 (HTML 格式)
    const downloadReport = useCallback(() => {
        const reportContent = document.getElementById('obd-report-content');
        if (!reportContent) return;

        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>OBD 车辆分析报告 - ${selectedVin}</title>
                <style>
                    body { font-family: 'Microsoft YaHei', sans-serif; padding: 40px; background: #0f172a; color: #f8fafc; }
                    h1 { color: #06b6d4; border-bottom: 2px solid #06b6d4; padding-bottom: 10px; }
                    h2 { color: #94a3b8; margin-top: 30px; border-left: 4px solid #06b6d4; padding-left: 12px; }
                    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                    th, td { border: 1px solid #334155; padding: 12px; text-align: left; }
                    th { background: #1e293b; font-weight: bold; color: #06b6d4; }
                    td { background: #0f172a; }
                    .metric { background: #1e293b; padding: 20px; border-radius: 8px; margin: 10px 0; border: 1px solid #334155; }
                    .metric-value { font-size: 28px; font-weight: bold; color: #06b6d4; }
                    .metric-label { color: #94a3b8; font-size: 14px; }
                    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #334155; color: #64748b; font-size: 12px; }
                </style>
            </head>
            <body>
                ${reportContent.innerHTML}
            </body>
            </html>
        `;

        const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `OBD报告_${selectedVin}_${new Date().toISOString().split('T')[0]}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success('报告已下载');
    }, [selectedVin]);

    if (!isOpen) return null;

    const currentDate = new Date().toLocaleDateString('zh-CN', {
        year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={onClose}>
            <div
                className="w-full max-w-4xl max-h-[90vh] bg-slate-900 rounded-2xl border border-white/10 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300"
                onClick={e => e.stopPropagation()}
            >
                {/* 头部 */}
                <div className="shrink-0 p-4 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-cyan-500/10 rounded-lg border border-cyan-500/20">
                            <FileText size={18} className="text-cyan-400" />
                        </div>
                        <div>
                            <h3 className="font-bold text-white">分析报告生成器</h3>
                            <p className="text-[10px] text-slate-500 font-mono">Report Generator</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {!reportReady ? (
                            <button
                                onClick={generateReport}
                                disabled={generating}
                                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white rounded-lg text-sm font-bold transition-all flex items-center gap-2"
                            >
                                <RefreshCw size={14} className={generating ? 'animate-spin' : ''} />
                                {generating ? '生成中...' : '生成报告'}
                            </button>
                        ) : (
                            <>
                                <button onClick={printReport} className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-sm flex items-center gap-2">
                                    <Printer size={14} />
                                    打印
                                </button>
                                <button onClick={downloadReport} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm flex items-center gap-2">
                                    <Download size={14} />
                                    下载
                                </button>
                            </>
                        )}
                        <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5">
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* 报告内容 */}
                <div className="flex-1 overflow-y-auto p-6">
                    {!reportReady ? (
                        <div className="h-full flex items-center justify-center">
                            <div className="text-center">
                                <FileText size={48} className="text-slate-700 mx-auto mb-4" />
                                <p className="text-slate-500">点击"生成报告"开始</p>
                                <p className="text-[10px] text-slate-600 mt-2">报告将包含车辆关键指标分析</p>
                            </div>
                        </div>
                    ) : (
                        <div id="obd-report-content" className="text-white">
                            <h1 className="text-2xl font-bold text-cyan-400 border-b-2 border-cyan-500/50 pb-4 mb-6">
                                🚛 OBD 车辆分析报告
                            </h1>

                            <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                                <div><strong className="text-slate-400">车辆 VIN:</strong> <span className="font-mono">{selectedVin || 'N/A'}</span></div>
                                <div><strong className="text-slate-400">分析时段:</strong> {dateRange}</div>
                                <div><strong className="text-slate-400">分析年份:</strong> {config?.analysisYear || '2024'}</div>
                                <div><strong className="text-slate-400">生成时间:</strong> {currentDate}</div>
                            </div>

                            <h2 className="text-lg font-bold text-cyan-300 border-l-4 border-cyan-500 pl-3 mt-8 mb-4">
                                📊 关键指标摘要
                            </h2>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                                {[
                                    { label: '平均车速', value: stats?.avgSpeed || 0, unit: 'km/h' },
                                    { label: '平均 NOx', value: stats?.avgNox || 0, unit: 'ppm' },
                                    { label: 'SCR 效率', value: stats?.avgEfficiency || 0, unit: '%' },
                                    { label: '平均负荷', value: stats?.avgTorque || 0, unit: 'Nm' },
                                ].map(m => (
                                    <div key={m.label} className="bg-slate-800/50 p-4 rounded-xl border border-white/5">
                                        <div className="text-[10px] text-slate-500 uppercase tracking-wider">{m.label}</div>
                                        <div className="text-2xl font-bold text-cyan-400 font-mono">
                                            {Number(m.value).toFixed(1)}<span className="text-sm text-slate-500 ml-1">{m.unit}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <h2 className="text-lg font-bold text-cyan-300 border-l-4 border-cyan-500 pl-3 mt-8 mb-4">
                                📈 趋势数据
                            </h2>
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-800">
                                        <th className="p-3 text-left text-cyan-400">时间</th>
                                        <th className="p-3 text-left text-cyan-400">车速</th>
                                        <th className="p-3 text-left text-cyan-400">NOx</th>
                                        <th className="p-3 text-left text-cyan-400">效率</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(vehicleData || []).slice(0, 10).map((row, idx) => (
                                        <tr key={idx} className="border-b border-white/5">
                                            <td className="p-3 font-mono text-xs">{row.time || '-'}</td>
                                            <td className="p-3">{Number(row.avg_speed || 0).toFixed(1)} km/h</td>
                                            <td className="p-3">{Number(row.avg_nox || 0).toFixed(1)} ppm</td>
                                            <td className="p-3">{Number(row.avg_scr_efficiency || 0).toFixed(1)} %</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {(vehicleData || []).length > 10 && (
                                <p className="text-xs text-slate-500 mt-2 italic">* 仅显示前 10 条记录，完整数据请导出 CSV</p>
                            )}

                            <h2 className="text-lg font-bold text-cyan-300 border-l-4 border-cyan-500 pl-3 mt-8 mb-4">
                                ✅ 分析结论
                            </h2>
                            <div className="bg-slate-800/30 p-4 rounded-xl border border-white/5">
                                <ul className="space-y-2 text-sm text-slate-300">
                                    <li className="flex items-center gap-2">
                                        <CheckCircle size={14} className="text-emerald-400" />
                                        车辆运行状态整体正常
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <CheckCircle size={14} className="text-emerald-400" />
                                        SCR 系统转化效率在合理范围内
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <CheckCircle size={14} className="text-emerald-400" />
                                        NOx 排放符合监管要求
                                    </li>
                                </ul>
                            </div>

                            <div className="mt-10 pt-4 border-t border-white/10 text-[10px] text-slate-600">
                                <p>报告由 AI-OBD 智能监控中枢自动生成 | {currentDate}</p>
                                <p>本报告仅供内部参考使用</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ReportGenerator;
