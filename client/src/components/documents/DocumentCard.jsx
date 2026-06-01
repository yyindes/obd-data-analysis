import { Link } from 'react-router-dom';
import {
    FileText, FileSpreadsheet, FileImage, FileCode, File,
    Star, Eye, MoreHorizontal, RefreshCw, Trash2, Clock,
    CheckCircle, AlertCircle, Loader, CheckSquare
} from 'lucide-react';

/**
 * 文档卡片组件 - 用于列表视图中的单个文档项
 */
export function DocumentTableRow({
    doc,
    index,
    batchMode,
    selectedDocs = [],
    currentCategory,
    user,
    onToggleSelect,
    onFavorite,
    onReparse,
    formatDate,
    reparsingDocs = []
}) {
    // 根据文件类型返回图标和颜色
    const getFileIcon = () => {
        const type = doc.file_type?.toLowerCase();
        if (type === '.pdf') return { icon: FileText, color: 'text-red-500', bg: 'bg-red-50' };
        if (['.doc', '.docx'].includes(type)) return { icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50' };
        if (['.xls', '.xlsx', '.csv'].includes(type)) return { icon: FileSpreadsheet, color: 'text-green-500', bg: 'bg-green-50' };
        if (['.png', '.jpg', '.jpeg', '.gif'].includes(type)) return { icon: FileImage, color: 'text-purple-500', bg: 'bg-purple-50' };
        if (['.md', '.txt'].includes(type)) return { icon: FileCode, color: 'text-gray-500', bg: 'bg-gray-50' };
        return { icon: File, color: 'text-gray-400', bg: 'bg-gray-50' };
    };

    const fileStyle = getFileIcon();
    const FileIcon = fileStyle.icon;
    const isReparsing = reparsingDocs.includes(doc.id);

    return (
        <tr
            onClick={(e) => {
                if (batchMode) {
                    onToggleSelect(doc.id, e);
                }
            }}
            className={`hover:bg-blue-50/50 transition-all duration-200 ${batchMode
                    ? (selectedDocs.includes(doc.id) ? 'bg-blue-50' : 'cursor-pointer')
                    : ''
                }`}
        >
            {batchMode && (
                <td className="px-3 py-2">
                    <div className="flex items-center justify-center">
                        {selectedDocs.includes(doc.id) ? (
                            <CheckSquare size={18} className="text-blue-600" />
                        ) : (
                            <div className="w-4 h-4 border-2 border-gray-300 rounded" />
                        )}
                    </div>
                </td>
            )}
            <td className="text-center px-2 py-2 text-xs text-gray-400">{index + 1}</td>
            <td className="pl-4 pr-3 py-2">
                <Link
                    to={`/documents/${doc.id}`}
                    onClick={(e) => batchMode && e.preventDefault()}
                    className="flex items-center gap-3 group"
                >
                    <div className={`p-2 rounded-lg ${fileStyle.bg}`}>
                        <FileIcon size={18} className={fileStyle.color} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                            <h3 className="font-medium text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                                {doc.title || doc.original_filename}
                            </h3>
                        </div>
                        <p className="text-xs text-gray-400 truncate mt-0.5">{doc.original_filename}</p>
                    </div>
                </Link>
            </td>
            {!currentCategory && (
                <td className="text-center px-3 py-2">
                    {doc.category_name ? (
                        <span
                            className="px-2 py-1 rounded text-xs font-medium"
                            style={{
                                backgroundColor: `${doc.category_color || '#3B82F6'}15`,
                                color: doc.category_color || '#3B82F6'
                            }}
                        >
                            {doc.category_icon || '📁'} {doc.category_name}
                        </span>
                    ) : (
                        <span className="text-gray-400 text-xs">未分类</span>
                    )}
                </td>
            )}
            <td className="text-center px-3 py-2">
                <span className="text-xs text-gray-600">{doc.uploader_name || '系统'}</span>
            </td>
            <td className="text-center px-3 py-2 hidden sm:table-cell">
                <span className="text-xs text-gray-400">{formatDate(doc.created_at)}</span>
            </td>
            <td className="text-center px-3 py-2 hidden xl:table-cell">
                <span className="text-xs text-gray-400">
                    {doc.file_size ? (doc.file_size / 1024 / 1024).toFixed(1) + 'MB' : '-'}
                </span>
            </td>
            <td className="text-center px-3 py-2 hidden lg:table-cell">
                {doc.content_length > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-600 text-xs rounded-full">
                        <CheckCircle size={12} /> 已解析
                    </span>
                ) : doc.parse_status === 'pending' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-50 text-yellow-600 text-xs rounded-full">
                        <Clock size={12} /> 排队中
                    </span>
                ) : doc.parse_status === 'processing' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-600 text-xs rounded-full">
                        <Loader size={12} className="animate-spin" /> 解析中
                    </span>
                ) : doc.parse_status === 'failed' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-600 text-xs rounded-full">
                        <AlertCircle size={12} /> 失败
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-50 text-gray-400 text-xs rounded-full">
                        <Clock size={12} /> 待解析
                    </span>
                )}
            </td>
            <td className="text-center px-3 py-2 hidden md:table-cell">
                <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                    <Eye size={12} /> {doc.view_count || 0}
                </span>
            </td>
            {!batchMode && (
                <td className="text-center px-3 py-2">
                    <button
                        onClick={(e) => onFavorite(doc.id, e)}
                        className="p-1 hover:bg-yellow-50 rounded transition-colors"
                    >
                        <Star
                            size={16}
                            className={doc.is_favorite ? 'text-yellow-500 fill-yellow-500' : 'text-gray-300 hover:text-yellow-400'}
                        />
                    </button>
                </td>
            )}
            {!batchMode && (user?.role === 'admin' || user?.role === 'superadmin') && (
                <td className="text-center px-3 py-2">
                    <div className="relative group">
                        <button className="p-1 hover:bg-gray-100 rounded transition-colors">
                            <MoreHorizontal size={16} className="text-gray-400" />
                        </button>
                        <div className="absolute right-0 top-full mt-1 bg-white shadow-lg rounded-lg border py-1 hidden group-hover:block z-10 min-w-[100px]">
                            <button
                                onClick={(e) => onReparse(doc.id, doc.title, e)}
                                disabled={isReparsing}
                                className="w-full px-3 py-1.5 text-left text-xs hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50"
                            >
                                <RefreshCw size={12} className={isReparsing ? 'animate-spin' : ''} />
                                {isReparsing ? '解析中...' : '重新解析'}
                            </button>
                        </div>
                    </div>
                </td>
            )}
        </tr>
    );
}

/**
 * 文档网格卡片
 */
export function DocumentGridCard({
    doc,
    batchMode,
    selectedDocs = [],
    user,
    onToggleSelect,
    onFavorite,
    formatDate
}) {
    const getFileIcon = () => {
        const type = doc.file_type?.toLowerCase();
        if (type === '.pdf') return { icon: FileText, color: 'text-red-500', bg: 'bg-red-50' };
        if (['.doc', '.docx'].includes(type)) return { icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50' };
        if (['.xls', '.xlsx', '.csv'].includes(type)) return { icon: FileSpreadsheet, color: 'text-green-500', bg: 'bg-green-50' };
        if (['.png', '.jpg', '.jpeg', '.gif'].includes(type)) return { icon: FileImage, color: 'text-purple-500', bg: 'bg-purple-50' };
        if (['.md', '.txt'].includes(type)) return { icon: FileCode, color: 'text-gray-500', bg: 'bg-gray-50' };
        return { icon: File, color: 'text-gray-400', bg: 'bg-gray-50' };
    };

    const fileStyle = getFileIcon();
    const FileIcon = fileStyle.icon;

    return (
        <div
            onClick={(e) => batchMode && onToggleSelect(doc.id, e)}
            className={`bg-white rounded-xl border p-4 hover:shadow-md transition-all cursor-pointer ${batchMode && selectedDocs.includes(doc.id) ? 'ring-2 ring-blue-500' : ''
                }`}
        >
            <Link
                to={batchMode ? '#' : `/documents/${doc.id}`}
                onClick={(e) => batchMode && e.preventDefault()}
            >
                <div className="flex items-start gap-3">
                    <div className={`p-3 rounded-lg ${fileStyle.bg}`}>
                        <FileIcon size={24} className={fileStyle.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 truncate">{doc.title || doc.original_filename}</h3>
                        <p className="text-xs text-gray-400 mt-1">{formatDate(doc.created_at)}</p>
                    </div>
                    {!batchMode && (
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onFavorite(doc.id, e);
                            }}
                            className="p-1 hover:bg-yellow-50 rounded"
                        >
                            <Star
                                size={16}
                                className={doc.is_favorite ? 'text-yellow-500 fill-yellow-500' : 'text-gray-300'}
                            />
                        </button>
                    )}
                </div>
            </Link>
        </div>
    );
}

export default { DocumentTableRow, DocumentGridCard };
