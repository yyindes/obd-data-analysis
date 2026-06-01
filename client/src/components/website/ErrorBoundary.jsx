import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

/**
 * 错误边界组件
 * 捕获子组件渲染错误，防止整个页面崩溃
 */
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        this.setState({ error, errorInfo });

        // 可以在这里上报错误到监控服务
        console.error('ErrorBoundary caught an error:', error, errorInfo);
    }

    handleReset = () => {
        this.setState({ hasError: false, error: null, errorInfo: null });
    };

    render() {
        if (this.state.hasError) {
            // 自定义错误界面
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
                    <div className="max-w-lg w-full bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 p-8 text-center">
                        {/* 错误图标 */}
                        <div className="w-20 h-20 mx-auto mb-6 bg-red-50 rounded-full flex items-center justify-center">
                            <AlertTriangle className="text-red-500" size={40} />
                        </div>

                        {/* 错误标题 */}
                        <h1 className="text-2xl font-bold text-slate-900 mb-3">
                            页面加载出错
                        </h1>

                        {/* 错误描述 */}
                        <p className="text-slate-500 mb-8 leading-relaxed">
                            抱歉，页面遇到了一些问题。这可能是临时性的，请尝试刷新页面或返回首页。
                        </p>

                        {/* 操作按钮 */}
                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <button
                                onClick={() => window.location.reload()}
                                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-medium shadow-lg shadow-blue-200"
                            >
                                <RefreshCw size={18} />
                                刷新页面
                            </button>
                            <Link
                                to="/website"
                                onClick={this.handleReset}
                                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 transition-colors font-medium"
                            >
                                <Home size={18} />
                                返回首页
                            </Link>
                        </div>

                        {/* 开发模式下显示错误详情 */}
                        {process.env.NODE_ENV === 'development' && this.state.error && (
                            <details className="mt-8 text-left">
                                <summary className="text-sm text-slate-400 cursor-pointer hover:text-slate-600">
                                    查看错误详情 (仅开发模式)
                                </summary>
                                <div className="mt-4 p-4 bg-slate-50 rounded-xl overflow-auto max-h-64">
                                    <pre className="text-xs text-red-600 whitespace-pre-wrap">
                                        {this.state.error.toString()}
                                    </pre>
                                    {this.state.errorInfo && (
                                        <pre className="text-xs text-slate-500 mt-2 whitespace-pre-wrap">
                                            {this.state.errorInfo.componentStack}
                                        </pre>
                                    )}
                                </div>
                            </details>
                        )}
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;

/**
 * 网站内容错误边界 - 更轻量的版本
 */
export function ContentErrorBoundary({ children }) {
    return (
        <ErrorBoundary
            fallback={
                <div className="py-20 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 bg-orange-50 rounded-full flex items-center justify-center">
                        <AlertTriangle className="text-orange-500" size={32} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mb-2">内容加载失败</h3>
                    <p className="text-slate-500 mb-4">请刷新页面重试</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors text-sm"
                    >
                        <RefreshCw size={14} />
                        刷新
                    </button>
                </div>
            }
        >
            {children}
        </ErrorBoundary>
    );
}
