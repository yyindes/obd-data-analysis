/**
 * 企业微信绑定设置页面
 * 
 * 功能：
 * 1. 显示当前绑定状态
 * 2. 生成绑定验证码
 * 3. 解除绑定
 */

import { useState, useEffect } from 'react';
import { 
    MessageSquare, 
    Link2, 
    Unlink, 
    Copy, 
    CheckCircle, 
    AlertCircle,
    RefreshCw,
    Smartphone,
    Clock
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

const API_BASE = '/api/wecom';

export default function WeComBinding() {
    const { token } = useAuth();
    const [loading, setLoading] = useState(true);
    const [bindingStatus, setBindingStatus] = useState(null);
    const [bindCode, setBindCode] = useState(null);
    const [countdown, setCountdown] = useState(0);
    const [operating, setOperating] = useState(false);

    // 获取绑定状态
    const fetchStatus = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${API_BASE}/status`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await response.json();
            if (data.success) {
                setBindingStatus(data.data);
            }
        } catch (error) {
            console.error('获取绑定状态失败:', error);
            toast.error('获取绑定状态失败');
        } finally {
            setLoading(false);
        }
    };

    // 生成绑定验证码
    const generateBindCode = async () => {
        try {
            setOperating(true);
            const response = await fetch(`${API_BASE}/bindcode`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await response.json();

            if (data.success) {
                setBindCode(data.data.code);
                setCountdown(data.data.expiresIn);
                toast.success('验证码已生成');
            } else {
                toast.error(data.error || '生成验证码失败');
            }
        } catch (error) {
            console.error('生成验证码失败:', error);
            toast.error('生成验证码失败');
        } finally {
            setOperating(false);
        }
    };

    // 解除绑定
    const handleUnbind = async () => {
        if (!window.confirm('确定要解除企业微信绑定吗？解除后将无法通过企业微信使用 AI 助手。')) {
            return;
        }

        try {
            setOperating(true);
            const response = await fetch(`${API_BASE}/unbind`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await response.json();

            if (data.success) {
                toast.success('已解除绑定');
                setBindingStatus({ bound: false });
                setBindCode(null);
            } else {
                toast.error(data.error || '解除绑定失败');
            }
        } catch (error) {
            console.error('解除绑定失败:', error);
            toast.error('解除绑定失败');
        } finally {
            setOperating(false);
        }
    };

    // 复制验证码
    const copyCode = () => {
        if (bindCode) {
            navigator.clipboard.writeText(bindCode);
            toast.success('验证码已复制');
        }
    };

    // 初始化
    useEffect(() => {
        fetchStatus();
    }, []);

    // 倒计时
    useEffect(() => {
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        } else if (countdown === 0 && bindCode) {
            setBindCode(null);
            toast('验证码已过期', { icon: '⏰' });
        }
    }, [countdown, bindCode]);

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-green-50 to-emerald-50">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-500 rounded-lg">
                        <MessageSquare className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-gray-900">企业微信绑定</h3>
                        <p className="text-sm text-gray-500">绑定后可通过企业微信与 AI 助手对话</p>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="p-6">
                {/* 绑定状态 */}
                <div className="mb-6">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="text-sm font-medium text-gray-700">当前状态</span>
                        {bindingStatus?.bound ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                                <CheckCircle className="w-3 h-3" />
                                已绑定
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                                <AlertCircle className="w-3 h-3" />
                                未绑定
                            </span>
                        )}
                    </div>

                    {bindingStatus?.bound && bindingStatus?.boundAt && (
                        <p className="text-xs text-gray-500">
                            绑定时间: {new Date(bindingStatus.boundAt).toLocaleString()}
                        </p>
                    )}
                </div>

                {/* 已绑定状态 */}
                {bindingStatus?.bound ? (
                    <div className="space-y-4">
                        <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                            <div className="flex items-start gap-3">
                                <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                                <div>
                                    <p className="font-medium text-green-800">绑定成功</p>
                                    <p className="text-sm text-green-600 mt-1">
                                        您可以在企业微信中向 AI 助手发送消息，直接进行对话。
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-50 rounded-lg">
                            <h4 className="font-medium text-gray-800 mb-2">使用示例</h4>
                            <ul className="text-sm text-gray-600 space-y-1">
                                <li>• 发送 "我的待办任务" 查看任务列表</li>
                                <li>• 发送 "帮我请假明天一天" 发起请假</li>
                                <li>• 发送 "差旅报销标准是什么" 查询制度</li>
                                <li>• 发送任何问题，AI 助手都会尝试帮您解答</li>
                            </ul>
                        </div>

                        <button
                            onClick={handleUnbind}
                            disabled={operating}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                        >
                            <Unlink className="w-4 h-4" />
                            解除绑定
                        </button>
                    </div>
                ) : (
                    /* 未绑定状态 */
                    <div className="space-y-4">
                        {/* 绑定步骤说明 */}
                        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                            <h4 className="font-medium text-blue-800 mb-3">绑定步骤</h4>
                            <ol className="text-sm text-blue-700 space-y-2">
                                <li className="flex items-start gap-2">
                                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-200 text-blue-800 text-xs flex items-center justify-center font-medium">1</span>
                                    <span>点击下方按钮生成验证码</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-200 text-blue-800 text-xs flex items-center justify-center font-medium">2</span>
                                    <span>打开企业微信，找到「AI 办公助手」应用</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-200 text-blue-800 text-xs flex items-center justify-center font-medium">3</span>
                                    <span>向 AI 助手发送验证码完成绑定</span>
                                </li>
                            </ol>
                        </div>

                        {/* 验证码显示区域 */}
                        {bindCode ? (
                            <div className="p-4 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                                <div className="text-center">
                                    <p className="text-sm text-gray-500 mb-2">请在企业微信中发送以下验证码</p>
                                    <div className="flex items-center justify-center gap-3">
                                        <span className="text-3xl font-mono font-bold text-gray-900 tracking-widest">
                                            {bindCode}
                                        </span>
                                        <button
                                            onClick={copyCode}
                                            className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                                            title="复制验证码"
                                        >
                                            <Copy className="w-5 h-5 text-gray-500" />
                                        </button>
                                    </div>
                                    <div className="flex items-center justify-center gap-1 mt-3 text-sm text-orange-600">
                                        <Clock className="w-4 h-4" />
                                        <span>有效期剩余 {Math.floor(countdown / 60)}:{String(countdown % 60).padStart(2, '0')}</span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <button
                                onClick={generateBindCode}
                                disabled={operating}
                                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-500 hover:bg-green-600 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
                            >
                                {operating ? (
                                    <RefreshCw className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Link2 className="w-5 h-5" />
                                )}
                                生成绑定验证码
                            </button>
                        )}

                        {/* 刷新绑定状态 */}
                        {bindCode && (
                            <button
                                onClick={fetchStatus}
                                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                <RefreshCw className="w-4 h-4" />
                                已发送验证码？点击刷新状态
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 bg-gray-50 border-t border-gray-100">
                <div className="flex items-center gap-2 text-xs text-gray-500">
                    <Smartphone className="w-4 h-4" />
                    <span>绑定后支持在企业微信中使用 AI 助手的全部功能</span>
                </div>
            </div>
        </div>
    );
}
