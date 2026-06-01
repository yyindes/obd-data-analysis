import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    Package, Plus, Search, ShoppingCart, Warehouse, ArrowDown, ArrowUp,
    CheckCircle, Clock, MoreHorizontal, Edit, Trash2, Eye, X, Check
} from 'lucide-react';
import toast from 'react-hot-toast';

// 物品分类
const SUPPLY_CATEGORIES = {
    office: { label: '办公文具', icon: '✏️' },
    it: { label: 'IT设备', icon: '💻' },
    cleaning: { label: '清洁用品', icon: '🧹' },
    pantry: { label: '茶水间', icon: '☕' },
    other: { label: '其他', icon: '📦' }
};

export default function SupplyList() {
    const { user } = useAuth();
    const [supplies, setSupplies] = useState([]);
    const [applications, setApplications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('supplies'); // supplies, apply, my
    const [showModal, setShowModal] = useState(false);
    const [showApplyModal, setShowApplyModal] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const [applyForm, setApplyForm] = useState({
        items: [],
        reason: ''
    });

    useEffect(() => {
        loadData();
    }, [activeTab]);

    const loadData = async () => {
        setLoading(true);
        try {
            if (activeTab === 'supplies') {
                setSupplies([
                    { id: 1, name: 'A4打印纸', category: 'office', unit: '箱', stock: 50, min_stock: 20, price: 120 },
                    { id: 2, name: '中性笔(黑)', category: 'office', unit: '盒', stock: 100, min_stock: 30, price: 25 },
                    { id: 3, name: '订书机', category: 'office', unit: '个', stock: 15, min_stock: 5, price: 35 },
                    { id: 4, name: '鼠标', category: 'it', unit: '个', stock: 8, min_stock: 10, price: 89 },
                    { id: 5, name: '清洁剂', category: 'cleaning', unit: '瓶', stock: 25, min_stock: 10, price: 18 },
                    { id: 6, name: '咖啡豆', category: 'pantry', unit: '包', stock: 12, min_stock: 5, price: 68 }
                ]);
            } else {
                setApplications([
                    { id: 1, applicant: '张三', items: '中性笔x5, A4纸x1', status: 'pending', created_at: '2024-01-20' },
                    { id: 2, applicant: '李四', items: '鼠标x1', status: 'approved', created_at: '2024-01-19' }
                ]);
            }
        } catch (error) {
            toast.error('加载失败');
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (id, approved) => {
        try {
            toast.success(approved ? '已批准' : '已拒绝');
            loadData();
        } catch (error) {
            toast.error('操作失败');
        }
    };

    const filteredSupplies = supplies.filter(s =>
        s.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    // 低库存预警
    const lowStockCount = supplies.filter(s => s.stock <= s.min_stock).length;

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="relative bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-500 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
                            <Package size={32} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold">办公用品</h1>
                            <p className="text-white/80 mt-1">用品目录、领用申请、库存管理</p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setShowApplyModal(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                        >
                            <ShoppingCart size={18} />
                            <span>领用申请</span>
                        </button>
                        {isAdmin && (
                            <button
                                onClick={() => setShowModal(true)}
                                className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                            >
                                <Plus size={18} />
                                <span>添加物品</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* 统计卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-gray-800">{supplies.length}</div>
                    <div className="text-sm text-gray-500">物品种类</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-green-600">
                        {supplies.reduce((sum, s) => sum + s.stock, 0)}
                    </div>
                    <div className="text-sm text-gray-500">库存总量</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-red-600">{lowStockCount}</div>
                    <div className="text-sm text-gray-500">库存预警</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-blue-600">
                        {applications.filter(a => a.status === 'pending').length}
                    </div>
                    <div className="text-sm text-gray-500">待处理申请</div>
                </div>
            </div>

            {/* Tab 切换 */}
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
                {[
                    { key: 'supplies', label: '物品目录', icon: Warehouse },
                    { key: 'applications', label: '领用申请', icon: ShoppingCart }
                ].map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.key
                                ? 'bg-white text-orange-600 shadow'
                                : 'text-gray-600 hover:text-gray-900'
                            }`}
                    >
                        <tab.icon size={16} />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* 搜索 */}
            {activeTab === 'supplies' && (
                <div className="relative max-w-md">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索物品..."
                        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                    />
                </div>
            )}

            {/* 内容区域 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-orange-500 border-t-transparent" />
                </div>
            ) : activeTab === 'supplies' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredSupplies.map(item => {
                        const isLowStock = item.stock <= item.min_stock;
                        return (
                            <div key={item.id} className={`bg-white rounded-xl border p-4 ${isLowStock ? 'border-red-200 bg-red-50/50' : ''}`}>
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center gap-3">
                                        <span className="text-2xl">{SUPPLY_CATEGORIES[item.category]?.icon}</span>
                                        <div>
                                            <h4 className="font-medium text-gray-900">{item.name}</h4>
                                            <p className="text-sm text-gray-500">{SUPPLY_CATEGORIES[item.category]?.label}</p>
                                        </div>
                                    </div>
                                    {isLowStock && (
                                        <span className="px-2 py-1 bg-red-100 text-red-600 text-xs rounded-full">库存不足</span>
                                    )}
                                </div>
                                <div className="mt-4 flex items-center justify-between text-sm">
                                    <span className="text-gray-500">库存: <strong>{item.stock}</strong> {item.unit}</span>
                                    <span className="text-gray-400">¥{item.price}/{item.unit}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="bg-white rounded-xl border overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">申请人</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">领用物品</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">申请时间</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">状态</th>
                                {isAdmin && <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">操作</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {applications.map(app => (
                                <tr key={app.id} className="hover:bg-gray-50">
                                    <td className="px-4 py-3 font-medium">{app.applicant}</td>
                                    <td className="px-4 py-3">{app.items}</td>
                                    <td className="px-4 py-3 text-sm text-gray-500">{app.created_at}</td>
                                    <td className="text-center px-4 py-3">
                                        <span className={`px-2 py-1 text-xs rounded-full ${app.status === 'pending' ? 'bg-yellow-100 text-yellow-600' :
                                                app.status === 'approved' ? 'bg-green-100 text-green-600' :
                                                    'bg-red-100 text-red-600'
                                            }`}>
                                            {app.status === 'pending' ? '待审批' : app.status === 'approved' ? '已发放' : '已拒绝'}
                                        </span>
                                    </td>
                                    {isAdmin && (
                                        <td className="text-center px-4 py-3">
                                            {app.status === 'pending' && (
                                                <div className="flex items-center justify-center gap-2">
                                                    <button
                                                        onClick={() => handleApprove(app.id, true)}
                                                        className="p-1.5 bg-green-500 text-white rounded hover:bg-green-600"
                                                    >
                                                        <Check size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleApprove(app.id, false)}
                                                        className="p-1.5 bg-red-500 text-white rounded hover:bg-red-600"
                                                    >
                                                        <X size={14} />
                                                    </button>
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

            {/* 领用申请弹窗 */}
            {showApplyModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md">
                        <div className="p-6 border-b flex items-center justify-between">
                            <h2 className="text-xl font-bold">领用申请</h2>
                            <button onClick={() => setShowApplyModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">选择物品</label>
                                {supplies.filter(s => s.stock > 0).map(item => (
                                    <div key={item.id} className="flex items-center gap-3 py-2 border-b">
                                        <span>{SUPPLY_CATEGORIES[item.category]?.icon}</span>
                                        <span className="flex-1">{item.name}</span>
                                        <span className="text-sm text-gray-500">库存:{item.stock}</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max={item.stock}
                                            className="w-16 px-2 py-1 border rounded text-center"
                                            placeholder="0"
                                        />
                                    </div>
                                ))}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">领用原因</label>
                                <textarea
                                    value={applyForm.reason}
                                    onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                    rows={2}
                                    placeholder="请说明领用原因"
                                />
                            </div>
                        </div>
                        <div className="p-6 border-t flex justify-end gap-3">
                            <button onClick={() => setShowApplyModal(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">
                                取消
                            </button>
                            <button
                                onClick={() => { toast.success('申请提交成功'); setShowApplyModal(false); }}
                                className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600"
                            >
                                提交申请
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
