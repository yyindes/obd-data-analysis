import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    Stamp, Plus, Search, Clock, CheckCircle, X, AlertCircle,
    FileText, Building, User, Calendar, Eye
} from 'lucide-react';
import toast from 'react-hot-toast';

// 用印类型
const SEAL_TYPES = {
    company: { label: '公章', color: 'bg-red-100 text-red-600' },
    contract: { label: '合同章', color: 'bg-blue-100 text-blue-600' },
    finance: { label: '财务章', color: 'bg-green-100 text-green-600' },
    hr: { label: '人事章', color: 'bg-purple-100 text-purple-600' }
};

export default function SealList() {
    const { user } = useAuth();
    const [applications, setApplications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({
        seal_type: 'company',
        document_name: '',
        copies: 1,
        reason: ''
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            setApplications([
                { id: 1, applicant: '张三', seal_type: 'company', document_name: '合作协议', copies: 2, status: 'pending', created_at: '2024-01-20' },
                { id: 2, applicant: '李四', seal_type: 'contract', document_name: '采购合同', copies: 3, status: 'approved', created_at: '2024-01-19' },
                { id: 3, applicant: '王五', seal_type: 'finance', document_name: '发票申请', copies: 1, status: 'completed', created_at: '2024-01-18' }
            ]);
        } catch (error) {
            toast.error('加载失败');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!form.document_name) {
            toast.error('请填写文件名称');
            return;
        }
        toast.success('用印申请提交成功');
        setShowModal(false);
        loadData();
    };

    const handleApprove = async (id, approved) => {
        toast.success(approved ? '已批准' : '已拒绝');
        loadData();
    };

    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    return (
        <div className="space-y-6">
            {/* 标题 */}
            <div className="relative bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 rounded-xl"><Stamp size={32} /></div>
                        <div>
                            <h1 className="text-2xl font-bold">印章管理</h1>
                            <p className="text-white/80 mt-1">印章登记、用印申请、用印记录</p>
                        </div>
                    </div>
                    <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl">
                        <Plus size={18} /><span>用印申请</span>
                    </button>
                </div>
            </div>

            {/* 印章概览 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Object.entries(SEAL_TYPES).map(([key, val]) => (
                    <div key={key} className="bg-white rounded-xl border p-4 flex items-center gap-3">
                        <div className={`p-3 rounded-lg ${val.color}`}><Stamp size={20} /></div>
                        <div><div className="font-medium text-gray-900">{val.label}</div><div className="text-sm text-gray-500">在库</div></div>
                    </div>
                ))}
            </div>

            {/* 申请列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-red-500 border-t-transparent" />
                </div>
            ) : (
                <div className="bg-white rounded-xl border overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">申请人</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">印章类型</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">文件名称</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">份数</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">状态</th>
                                {isAdmin && <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">操作</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {applications.map(app => (
                                <tr key={app.id} className="hover:bg-gray-50">
                                    <td className="px-4 py-3 font-medium">{app.applicant}</td>
                                    <td className="text-center px-4 py-3">
                                        <span className={`px-2 py-1 text-xs rounded-full ${SEAL_TYPES[app.seal_type]?.color}`}>
                                            {SEAL_TYPES[app.seal_type]?.label}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">{app.document_name}</td>
                                    <td className="text-center px-4 py-3">{app.copies}</td>
                                    <td className="text-center px-4 py-3">
                                        <span className={`px-2 py-1 text-xs rounded-full ${app.status === 'pending' ? 'bg-yellow-100 text-yellow-600' :
                                                app.status === 'approved' ? 'bg-green-100 text-green-600' :
                                                    'bg-blue-100 text-blue-600'
                                            }`}>
                                            {app.status === 'pending' ? '待审批' : app.status === 'approved' ? '已批准' : '已用印'}
                                        </span>
                                    </td>
                                    {isAdmin && (
                                        <td className="text-center px-4 py-3">
                                            {app.status === 'pending' && (
                                                <div className="flex items-center justify-center gap-2">
                                                    <button onClick={() => handleApprove(app.id, true)} className="px-3 py-1 bg-green-500 text-white text-xs rounded">批准</button>
                                                    <button onClick={() => handleApprove(app.id, false)} className="px-3 py-1 bg-red-500 text-white text-xs rounded">拒绝</button>
                                                </div>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* 申请弹窗 */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md">
                        <div className="p-6 border-b flex items-center justify-between">
                            <h2 className="text-xl font-bold">用印申请</h2>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 rounded-lg"><X size={20} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">印章类型</label>
                                <select value={form.seal_type} onChange={(e) => setForm({ ...form, seal_type: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                                    {Object.entries(SEAL_TYPES).map(([key, val]) => (<option key={key} value={key}>{val.label}</option>))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">文件名称 *</label>
                                <input type="text" value={form.document_name} onChange={(e) => setForm({ ...form, document_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">用印份数</label>
                                <input type="number" value={form.copies} onChange={(e) => setForm({ ...form, copies: parseInt(e.target.value) || 1 })} className="w-full px-3 py-2 border rounded-lg" min="1" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">用途说明</label>
                                <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} />
                            </div>
                        </div>
                        <div className="p-6 border-t flex justify-end gap-3">
                            <button onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-lg">取消</button>
                            <button onClick={handleSubmit} className="px-4 py-2 bg-red-500 text-white rounded-lg">提交申请</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
