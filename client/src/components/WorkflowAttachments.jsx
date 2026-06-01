import React, { useState, useEffect, useRef } from 'react';
import { Paperclip, Download, Trash2, FileText, Image, File, AlertCircle, X, Loader2 } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';

const WorkflowAttachments = ({ requestId, requestStatus, readOnly = false }) => {
    const { token, user } = useAuth();
    const [attachments, setAttachments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState(null);
    const fileInputRef = useRef(null);

    const fetchAttachments = async () => {
        try {
            const response = await axios.get(`/api/workflow/${requestId}/attachments`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setAttachments(response.data.data);
            setError(null);
        } catch (err) {
            console.error('Failed to fetch attachments:', err);
            setError('无法加载附件列表');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (requestId) {
            fetchAttachments();
        }
    }, [requestId]);

    const handleFileSelect = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validation: 50MB
        if (file.size > 50 * 1024 * 1024) {
            alert('文件大小不能超过 50MB');
            return;
        }

        const formData = new FormData();
        formData.append('file', file);

        setUploading(true);
        try {
            await axios.post(`/api/workflow/${requestId}/attachments`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    Authorization: `Bearer ${token}`
                }
            });
            await fetchAttachments();
            if (fileInputRef.current) fileInputRef.current.value = '';
        } catch (err) {
            console.error('Upload failed:', err);
            alert('上传失败: ' + (err.response?.data?.error || err.message));
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (attachId) => {
        if (!window.confirm('确定要删除此附件吗？')) return;

        try {
            await axios.delete(`/api/workflow/attachments/${attachId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setAttachments(prev => prev.filter(a => a.id !== attachId));
        } catch (err) {
            console.error('Delete failed:', err);
            alert('删除失败: ' + (err.response?.data?.error || err.message));
        }
    };

    const handleDownload = async (attachId, fileName) => {
        try {
            const response = await axios.get(`/api/workflow/attachments/${attachId}/download`, {
                headers: { Authorization: `Bearer ${token}` },
                responseType: 'blob'
            });

            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', fileName);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            console.error('Download failed:', err);
            alert('下载失败');
        }
    };

    const getFileIcon = (fileType) => {
        if (fileType?.startsWith('image/')) return <Image size={18} className="text-purple-500" />;
        if (fileType?.includes('pdf')) return <FileText size={18} className="text-red-500" />;
        return <File size={18} className="text-blue-500" />;
    };

    const formatSize = (bytes) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    // Determine if current user can add/delete
    // Can edit if: NOT readOnly AND (requestStatus is draft/pending OR is_admin)
    // Actually simpler: if readOnly, deny. Else, let backend enforce or just allow.
    // Usually only applicant can upload in 'pending'? Or active approvers?
    // Let's allow upload if component is not explicitly readOnly (detail page usually readOnly for non-participants?)
    // Logic: Request Detail usually allows adding attachments if you are participant.
    // We'll trust parent to set readOnly.
    const canEdit = !readOnly && (requestStatus === 'pending' || requestStatus === 'draft' || user?.role === 'admin');

    if (loading) return <div className="p-4 text-center text-gray-400 text-xs">加载附件中...</div>;

    return (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mt-4">
            <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm uppercase tracking-wider">
                    <Paperclip size={16} className="text-orange-500" /> 附件 ({attachments.length})
                </h3>
                {canEdit && (
                    <div>
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileSelect}
                            className="hidden"
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploading}
                            className="text-xs bg-orange-50 text-orange-600 hover:bg-orange-100 px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center gap-1"
                        >
                            {uploading ? <Loader2 size={12} className="animate-spin" /> : <Paperclip size={12} />}
                            {uploading ? '上传中...' : '上传附件'}
                        </button>
                    </div>
                )}
            </div>

            {attachments.length === 0 ? (
                <div className="text-center py-6 bg-gray-50/50 rounded-xl border border-dashed border-gray-100">
                    <p className="text-xs text-gray-400">暂无附件</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-2">
                    {attachments.map(file => (
                        <div key={file.id} className="flex items-center justify-between p-3 bg-gray-50/50 hover:bg-orange-50/30 rounded-xl border border-gray-100 transition-colors group">
                            <div className="flex items-center gap-3 overflow-hidden">
                                <div className="p-2 bg-white rounded-lg shadow-sm">
                                    {getFileIcon(file.file_type)}
                                </div>
                                <div className="flex flex-col min-w-0">
                                    <span className="text-sm font-medium text-gray-700 truncate block max-w-[200px]" title={file.file_name}>
                                        {file.file_name}
                                    </span>
                                    <div className="flex items-center gap-2 text-[10px] text-gray-400">
                                        <span>{formatSize(file.file_size)}</span>
                                        <span>•</span>
                                        <span>{file.uploaded_by_name}</span>
                                        <span>•</span>
                                        <span>{new Date(file.created_at).toLocaleDateString()}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => handleDownload(file.id, file.file_name)}
                                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="下载"
                                >
                                    <Download size={14} />
                                </button>
                                {canEdit && (user?.id === file.uploaded_by || user?.role === 'admin') && (
                                    <button
                                        onClick={() => handleDelete(file.id)}
                                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                        title="删除"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default WorkflowAttachments;
