/**
 * ApprovalModal - Human-in-the-Loop 审批弹窗
 * 用于敏感操作的用户确认
 */

import { AlertTriangle, Shield, X, Check, AlertCircle } from 'lucide-react';

const RISK_COLORS = {
    low: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', icon: 'text-green-500' },
    medium: { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700', icon: 'text-yellow-500' },
    high: { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', icon: 'text-orange-500' },
    critical: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', icon: 'text-red-500' }
};

const RISK_LABELS = {
    low: '低风险',
    medium: '中等风险',
    high: '高风险',
    critical: '严重风险'
};

export default function ApprovalModal({
    show,
    approvalInfo,
    onApprove,
    onReject,
    onClose
}) {
    if (!show || !approvalInfo) return null;

    const riskLevel = approvalInfo.riskLevel || 'medium';
    const colors = RISK_COLORS[riskLevel] || RISK_COLORS.medium;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className={`bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden ${colors.border} border-2`}>
                {/* Header */}
                <div className={`${colors.bg} px-6 py-4 flex items-center justify-between`}>
                    <div className="flex items-center space-x-3">
                        <div className={`p-2 rounded-full ${colors.bg} ${colors.icon}`}>
                            <Shield className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className={`font-semibold ${colors.text}`}>需要您的确认</h3>
                            <span className={`text-xs ${colors.text} opacity-75`}>{RISK_LABELS[riskLevel]}</span>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 rounded-full hover:bg-white/50 transition-colors"
                    >
                        <X className="w-5 h-5 text-gray-500" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-4">
                    {/* Reason */}
                    <div className="flex items-start space-x-3">
                        <AlertCircle className={`w-5 h-5 mt-0.5 ${colors.icon}`} />
                        <div>
                            <p className="font-medium text-gray-900">{approvalInfo.reason}</p>
                            <p className="text-sm text-gray-600 mt-1">{approvalInfo.message}</p>
                        </div>
                    </div>

                    {/* Tool Info */}
                    <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">操作详情</p>
                        <p className="font-mono text-sm text-gray-800">{approvalInfo.toolName}</p>
                        {approvalInfo.params && Object.keys(approvalInfo.params).length > 0 && (
                            <div className="mt-2 text-xs text-gray-600">
                                {Object.entries(approvalInfo.params).slice(0, 3).map(([key, value]) => (
                                    <div key={key} className="flex">
                                        <span className="text-gray-500 mr-1">{key}:</span>
                                        <span className="truncate">{String(value).substring(0, 50)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Warning for critical */}
                    {riskLevel === 'critical' && (
                        <div className="flex items-center space-x-2 text-red-600 bg-red-50 rounded-lg p-3">
                            <AlertTriangle className="w-5 h-5" />
                            <p className="text-sm font-medium">此操作不可撤销，请谨慎确认</p>
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="px-6 py-4 bg-gray-50 flex justify-end space-x-3">
                    <button
                        onClick={onReject}
                        className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        取消
                    </button>
                    <button
                        onClick={onApprove}
                        className={`px-4 py-2 text-white rounded-lg transition-colors flex items-center space-x-2 ${riskLevel === 'critical'
                                ? 'bg-red-600 hover:bg-red-700'
                                : riskLevel === 'high'
                                    ? 'bg-orange-600 hover:bg-orange-700'
                                    : 'bg-blue-600 hover:bg-blue-700'
                            }`}
                    >
                        <Check className="w-4 h-4" />
                        <span>确认执行</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
