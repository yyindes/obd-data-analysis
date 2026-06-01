import React from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';

/**
 * ExportButton - 通用数据导出按钮组件
 * @param {Array} data - 要导出的数据数组
 * @param {string} filename - 导出文件名（不含扩展名）
 * @param {Array} columns - 列配置，格式: [{ key: 'fieldName', label: '显示名' }, ...]
 * @param {string} className - 额外的 CSS 类名
 */
const ExportButton = ({ data, filename = 'export', columns, className = '' }) => {
    const [showMenu, setShowMenu] = React.useState(false);
    const menuRef = React.useRef(null);

    // 点击外部关闭菜单
    React.useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setShowMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // 导出为 CSV
    const exportCSV = () => {
        if (!data || data.length === 0) return;

        const cols = columns || Object.keys(data[0]).map(k => ({ key: k, label: k }));
        const headers = cols.map(c => c.label).join(',');
        const rows = data.map(row =>
            cols.map(c => {
                let val = row[c.key];
                if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
                    val = `"${val.replace(/"/g, '""')}"`;
                }
                return val ?? '';
            }).join(',')
        ).join('\n');

        const csv = '\uFEFF' + headers + '\n' + rows; // BOM for Excel UTF-8
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        downloadBlob(blob, `${filename}.csv`);
        setShowMenu(false);
    };

    // 导出为 Excel (简易 HTML 表格格式)
    const exportExcel = () => {
        if (!data || data.length === 0) return;

        const cols = columns || Object.keys(data[0]).map(k => ({ key: k, label: k }));
        const headerRow = cols.map(c => `<th style="background:#1e293b;color:#f8fafc;padding:8px;border:1px solid #334155;">${c.label}</th>`).join('');
        const dataRows = data.map(row =>
            '<tr>' + cols.map(c => `<td style="padding:6px;border:1px solid #334155;">${row[c.key] ?? ''}</td>`).join('') + '</tr>'
        ).join('');

        const html = `
            <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
            <head><meta charset="UTF-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
            <x:Name>Sheet1</x:Name><x:WorksheetOptions><x:Selected/></x:WorksheetOptions></x:ExcelWorksheet>
            </x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head>
            <body><table border="1">${'<tr>' + headerRow + '</tr>'}${dataRows}</table></body></html>
        `;

        const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        downloadBlob(blob, `${filename}.xls`);
        setShowMenu(false);
    };

    const downloadBlob = (blob, name) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const hasData = data && data.length > 0;

    return (
        <div className={`relative ${className}`} ref={menuRef}>
            <button
                onClick={() => setShowMenu(!showMenu)}
                disabled={!hasData}
                className={`p-1.5 rounded-lg border transition-all flex items-center gap-1 text-xs font-medium
                    ${hasData
                        ? 'border-transparent text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10'
                        : 'border-transparent text-slate-600 cursor-not-allowed opacity-50'}`}
                title={hasData ? '导出数据' : '无数据可导出'}
            >
                <Download size={14} />
            </button>

            {showMenu && hasData && (
                <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-white/10 rounded-lg shadow-xl z-50 py-1 min-w-[120px] animate-in fade-in zoom-in-95 origin-top-right">
                    <button
                        onClick={exportCSV}
                        className="w-full px-3 py-2 text-left text-sm text-slate-300 hover:bg-slate-700 hover:text-white flex items-center gap-2 transition-colors"
                    >
                        <Download size={14} />
                        导出 CSV
                    </button>
                    <button
                        onClick={exportExcel}
                        className="w-full px-3 py-2 text-left text-sm text-slate-300 hover:bg-slate-700 hover:text-white flex items-center gap-2 transition-colors"
                    >
                        <FileSpreadsheet size={14} />
                        导出 Excel
                    </button>
                </div>
            )}
        </div>
    );
};

export default ExportButton;
