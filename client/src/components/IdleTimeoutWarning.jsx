/**
 * IdleTimeoutWarning Component
 * 显示空闲超时警告弹窗，提醒用户即将自动登出
 */

import { Clock, AlertTriangle } from 'lucide-react';

export default function IdleTimeoutWarning({ remainingTime, onStayActive }) {
    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] flex items-center justify-center">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md mx-4 animate-in fade-in zoom-in duration-300">
                <div className="flex flex-col items-center text-center">
                    {/* 图标 */}
                    <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mb-4">
                        <AlertTriangle className="w-8 h-8 text-amber-600" />
                    </div>

                    {/* 标题 */}
                    <h2 className="text-xl font-bold text-gray-900 mb-2">
                        会话即将过期
                    </h2>

                    {/* 描述 */}
                    <p className="text-gray-600 mb-4">
                        由于长时间未操作，您的会话将在以下时间后自动结束：
                    </p>

                    {/* 倒计时 */}
                    <div className="flex items-center justify-center gap-2 bg-red-50 px-6 py-3 rounded-xl mb-6">
                        <Clock className="w-5 h-5 text-red-600" />
                        <span className="text-2xl font-bold text-red-600">
                            {remainingTime}
                        </span>
                        <span className="text-red-600">秒</span>
                    </div>

                    {/* 操作按钮 */}
                    <button
                        onClick={onStayActive}
                        className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-xl hover:shadow-lg transition-all duration-200 active:scale-95"
                    >
                        继续使用
                    </button>

                    <p className="text-xs text-gray-400 mt-4">
                        点击任意键或移动鼠标也可继续使用
                    </p>
                </div>
            </div>
        </div>
    );
}
