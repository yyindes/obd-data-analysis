import { useState, useEffect } from 'react';
import { workflowAPI, organizationAPI } from '../../services/api';
import {
    UserPlus, Trash2, Calendar, Shield, Clock, AlertCircle,
    CheckCircle2, UserCheck, ShieldAlert
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useConfirm } from '../../contexts/ConfirmContext';

export default function WorkflowDelegation() {
    const [proxies, setProxies] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAdd, setShowAdd] = useState(false);
    const { confirm } = useConfirm();

    const [formData, setFormData] = useState({
        proxy_id: '',
        start_date: '',
        end_date: ''
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [proxiesRes, usersRes] = await Promise.all([
                workflowAPI.getProxies(),
                organizationAPI.getAllUsers()
            ]);
            setProxies(proxiesRes.data || []);
            setUsers(usersRes.data || []);
        } catch (error) {
            console.error('Fetch delegation data error:', error);
            toast.error('获取数据失败');
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!formData.proxy_id || !formData.start_date || !formData.end_date) {
            return toast.error('请填写完整信息');
        }

        try {
            await workflowAPI.createProxy(formData);
            toast.success('委托设置成功');
            setShowAdd(false);
            setFormData({ proxy_id: '', start_date: '', end_date: '' });
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.error || '设置失败');
        }
    };

    const handleDelete = async (id) => {
        const ok = await confirm({
            title: '取消委托',
            content: '确定要取消该委托设置吗？取消后该代理人将无法代为审批。',
            confirmText: '确定取消',
            confirmDanger: true
        });

        if (ok) {
            try {
                await workflowAPI.deleteProxy(id);
                toast.success('委托已取消');
                fetchData();
            } catch (error) {
                toast.error('操作失败');
            }
        }
    };

    const isExpired = (endDate) => new Date(endDate) < new Date();
    const isActive = (start, end) => {
        const now = new Date();
        return now >= new Date(start) && now <= new Date(end);
    };

    if (loading) return (
        <div className="flex items-center justify-center min-h-[400px]">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                        <Shield className="w-5 h-5 text-orange-500" />
                        审批委托管理
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">您可以将您的审批权限在特定时间内委托给其他用户代办。</p>
                </div>
                <button
                    onClick={() => setShowAdd(!showAdd)}
                    className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors shadow-sm"
                >
                    <UserPlus className="w-4 h-4" />
                    新增委托
                </button>
            </div>

            {showAdd && (
                <div className="bg-white border border-gray-100 rounded-xl p-6 shadow-sm animate-in fade-in slide-in-from-top-4">
                    <form onSubmit={handleAdd} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">代理人</label>
                                <select
                                    value={formData.proxy_id}
                                    onChange={(e) => setFormData({ ...formData, proxy_id: e.target.value })}
                                    className="w-full h-10 px-3 bg-gray-50 border-0 rounded-lg focus:ring-2 focus:ring-orange-500 transition-all"
                                >
                                    <option value="">选择代理人</option>
                                    {users.filter(u => u.id !== users[0]?.id).map(user => ( // Simple hack: should use current user id
                                        <option key={user.id} value={user.id}>{user.real_name} ({user.username})</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">开始时间</label>
                                <input
                                    type="datetime-local"
                                    value={formData.start_date}
                                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                                    className="w-full h-10 px-3 bg-gray-50 border-0 rounded-lg focus:ring-2 focus:ring-orange-500 transition-all"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">结束时间</label>
                                <input
                                    type="datetime-local"
                                    value={formData.end_date}
                                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                                    className="w-full h-10 px-3 bg-gray-50 border-0 rounded-lg focus:ring-2 focus:ring-orange-500 transition-all"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowAdd(false)}
                                className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                            >
                                取消
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 text-sm bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors"
                            >
                                保存设置
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {proxies.length === 0 ? (
                <div className="bg-orange-50 border border-orange-100 rounded-xl p-12 text-center">
                    <div className="bg-white w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                        <UserCheck className="w-6 h-6 text-orange-400" />
                    </div>
                    <h3 className="text-gray-900 font-medium">暂无激活的委托</h3>
                    <p className="text-gray-500 text-sm mt-1">点击右上角按钮设置您的休假或代理审批人。</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {proxies.map((proxy) => (
                        <div
                            key={proxy.id}
                            className={`bg-white border rounded-xl overflow-hidden transition-all hover:shadow-md ${isExpired(proxy.end_date) ? 'border-gray-200 opacity-75' : 'border-orange-100'
                                }`}
                        >
                            <div className="p-5">
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2 rounded-lg ${isExpired(proxy.end_date) ? 'bg-gray-100' : 'bg-orange-50'
                                            }`}>
                                            <Shield className={`w-5 h-5 ${isExpired(proxy.end_date) ? 'text-gray-400' : 'text-orange-500'
                                                }`} />
                                        </div>
                                        <div>
                                            <h4 className="font-medium text-gray-900">
                                                委托给 {proxy.proxy_name}
                                            </h4>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                {proxy.owner_id === users[0]?.id ? '我发起的委托' : '收到的委托'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {isExpired(proxy.end_date) ? (
                                            <span className="text-[10px] px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full font-medium">已过期</span>
                                        ) : isActive(proxy.start_date, proxy.end_date) ? (
                                            <span className="text-[10px] px-2 py-0.5 bg-green-100 text-green-600 rounded-full font-medium">生效中</span>
                                        ) : (
                                            <span className="text-[10px] px-2 py-0.5 bg-blue-100 text-blue-600 rounded-full font-medium">未开始</span>
                                        )}
                                        <button
                                            onClick={() => handleDelete(proxy.id)}
                                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                        <Calendar className="w-4 h-4 text-gray-400" />
                                        <span>
                                            {new Date(proxy.start_date).toLocaleDateString()}
                                            <span className="mx-2 text-gray-300">至</span>
                                            {new Date(proxy.end_date).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                        <Clock className="w-4 h-4 text-gray-400" />
                                        <span>
                                            每日生效 (24小时)
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {!isExpired(proxy.end_date) && (
                                <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-xs text-blue-600 font-medium">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        代理权限已激活
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Delegation Policy Note */}
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-5 flex gap-4">
                <div className="shrink-0">
                    <AlertCircle className="w-5 h-5 text-blue-500" />
                </div>
                <div className="space-y-1">
                    <h4 className="text-sm font-medium text-blue-900">使用提示</h4>
                    <ul className="text-xs text-blue-700/80 space-y-1 mt-1 list-disc list-inside">
                        <li>委托期间，代理人将拥有与您完全一致的审批权限。</li>
                        <li>代理人的每一笔审批操作都会被记录并在审计日志中明确标识为“代办”。</li>
                        <li>您可以随时撤销委托，撤销后即刻生效。</li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
