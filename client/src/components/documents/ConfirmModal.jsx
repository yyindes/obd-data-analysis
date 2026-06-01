import { AlertTriangle, RefreshCw, Type, X } from 'lucide-react';

/**
 * 确认弹窗组件
 * @param {Object} props
 * @param {boolean} props.show - 是否显示
 * @param {string} props.type - 类型: 'danger' | 'info' | 'progress'
 * @param {string} props.title - 标题
 * @param {string} props.message - 消息内容
 * @param {string} props.confirmText - 确认按钮文字
 * @param {number} props.count - 删除数量（可选）
 * @param {function} props.onConfirm - 确认回调
 * @param {function} props.onCancel - 取消回调
 */
export default function ConfirmModal({
  show,
  type = 'danger',
  title,
  message,
  confirmText = '确认删除',
  count,
  onConfirm,
  onCancel
}) {
  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div 
        className="bg-white rounded-2xl w-full max-w-md shadow-2xl transform transition-all animate-in fade-in zoom-in duration-200"
        onClick={e => e.stopPropagation()}
      >
        {/* 弹窗头部 */}
        <div className="p-6 text-center">
          {/* 图标 */}
          <div className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center mb-4 ${
            type === 'progress' ? 'bg-blue-100' :
            type === 'info' ? 'bg-blue-100' : 'bg-red-100'
          }`}>
            {type === 'progress' ? (
              <RefreshCw size={32} className="text-blue-500 animate-spin" />
            ) : type === 'info' ? (
              <Type size={32} className="text-blue-500" />
            ) : (
              <AlertTriangle size={32} className="text-red-500" />
            )}
          </div>
          
          {/* 标题 */}
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            {title}
          </h3>
          
          {/* 描述 */}
          <p className="text-gray-600 mb-4 whitespace-pre-line">
            {message}
          </p>
          
          {/* 进度条 - 只在progress类型时显示 */}
          {type === 'progress' && (
            <div className="mb-4">
              <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div className="bg-blue-500 h-2 rounded-full animate-pulse" style={{ width: '100%' }}></div>
              </div>
              <p className="text-sm text-gray-500 mt-2">正在处理中，请勿关闭此页面...</p>
            </div>
          )}
          
          {/* 删除数量警告 */}
          {type !== 'info' && type !== 'progress' && count && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
              <div className="flex items-center justify-center gap-2 text-red-600">
                <AlertTriangle size={18} />
                <span className="font-medium">
                  此操作将删除 <span className="text-red-700 font-bold text-lg">{count}</span> 篇文档
                </span>
              </div>
              <p className="text-red-500 text-sm mt-2">删除后不可恢复，请谨慎操作！</p>
            </div>
          )}
        </div>
        
        {/* 按钮区域 - progress类型不显示按钮 */}
        {type !== 'progress' && (
          <div className="flex border-t border-gray-100">
            <button
              onClick={onCancel}
              className="flex-1 px-6 py-4 text-gray-600 font-medium hover:bg-gray-50 transition-colors rounded-bl-2xl"
            >
              取消
            </button>
            <button
              onClick={onConfirm}
              className={`flex-1 px-6 py-4 text-white font-medium transition-colors rounded-br-2xl ${
                type === 'info' 
                  ? 'bg-blue-500 hover:bg-blue-600' 
                  : 'bg-red-500 hover:bg-red-600'
              }`}
            >
              {confirmText}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
