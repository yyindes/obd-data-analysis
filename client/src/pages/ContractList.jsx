import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
    FileText, Plus, Search, Filter, Calendar, DollarSign, Clock,
    Building, User, CheckCircle, AlertCircle, MoreHorizontal,
    Edit, Trash2, Eye, X, FileSignature, AlertTriangle, ArrowRight
} from 'lucide-react';
import toast from 'react-hot-toast';

// 合同状态
const CONTRACT_STATUS = {
    draft: { label: '草稿', color: 'bg-gray-100 text-gray-600' },
    pending: { label: '待审批', color: 'bg-yellow-100 text-yellow-600' },
    approved: { label: '已审批', color: 'bg-blue-100 text-blue-600' },
    active: { label: '执行中', color: 'bg-green-100 text-green-600' },
    completed: { label: '已完成', color: 'bg-purple-100 text-purple-600' },
    terminated: { label: '已终止', color: 'bg-red-100 text-red-600' }
};

// 合同类型
const CONTRACT_TYPES = {
    sales: { label: '销售合同', color: 'text-green-600' },
    purchase: { label: '采购合同', color: 'text-blue-600' },
    service: { label: '服务合同', color: 'text-purple-600' },
    labor: { label: '劳动合同', color: 'text-orange-600' },
    lease: { label: '租赁合同', color: 'text-cyan-600' },
    other: { label: '其他合同', color: 'text-gray-600' }
};

export default function ContractList() {
    const { user } = useAuth();
    const [contracts, setContracts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [showDetail, setShowDetail] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterStatus, setFilterStatus] = useState('');

    const [form, setForm] = useState({
        title: '',
        contract_no: '',
        type: 'sales',
        party_a: '',
        party_b: '',
        amount: '',
        start_date: '',
        end_date: '',
        description: '',
        status: 'draft'
    });

    useEffect(() => {
        loadContracts();
    }, []);

    const loadContracts = async () => {
        setLoading(true);
        try {
            // 模拟数据
            setContracts([
                {
                    id: 1,
                    title: '2024年度办公设备采购合同',
                    contract_no: 'CG-2024-001',
                    type: 'purchase',
                    party_a: '本公司',
                    party_b: '某科技有限公司',
                    amount: 158000,
                    start_date: '2024-01-01',
                    end_date: '2024-12-31',
                    status: 'active',
                    created_by: '张三',
                    created_at: '2024-01-05'
                },
                {
                    id: 2,
                    title: '软件开发外包服务合同',
                    contract_no: 'FW-2024-003',
                    type: 'service',
                    party_a: '本公司',
                    party_b: '某软件公司',
                    amount: 320000,
                    start_date: '2024-02-01',
                    end_date: '2024-08-31',
                    status: 'pending',
                    created_by: '李四',
                    created_at: '2024-01-20'
                },
                {
                    id: 3,
                    title: '办公楼物业租赁合同',
                    contract_no: 'ZL-2024-001',
                    type: 'lease',
                    party_a: '某物业公司',
                    party_b: '本公司',
                    amount: 480000,
                    start_date: '2024-01-01',
                    end_date: '2025-12-31',
                    status: 'active',
                    created_by: '王五',
                    created_at: '2023-12-15'
                }
            ]);
        } catch (error) {
            toast.error('加载合同失败');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!form.title || !form.contract_no) {
            toast.error('请填写必填项');
            return;
        }
        try {
            toast.success('合同保存成功');
            setShowModal(false);
            loadContracts();
        } catch (error) {
            toast.error('保存失败');
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('确定删除此合同？')) return;
        try {
            toast.success('删除成功');
            loadContracts();
        } catch (error) {
            toast.error('删除失败');
        }
    };

    const filteredContracts = contracts.filter(c => {
        const matchSearch = c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            c.contract_no.toLowerCase().includes(searchQuery.toLowerCase());
        const matchType = !filterType || c.type === filterType;
        const matchStatus = !filterStatus || c.status === filterStatus;
        return matchSearch && matchType && matchStatus;
    });

    // 统计
    const stats = {
        total: contracts.length,
        active: contracts.filter(c => c.status === 'active').length,
        pending: contracts.filter(c => c.status === 'pending').length,
        totalAmount: contracts.reduce((sum, c) => sum + (c.amount || 0), 0)
    };

    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="relative bg-gradient-to-r from-slate-700 via-gray-700 to-zinc-700 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
                            <FileSignature size={32} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold">合同管理</h1>
                            <p className="text-white/80 mt-1">合同起草、审批、履行、归档</p>
                        </div>
                    </div>
                    <button
                        onClick={() => {
                            setForm({
                                title: '', contract_no: '', type: 'sales', party_a: '', party_b: '',
                                amount: '', start_date: '', end_date: '', description: '', status: 'draft'
                            });
                            setShowModal(true);
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                    >
                        <Plus size={18} />
                        <span>新建合同</span>
                    </button>
                </div>
            </div>

            {/* 统计卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-gray-800">{stats.total}</div>
                    <div className="text-sm text-gray-500">合同总数</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-green-600">{stats.active}</div>
                    <div className="text-sm text-gray-500">执行中</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
                    <div className="text-sm text-gray-500">待审批</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-blue-600">¥{(stats.totalAmount / 10000).toFixed(1)}万</div>
                    <div className="text-sm text-gray-500">合同总额</div>
                </div>
            </div>

            {/* 搜索筛选 */}
            <div className="flex gap-3 flex-wrap">
                <div className="flex-1 min-w-[200px] relative">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索合同名称或编号..."
                        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    className="px-4 py-2 border rounded-lg"
                >
                    <option value="">全部类型</option>
                    {Object.entries(CONTRACT_TYPES).map(([key, val]) => (
                        <option key={key} value={key}>{val.label}</option>
                    ))}
                </select>
                <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-4 py-2 border rounded-lg"
                >
                    <option value="">全部状态</option>
                    {Object.entries(CONTRACT_STATUS).map(([key, val]) => (
                        <option key={key} value={key}>{val.label}</option>
                    ))}
                </select>
            </div>

            {/* 合同列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
                </div>
            ) : (
                <div className="bg-white rounded-xl border overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">合同编号</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">合同名称</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">类型</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">签约方</th>
                                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">金额</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">状态</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">操作</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filteredContracts.map(contract => (
                                <tr key={contract.id} className="hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <span className="text-sm font-mono text-gray-600">{contract.contract_no}</span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-gray-900">{contract.title}</div>
                                        <div className="text-xs text-gray-500">{contract.start_date} ~ {contract.end_date}</div>
                                    </td>
                                    <td className="text-center px-4 py-3">
                                        <span className={`text-sm ${CONTRACT_TYPES[contract.type]?.color}`}>
                                            {CONTRACT_TYPES[contract.type]?.label}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="text-sm text-gray-600">{contract.party_b}</div>
                                    </td>
                                    <td className="text-right px-4 py-3">
                                        <span className="font-medium text-gray-900">¥{contract.amount?.toLocaleString()}</span>
                                    </td>
                                    <td className="text-center px-4 py-3">
                                        <span className={`px-2 py-1 text-xs rounded-full ${CONTRACT_STATUS[contract.status]?.color}`}>
                                            {CONTRACT_STATUS[contract.status]?.label}
                                        </span>
                                    </td>
                                    <td className="text-center px-4 py-3">
                                        <div className="flex items-center justify-center gap-1">
                                            <button
                                                onClick={() => setShowDetail(contract)}
                                                className="p-1.5 hover:bg-gray-100 rounded"
                                                title="查看详情"
                                            >
                                                <Eye size={16} className="text-gray-400" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(contract.id)}
                                                className="p-1.5 hover:bg-red-50 rounded"
                                                title="删除"
                                            >
                                                <Trash2 size={16} className="text-red-400" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {filteredContracts.length === 0 && (
                        <div className="text-center py-12 text-gray-500">
                            <FileText size={48} className="mx-auto mb-4 text-gray-300" />
                            <p>暂无合同</p>
                        </div>
                    )}
                </div>
            )}

            {/* 新建合同弹窗 */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b flex items-center justify-between">
                            <h2 className="text-xl font-bold">新建合同</h2>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">合同编号 *</label>
                                    <input
                                        type="text"
                                        value={form.contract_no}
                                        onChange={(e) => setForm({ ...form, contract_no: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg"
                                        placeholder="如：CG-2024-001"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">合同类型</label>
                                    <select
                                        value={form.type}
                                        onChange={(e) => setForm({ ...form, type: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg"
                                    >
                                        {Object.entries(CONTRACT_TYPES).map(([key, val]) => (
                                            <option key={key} value={key}>{val.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">合同名称 *</label>
                                <input
                                    type="text"
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">甲方</label>
                                    <input
                                        type="text"
                                        value={form.party_a}
                                        onChange={(e) => setForm({ ...form, party_a: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">乙方</label>
                                    <input
                                        type="text"
                                        value={form.party_b}
                                        onChange={(e) => setForm({ ...form, party_b: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">合同金额</label>
                                <input
                                    type="number"
                                    value={form.amount}
                                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                    placeholder="元"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">开始日期</label>
                                    <input
                                        type="date"
                                        value={form.start_date}
                                        onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">结束日期</label>
                                    <input
                                        type="date"
                                        value={form.end_date}
                                        onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">备注</label>
                                <textarea
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                    rows={3}
                                />
                            </div>
                        </div>
                        <div className="p-6 border-t flex justify-end gap-3">
                            <button onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">
                                取消
                            </button>
                            <button onClick={handleSave} className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600">
                                保存
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 合同详情弹窗 */}
            {showDetail && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg">
                        <div className="p-6 border-b flex items-center justify-between">
                            <h2 className="text-xl font-bold">合同详情</h2>
                            <button onClick={() => setShowDetail(null)} className="p-2 hover:bg-gray-100 rounded-lg">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">合同编号</span>
                                <span className="font-mono">{showDetail.contract_no}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">合同名称</span>
                                <span className="font-medium">{showDetail.title}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">合同类型</span>
                                <span>{CONTRACT_TYPES[showDetail.type]?.label}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">签约双方</span>
                                <span>{showDetail.party_a} → {showDetail.party_b}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">合同金额</span>
                                <span className="font-bold text-lg">¥{showDetail.amount?.toLocaleString()}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">有效期</span>
                                <span>{showDetail.start_date} ~ {showDetail.end_date}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">状态</span>
                                <span className={`px-2 py-1 text-xs rounded-full ${CONTRACT_STATUS[showDetail.status]?.color}`}>
                                    {CONTRACT_STATUS[showDetail.status]?.label}
                                </span>
                            </div>
                        </div>
                        <div className="p-6 border-t">
                            <button onClick={() => setShowDetail(null)} className="w-full px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200">
                                关闭
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
