import React from 'react';
import { AlertTriangle, RefreshCw, Home, ChevronLeft } from 'lucide-react';
import { publicPath } from '../config/runtime';

/**
 * React 错误边界组件
 * 捕获子组件的 JavaScript 错误，防止整个应用崩溃
 */
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            hasError: false,
            error: null,
            errorInfo: null
        };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        this.setState({ errorInfo });

        // 记录错误到控制台
        console.error('ErrorBoundary caught an error:', error, errorInfo);

        // TODO: 可以发送到错误监控服务（如 Sentry）
    }

    handleReload = () => {
        window.location.reload();
    };

    handleGoBack = () => {
        window.history.back();
    };

    handleGoHome = () => {
        window.location.href = publicPath('/');
    };

    render() {
        if (this.state.hasError) {
            // 自定义 fallback UI
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                    <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
                        {/* 图标 */}
                        <div className="w-20 h-20 mx-auto mb-6 bg-red-50 rounded-full flex items-center justify-center">
                            <AlertTriangle className="w-10 h-10 text-red-500" />
                        </div>

                        {/* 标题 */}
                        <h1 className="text-2xl font-bold text-slate-900 mb-2">
                            页面出现问题
                        </h1>
                        <p className="text-slate-500 mb-6">
                            很抱歉，页面加载过程中出现了错误。请尝试刷新页面或返回首页。
                        </p>

                        {/* 错误信息（开发模式显示） */}
                        {process.env.NODE_ENV === 'development' && this.state.error && (
                            <div className="mb-6 p-4 bg-slate-100 rounded-lg text-left">
                                <p className="text-sm font-mono text-red-600 break-all">
                                    {this.state.error.toString()}
                                </p>
                            </div>
                        )}

                        {/* 操作按钮 */}
                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <button
                                onClick={this.handleGoBack}
                                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors font-medium"
                            >
                                <ChevronLeft size={18} />
                                返回上页
                            </button>
                            <button
                                onClick={this.handleReload}
                                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                            >
                                <RefreshCw size={18} />
                                刷新页面
                            </button>
                            <button
                                onClick={this.handleGoHome}
                                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-800 text-white rounded-lg hover:bg-slate-900 transition-colors font-medium"
                            >
                                <Home size={18} />
                                返回首页
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
