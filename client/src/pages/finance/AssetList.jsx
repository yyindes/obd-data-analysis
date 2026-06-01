import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { equipmentAPI } from '../../services/api';
import {
    Package, Search, Plus, QrCode, Calendar, Building, Tag,
    TrendingDown, AlertTriangle, X, RefreshCw, Filter, DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';

// 资产状态映射（复用设备状态）
const ASSET_STATUS = {
    normal: { label: '正常使用', color: 'bg-green-100 text-green-600' },
    borrowed: { label: '借用中', color: 'bg-blue-100 text-blue-600' },
    shared: { label: '共享中', color: 'bg-indigo-100 text-indigo-600' },
    maintenance: { label: '维修中', color: 'bg-yellow-100 text-yellow-600' },
    scrapping: { label: '待报废', color: 'bg-orange-100 text-orange-600' },
    scrapped: { label: '已报废', color: 'bg-red-100 text-gray-500' }
};

export default function AssetList() {
    const { user } = useAuth();
    const [assets, setAssets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [stats, setStats] = useState({
        total: 0,
        totalValue: 0,
        netValue: 0,
        depreciation: 0
    });

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            // 复用设备API获取所有资产数据
            // 注意：实际生产环境可能建议分页获取，这里为了统计方便获取全部或足够多
            const res = await equipmentAPI.getAll({ limit: 1000 });
            const data = res.data?.data || [];

            // 计算折旧逻辑 (模拟：基于购买日期和使用年限，假设默认5年折旧)
            const processedData = data.map(item => {
                const originalValue = parseFloat(item.purchase_price) || 0;
                const purchaseDate = item.purchase_date ? new Date(item.purchase_date) : new Date();
                const now = new Date();
                // 计算已使用月数
                const usedMonths = (now.getFullYear() - purchaseDate.getFullYear()) * 12 + (now.getMonth() - purchaseDate.getMonth());
                // 假设5年(60个月)折旧，残值率5%
                const depreciationMonths = 60;
                const residualRate = 0.05;
                const monthlyDepreciation = (originalValue * (1 - residualRate)) / depreciationMonths;

                let accumulatedDepreciation = monthlyDepreciation * Math.max(0, usedMonths);
                // 折旧不能超过 (原值 - 残值)
                accumulatedDepreciation = Math.min(accumulatedDepreciation, originalValue * (1 - residualRate));

                const currentValue = originalValue - accumulatedDepreciation;

                return {
                    ...item,
                    original_value: originalValue,
                    current_value: currentValue < 0 ? 0 : currentValue, // 净值不能为负
                    accumulated_depreciation: accumulatedDepreciation,
                    purchase_date_str: item.purchase_date?.split('T')[0] || '-'
                };
            });

            setAssets(processedData);

            // 计算总统计
            const totalVal = processedData.reduce((sum, item) => sum + item.original_value, 0);
            const netVal = processedData.reduce((sum, item) => sum + item.current_value, 0);

            setStats({
                total: processedData.length,
                totalValue: totalVal,
                netValue: netVal,
                depreciation: totalVal - netVal
            });

        } catch (error) {
            console.error('Asset load error:', error);
            toast.error('资产数据加载失败');
        } finally {
            setLoading(false);
        }
    };

    const filteredAssets = assets.filter(a => {
        const matchesSearch = (a.name?.includes(searchQuery) || a.code?.includes(searchQuery));
        const matchesStatus = filterStatus ? a.status === filterStatus : true;
        return matchesSearch && matchesStatus;
    });

    return (
        <div className="space-y-6">
            <div className="relative bg-gradient-to-r from-cyan-600 via-sky-600 to-blue-600 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm"><DollarSign size={32} /></div>
                        <div>
                            <h1 className="text-2xl font-bold">固定资产核算</h1>
                            <p className="text-white/80 mt-1">基于设备库的自动折旧与价值管理</p>
                        </div>
                    </div>
                    <button
                        onClick={loadData}
                        className="p-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
                    >
                        <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* 统计卡片 */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border p-5 shadow-sm">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="text-sm text-gray-500 mb-1">资产总数</div>
                            <div className="text-2xl font-bold text-gray-800">{stats.total} <span className="text-sm font-normal text-gray-400">件</span></div>
                        </div>
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Package size={20} /></div>
                    </div>
                </div>
                <div className="bg-white rounded-xl border p-5 shadow-sm">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="text-sm text-gray-500 mb-1">资产原值</div>
                            <div className="text-2xl font-bold text-gray-800">¥{(stats.totalValue / 10000).toFixed(2)} <span className="text-sm font-normal text-gray-400">万</span></div>
                        </div>
                        <div className="p-2 bg-cyan-50 text-cyan-600 rounded-lg"><Tag size={20} /></div>
                    </div>
                </div>
                <div className="bg-white rounded-xl border p-5 shadow-sm">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="text-sm text-gray-500 mb-1">当前净值</div>
                            <div className="text-2xl font-bold text-green-600">¥{(stats.netValue / 10000).toFixed(2)} <span className="text-sm font-normal text-gray-400">万</span></div>
                        </div>
                        <div className="p-2 bg-green-50 text-green-600 rounded-lg"><TrendingDown size={20} /></div>
                    </div>
                </div>
                <div className="bg-white rounded-xl border p-5 shadow-sm">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="text-sm text-gray-500 mb-1">累计折旧</div>
                            <div className="text-2xl font-bold text-orange-600">¥{(stats.depreciation / 10000).toFixed(2)} <span className="text-sm font-normal text-gray-400">万</span></div>
                        </div>
                        <div className="p-2 bg-orange-50 text-orange-600 rounded-lg"><AlertTriangle size={20} /></div>
                    </div>
                </div>
            </div>

            {/* 工具栏 */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索资产名称、编号..."
                        className="w-full pl-10 pr-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-blue-500 transition-all"
                    />
                </div>
                <div className="flex items-center gap-2">
                    <Filter size={18} className="text-gray-400" />
                    <select
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                        className="px-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-blue-500 bg-transparent min-w-[140px]"
                    >
                        <option value="">全部状态</option>
                        {Object.entries(ASSET_STATUS).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* 资产列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" /></div>
            ) : filteredAssets.length > 0 ? (
                <div className="bg-white rounded-xl border overflow-hidden shadow-sm">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                            <tr>
                                <th className="text-left px-6 py-4 text-xs font-semibold text-gray-500">资产编号/名称</th>
                                <th className="text-left px-6 py-4 text-xs font-semibold text-gray-500">购置信息</th>
                                <th className="text-right px-6 py-4 text-xs font-semibold text-gray-500">原值</th>
                                <th className="text-right px-6 py-4 text-xs font-semibold text-gray-500">累计折旧</th>
                                <th className="text-right px-6 py-4 text-xs font-semibold text-gray-500">当前净值</th>
                                <th className="text-left px-6 py-4 text-xs font-semibold text-gray-500">保管/分配</th>
                                <th className="text-center px-6 py-4 text-xs font-semibold text-gray-500">状态</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredAssets.map(a => (
                                <tr key={a.id} className="hover:bg-gray-50/50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="font-mono text-xs text-gray-500 mb-0.5">{a.code}</div>
                                        <div className="font-medium text-gray-900">{a.name}</div>
                                        <div className="text-xs text-gray-400 mt-0.5">{a.category_name}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-sm text-gray-900">{a.purchase_date_str}</div>
                                        <div className="text-xs text-gray-400 mt-0.5">{a.supplier || '-'}</div>
                                    </td>
                                    <td className="px-6 py-4 text-right font-medium text-gray-900">
                                        ¥{a.original_value.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4 text-right text-orange-600">
                                        ¥{a.accumulated_depreciation.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-green-600">
                                        ¥{a.current_value.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-1.5 text-sm text-gray-700">
                                            <Building size={14} className="text-gray-400" />
                                            {a.location || '未分配位置'}
                                        </div>
                                        {a.custodian_name && (
                                            <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1">
                                                <Tag size={14} className="text-gray-400" />
                                                {a.custodian_name}
                                            </div>
                                        )}
                                    </td>
                                    <td className="text-center px-6 py-4">
                                        <span className={`inline-flex px-2.5 py-1 text-xs rounded-lg font-medium ${ASSET_STATUS[a.status]?.color || 'bg-gray-100 text-gray-500'}`}>
                                            {ASSET_STATUS[a.status]?.label || a.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="text-center py-16 bg-white rounded-2xl border border-dashed">
                    <Package size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-500">暂无资产数据</p>
                    <p className="text-sm text-gray-400 mt-1">请前往【设备管理】模块添加资产设备</p>
                </div>
            )}
        </div>
    );
}
