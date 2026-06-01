import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    Car, Plus, Search, Calendar, User, MapPin, Fuel,
    Wrench, CheckCircle, AlertCircle, Clock, MoreHorizontal,
    Edit, Trash2, Eye, X, Key
} from 'lucide-react';
import toast from 'react-hot-toast';

// 车辆状态
const VEHICLE_STATUS = {
    available: { label: '可用', color: 'bg-green-100 text-green-600' },
    in_use: { label: '使用中', color: 'bg-blue-100 text-blue-600' },
    maintenance: { label: '维保中', color: 'bg-orange-100 text-orange-600' },
    scrapped: { label: '已报废', color: 'bg-gray-100 text-gray-500' }
};

export default function VehicleList() {
    const { user } = useAuth();
    const [vehicles, setVehicles] = useState([]);
    const [applications, setApplications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('vehicles'); // vehicles, applications, my
    const [showModal, setShowModal] = useState(false);
    const [showApplyModal, setShowApplyModal] = useState(false);
    const [selectedVehicle, setSelectedVehicle] = useState(null);

    const [applyForm, setApplyForm] = useState({
        vehicle_id: '',
        purpose: '',
        start_time: '',
        end_time: '',
        destination: '',
        passengers: ''
    });

    useEffect(() => {
        loadData();
    }, [activeTab]);

    const loadData = async () => {
        setLoading(true);
        try {
            if (activeTab === 'vehicles') {
                setVehicles([
                    {
                        id: 1,
                        plate_no: '川A12345',
                        brand: '丰田',
                        model: '凯美瑞',
                        color: '白色',
                        purchase_date: '2022-03-15',
                        mileage: 45000,
                        status: 'available',
                        driver: '王师傅'
                    },
                    {
                        id: 2,
                        plate_no: '川A67890',
                        brand: '大众',
                        model: '帕萨特',
                        color: '黑色',
                        purchase_date: '2021-06-20',
                        mileage: 68000,
                        status: 'in_use',
                        driver: '李师傅',
                        current_user: '张总'
                    },
                    {
                        id: 3,
                        plate_no: '川A11111',
                        brand: '别克',
                        model: 'GL8',
                        color: '银色',
                        purchase_date: '2023-01-10',
                        mileage: 12000,
                        status: 'available',
                        driver: '赵师傅'
                    }
                ]);
            } else {
                setApplications([
                    {
                        id: 1,
                        applicant: '张三',
                        vehicle_plate: '川A12345',
                        purpose: '客户拜访',
                        start_time: '2024-01-20 09:00',
                        end_time: '2024-01-20 17:00',
                        destination: '高新区科技园',
                        status: 'pending'
                    },
                    {
                        id: 2,
                        applicant: '李四',
                        vehicle_plate: '川A67890',
                        purpose: '会议接送',
                        start_time: '2024-01-21 08:00',
                        end_time: '2024-01-21 12:00',
                        destination: '天府广场',
                        status: 'approved'
                    }
                ]);
            }
        } catch (error) {
            toast.error('加载数据失败');
        } finally {
            setLoading(false);
        }
    };

    const handleApply = async () => {
        if (!applyForm.vehicle_id || !applyForm.purpose || !applyForm.start_time) {
            toast.error('请填写必填项');
            return;
        }
        try {
            toast.success('用车申请提交成功');
            setShowApplyModal(false);
            loadData();
        } catch (error) {
            toast.error('申请失败');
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

    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    return (
        <div className="space-y-6">
            {/* 页面标题 */}
            <div className="relative bg-gradient-to-r from-slate-600 via-gray-600 to-zinc-600 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
                            <Car size={32} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold">车辆管理</h1>
                            <p className="text-white/80 mt-1">车辆信息、用车申请、维保记录</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setShowApplyModal(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                    >
                        <Key size={18} />
                        <span>用车申请</span>
                    </button>
                </div>
            </div>

            {/* 统计卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-gray-800">{vehicles.length}</div>
                    <div className="text-sm text-gray-500">车辆总数</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-green-600">
                        {vehicles.filter(v => v.status === 'available').length}
                    </div>
                    <div className="text-sm text-gray-500">可用车辆</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-blue-600">
                        {vehicles.filter(v => v.status === 'in_use').length}
                    </div>
                    <div className="text-sm text-gray-500">使用中</div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                    <div className="text-2xl font-bold text-orange-600">
                        {vehicles.filter(v => v.status === 'maintenance').length}
                    </div>
                    <div className="text-sm text-gray-500">维保中</div>
                </div>
            </div>

            {/* Tab 切换 */}
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
                {[
                    { key: 'vehicles', label: '车辆列表', icon: Car },
                    { key: 'applications', label: '用车申请', icon: Key }
                ].map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.key
                                ? 'bg-white text-blue-600 shadow'
                                : 'text-gray-600 hover:text-gray-900'
                            }`}
                    >
                        <tab.icon size={16} />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* 内容区域 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
                </div>
            ) : activeTab === 'vehicles' ? (
                /* 车辆列表 */
                <div className="grid gap-4">
                    {vehicles.map(vehicle => (
                        <div key={vehicle.id} className="bg-white rounded-xl border p-5 hover:shadow-md transition-all">
                            <div className="flex items-start justify-between">
                                <div className="flex gap-4">
                                    <div className="p-3 bg-slate-100 rounded-xl">
                                        <Car size={28} className="text-slate-600" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-3">
                                            <h3 className="font-bold text-lg text-gray-900">{vehicle.plate_no}</h3>
                                            <span className={`px-2 py-0.5 text-xs rounded-full ${VEHICLE_STATUS[vehicle.status]?.color}`}>
                                                {VEHICLE_STATUS[vehicle.status]?.label}
                                            </span>
                                        </div>
                                        <p className="text-gray-600 mt-1">{vehicle.brand} {vehicle.model} · {vehicle.color}</p>
                                        <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                                            <span className="flex items-center gap-1">
                                                <User size={14} />
                                                {vehicle.driver}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <Fuel size={14} />
                                                {vehicle.mileage.toLocaleString()} km
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <Calendar size={14} />
                                                购入: {vehicle.purchase_date}
                                            </span>
                                        </div>
                                        {vehicle.current_user && (
                                            <div className="mt-2 px-3 py-1 bg-blue-50 text-blue-600 text-sm rounded-lg inline-block">
                                                当前使用: {vehicle.current_user}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {vehicle.status === 'available' && (
                                    <button
                                        onClick={() => {
                                            setSelectedVehicle(vehicle);
                                            setApplyForm({ ...applyForm, vehicle_id: vehicle.id });
                                            setShowApplyModal(true);
                                        }}
                                        className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm"
                                    >
                                        申请用车
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                /* 用车申请列表 */
                <div className="bg-white rounded-xl border overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">申请人</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">车辆</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">用途</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">时间</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">状态</th>
                                {isAdmin && <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">操作</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {applications.map(app => (
                                <tr key={app.id} className="hover:bg-gray-50">
                                    <td className="px-4 py-3 font-medium">{app.applicant}</td>
                                    <td className="px-4 py-3">{app.vehicle_plate}</td>
                                    <td className="px-4 py-3">{app.purpose}</td>
                                    <td className="px-4 py-3 text-sm text-gray-500">
                                        {app.start_time} ~ {app.end_time?.split(' ')[1]}
                                    </td>
                                    <td className="text-center px-4 py-3">
                                        <span className={`px-2 py-1 text-xs rounded-full ${app.status === 'pending' ? 'bg-yellow-100 text-yellow-600' :
                                                app.status === 'approved' ? 'bg-green-100 text-green-600' :
                                                    'bg-red-100 text-red-600'
                                            }`}>
                                            {app.status === 'pending' ? '待审批' : app.status === 'approved' ? '已批准' : '已拒绝'}
                                        </span>
                                    </td>
                                    {isAdmin && (
                                        <td className="text-center px-4 py-3">
                                            {app.status === 'pending' && (
                                                <div className="flex items-center justify-center gap-2">
                                                    <button
                                                        onClick={() => handleApprove(app.id, true)}
                                                        className="px-3 py-1 bg-green-500 text-white text-xs rounded hover:bg-green-600"
                                                    >
                                                        批准
                                                    </button>
                                                    <button
                                                        onClick={() => handleApprove(app.id, false)}
                                                        className="px-3 py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600"
                                                    >
                                                        拒绝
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

            {/* 用车申请弹窗 */}
            {showApplyModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md">
                        <div className="p-6 border-b flex items-center justify-between">
                            <h2 className="text-xl font-bold">用车申请</h2>
                            <button onClick={() => setShowApplyModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">选择车辆 *</label>
                                <select
                                    value={applyForm.vehicle_id}
                                    onChange={(e) => setApplyForm({ ...applyForm, vehicle_id: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                >
                                    <option value="">请选择</option>
                                    {vehicles.filter(v => v.status === 'available').map(v => (
                                        <option key={v.id} value={v.id}>{v.plate_no} - {v.brand} {v.model}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">用车事由 *</label>
                                <input
                                    type="text"
                                    value={applyForm.purpose}
                                    onChange={(e) => setApplyForm({ ...applyForm, purpose: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                    placeholder="如：客户拜访"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">开始时间 *</label>
                                    <input
                                        type="datetime-local"
                                        value={applyForm.start_time}
                                        onChange={(e) => setApplyForm({ ...applyForm, start_time: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">结束时间</label>
                                    <input
                                        type="datetime-local"
                                        value={applyForm.end_time}
                                        onChange={(e) => setApplyForm({ ...applyForm, end_time: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">目的地</label>
                                <input
                                    type="text"
                                    value={applyForm.destination}
                                    onChange={(e) => setApplyForm({ ...applyForm, destination: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg"
                                />
                            </div>
                        </div>
                        <div className="p-6 border-t flex justify-end gap-3">
                            <button onClick={() => setShowApplyModal(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">
                                取消
                            </button>
                            <button onClick={handleApply} className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600">
                                提交申请
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
