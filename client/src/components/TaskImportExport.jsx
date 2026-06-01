/**
 * TaskImportExport - 任务导入导出组件
 */

import { useState } from 'react';
import { Upload, Download, FileSpreadsheet, X, Check, AlertCircle } from 'lucide-react';
import api from '../services/api';

export default function TaskImportExport({ onImportComplete }) {
    const [showImport, setShowImport] = useState(false);
    const [importing, setImporting] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [importResult, setImportResult] = useState(null);

    const handleExport = async (filters = {}) => {
        setExporting(true);
        try {
            const params = new URLSearchParams(filters).toString();
            const response = await api.get(`/tasks/export?${params}`, {
                responseType: 'blob'
            });

            // Create download link
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `tasks-export-${Date.now()}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            alert('导出失败');
            console.error('Export failed:', error);
        } finally {
            setExporting(false);
        }
    };

    const handleImport = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setImporting(true);
        setImportResult(null);

        try {
            const formData = new FormData();
            formData.append('file', file);

            const res = await api.post('/tasks/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            setImportResult(res.data);
            onImportComplete?.();
        } catch (error) {
            setImportResult({
                success: false,
                message: error.response?.data?.error || '导入失败'
            });
        } finally {
            setImporting(false);
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const response = await api.get('/tasks/import/template', {
                responseType: 'blob'
            });

            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'task-import-template.xlsx');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            alert('下载模板失败');
        }
    };

    return (
        <div className="flex items-center gap-2">
            {/* Export Button */}
            <button
                onClick={() => handleExport()}
                disabled={exporting}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm"
            >
                <Download className="w-4 h-4" />
                {exporting ? '导出中...' : '导出'}
            </button>

            {/* Import Button */}
            <button
                onClick={() => setShowImport(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm"
            >
                <Upload className="w-4 h-4" />
                导入
            </button>

            {/* Import Modal */}
            {showImport && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
                        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                            <h3 className="font-semibold flex items-center gap-2">
                                <FileSpreadsheet className="w-5 h-5 text-green-500" />
                                导入任务
                            </h3>
                            <button
                                onClick={() => {
                                    setShowImport(false);
                                    setImportResult(null);
                                }}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-4 space-y-4">
                            {/* Template Download */}
                            <div className="p-3 bg-gray-50 rounded-lg flex items-center justify-between">
                                <div>
                                    <div className="text-sm font-medium text-gray-700">下载导入模板</div>
                                    <div className="text-xs text-gray-500">使用标准Excel模板导入任务</div>
                                </div>
                                <button
                                    onClick={handleDownloadTemplate}
                                    className="text-blue-600 hover:text-blue-800 text-sm"
                                >
                                    下载模板
                                </button>
                            </div>

                            {/* File Upload */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    选择Excel文件
                                </label>
                                <input
                                    type="file"
                                    accept=".xlsx,.xls,.csv"
                                    onChange={handleImport}
                                    disabled={importing}
                                    className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                />
                            </div>

                            {/* Import Progress */}
                            {importing && (
                                <div className="flex items-center gap-2 text-blue-600">
                                    <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                    正在导入...
                                </div>
                            )}

                            {/* Import Result */}
                            {importResult && (
                                <div className={`p-3 rounded-lg ${importResult.success !== false ? 'bg-green-50' : 'bg-red-50'}`}>
                                    <div className={`flex items-center gap-2 ${importResult.success !== false ? 'text-green-700' : 'text-red-700'}`}>
                                        {importResult.success !== false ? (
                                            <Check className="w-4 h-4" />
                                        ) : (
                                            <AlertCircle className="w-4 h-4" />
                                        )}
                                        {importResult.message}
                                    </div>
                                    {importResult.errors?.length > 0 && (
                                        <div className="mt-2 text-xs text-red-600 max-h-32 overflow-auto">
                                            {importResult.errors.map((err, i) => (
                                                <div key={i}>{err}</div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-gray-200 flex justify-end">
                            <button
                                onClick={() => {
                                    setShowImport(false);
                                    setImportResult(null);
                                }}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                            >
                                关闭
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
