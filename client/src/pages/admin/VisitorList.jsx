import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    UserCheck, Plus, Search, Calendar, Clock, CheckCircle, X,
    Building, User, Phone, MapPin, Eye, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function VisitorList() {
    const { user } = useAuth();
    const [visitors, setVisitors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [activeTab, setActiveTab] = useState('today'); // today, history
    const [form, setForm] = useState({
        name: '', company: '', phone: '', purpose: '',
        visit_date: new Date().toISOString().split('T')[0],
        visit_time: '09:00', host_name: ''
    });

    useEffect(() => { loadData(); }, [activeTab]);

    const loadData = async () => {
        setLoading(true);
        try {
            setVisitors([
                { id: 1, name: '王总', company: '某科技公司', phone: '138****1234', purpose: '商务洽谈', host_name: '张经理', visit_time: '09:30', status: 'checked_in', check_in_time: '09:25' },
                { id: 2, name: '李主任', company: '政府部门', phone: '139****5678', purpose: '检查指导', host_name: '刘总', visit_time: '14:00', status: 'pending', check_in_time: null },
                { id: 3, name: '陈工', company: '设备供应商', phone: '137****9012', purpose: '设备维护', host_name: '赵工', visit_time: '10:30', status: 'completed', check_in_time: '10:28', check_out_time: '12:15' }
            ]);
        } catch (error) { toast.error('加载失败'); }
        finally { setLoading(false); }
    };

    const handleCheckIn = async (id) => { toast.success('签到成功'); loadData(); };
    const handleCheckOut = async (id) => { toast.success('签退成功'); loadData(); };

    const handleSubmit = async () => {
        if (!form.name || !form.host_name) { toast.error('请填写必填项'); return; }
        toast.success('访客预约成功');
        setShowModal(false);
        loadData();
    };

    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    return (
        <div className="space-y-6">
            <div className="relative bg-gradient-to-r from-teal-500 via-cyan-500 to-sky-500 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 rounded-xl"><UserCheck size={32} /></div>
                        <div><h1 className="text-2xl font-bold">访客管理</h1><p className="text-white/80 mt-1">来访预约、访客登记、接待安排</p></div>
                    </div>
                    <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl">
                        <Plus size={18} /><span>预约访客</span>
                    </button>
                </div>
            </div>

            {/* 统计 */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border p-4 text-center">
                    <div className="text-2xl font-bold text-gray-800">{visitors.length}</div>
                    <div className="text-sm text-gray-500">今日访客</div>
                </div>
                <div className="bg-white rounded-xl border p-4 text-center">
                    <div className="text-2xl font-bold text-green-600">{visitors.filter(v => v.status === 'checked_in').length}</div>
                    <div className="text-sm text-gray-500">已签到</div>
                </div>
                <div className="bg-white rounded-xl border p-4 text-center">
                    <div className="text-2xl font-bold text-yellow-600">{visitors.filter(v => v.status === 'pending').length}</div>
                    <div className="text-sm text-gray-500">待到访</div>
                </div>
            </div>

            {/* 访客列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-teal-500 border-t-transparent" />
                </div>
            ) : (
                <div className="grid gap-4">
                    {visitors.map(visitor => (
                        <div key={visitor.id} className="bg-white rounded-xl border p-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-teal-100 rounded-full flex items-center justify-center">
                                        <User size={24} className="text-teal-600" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium">{visitor.name}</span>
                                            <span className="text-sm text-gray-500">- {visitor.company}</span>
                                        </div>
                                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                                            <span className="flex items-center gap-1"><Clock size={14} />{visitor.visit_time}</span>
                                            <span className="flex items-center gap-1"><User size={14} />接待人: {visitor.host_name}</span>
                                            <span>{visitor.purpose}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`px-3 py-1 text-xs rounded-full ${visitor.status === 'pending' ? 'bg-yellow-100 text-yellow-600' :
                                            visitor.status === 'checked_in' ? 'bg-green-100 text-green-600' :
                                                'bg-gray-100 text-gray-600'
                                        }`}>
                                        {visitor.status === 'pending' ? '待到访' : visitor.status === 'checked_in' ? '已签到' : '已离开'}
                                    </span>
                                    {visitor.status === 'pending' && (
                                        <button onClick={() => handleCheckIn(visitor.id)} className="px-3 py-1 bg-teal-500 text-white text-sm rounded">签到</button>
                                    )}
                                    {visitor.status === 'checked_in' && (
                                        <button onClick={() => handleCheckOut(visitor.id)} className="px-3 py-1 bg-gray-500 text-white text-sm rounded">签退</button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* 预约弹窗 */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b flex items-center justify-between">
                            <h2 className="text-xl font-bold">预约访客</h2>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 rounded-lg"><X size={20} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div><label className="block text-sm font-medium text-gray-700 mb-1">访客姓名 *</label>
                                <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                            <div><label className="block text-sm font-medium text-gray-700 mb-1">来访单位</label>
                                <input type="text" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                            <div><label className="block text-sm font-medium text-gray-700 mb-1">联系电话</label>
                                <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-sm font-medium text-gray-700 mb-1">来访日期</label>
                                    <input type="date" value={form.visit_date} onChange={(e) => setForm({ ...form, visit_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                </div>
                                <div><label className="block text-sm font-medium text-gray-700 mb-1">预计时间</label>
                                    <input type="time" value={form.visit_time} onChange={(e) => setForm({ ...form, visit_time: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                </div>
                            </div>
                            <div><label className="block text-sm font-medium text-gray-700 mb-1">接待人 *</label>
                                <input type="text" value={form.host_name} onChange={(e) => setForm({ ...form, host_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                            <div><label className="block text-sm font-medium text-gray-700 mb-1">来访事由</label>
                                <input type="text" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                        </div>
                        <div className="p-6 border-t flex justify-end gap-3">
                            <button onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-lg">取消</button>
                            <button onClick={handleSubmit} className="px-4 py-2 bg-teal-500 text-white rounded-lg">确认预约</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
