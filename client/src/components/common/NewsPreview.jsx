import { X, Calendar, Eye, Tag, ArrowLeft } from 'lucide-react';
import { createPortal } from 'react-dom';

/**
 * 新闻内容预览模态框
 * 模拟官网前台样式展示新闻内容
 */
export default function NewsPreview({ news, onClose }) {
    if (!news) return null;

    // 分类映射
    const categoryLabels = {
        company: '公司动态',
        industry: '行业动态',
        notifications: '通知公告',
        party: '党建引领',
        testing: '检测动态',
        innovation: '科技创新',
        integrity: '廉洁文化',
        activities: '党建活动',
        learning: '理论学习'
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        try {
            return new Date(dateStr).toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch {
            return dateStr;
        }
    };

    return createPortal(
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col">
                {/* 预览标题栏 */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
                    <div className="flex items-center gap-3">
                        <Eye className="text-blue-600" size={20} />
                        <span className="font-bold text-slate-800">内容预览</span>
                        <span className="text-xs px-2 py-1 bg-blue-100 text-blue-600 rounded-full">模拟前台展示</span>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* 预览内容区 - 模拟前台样式 */}
                <div className="flex-1 overflow-y-auto">
                    {/* 模拟官网页面背景 */}
                    <div className="bg-gradient-to-b from-slate-50 to-white min-h-full">
                        {/* 文章头部 */}
                        <div className="max-w-3xl mx-auto px-8 pt-12">
                            {/* 分类标签 */}
                            <div className="flex items-center gap-2 mb-4">
                                <span className="px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded-full">
                                    {categoryLabels[news.category] || news.category}
                                </span>
                                {news.is_published ? (
                                    <span className="px-3 py-1 bg-green-100 text-green-700 text-xs rounded-full">已发布</span>
                                ) : (
                                    <span className="px-3 py-1 bg-orange-100 text-orange-700 text-xs rounded-full">草稿</span>
                                )}
                            </div>

                            {/* 标题 */}
                            <h1 className="text-3xl md:text-4xl font-black text-slate-900 leading-tight mb-6">
                                {news.title}
                            </h1>

                            {/* 元信息 */}
                            <div className="flex items-center gap-6 text-sm text-slate-500 mb-8 pb-8 border-b border-slate-200">
                                {news.publish_date && (
                                    <div className="flex items-center gap-2">
                                        <Calendar size={16} />
                                        {formatDate(news.publish_date)}
                                    </div>
                                )}
                                <div className="flex items-center gap-2">
                                    <Eye size={16} />
                                    {news.views || 0} 次阅读
                                </div>
                            </div>
                        </div>

                        {/* 封面图片 */}
                        {news.image_url && (
                            <div className="max-w-4xl mx-auto px-8 mb-8">
                                <img
                                    src={news.image_url}
                                    alt={news.title}
                                    className="w-full rounded-2xl shadow-lg object-cover max-h-[400px]"
                                />
                            </div>
                        )}

                        {/* 摘要 */}
                        {news.summary && (
                            <div className="max-w-3xl mx-auto px-8 mb-8">
                                <div className="p-6 bg-blue-50 rounded-xl border-l-4 border-blue-600">
                                    <p className="text-slate-700 leading-relaxed italic">{news.summary}</p>
                                </div>
                            </div>
                        )}

                        {/* 正文内容 */}
                        <div className="max-w-3xl mx-auto px-8 pb-12">
                            <div
                                className="prose prose-slate prose-lg max-w-none
                                    prose-headings:font-bold prose-headings:text-slate-900
                                    prose-p:text-slate-600 prose-p:leading-relaxed
                                    prose-a:text-blue-600 prose-a:no-underline hover:prose-a:underline
                                    prose-img:rounded-xl prose-img:shadow-md
                                    prose-blockquote:border-blue-600 prose-blockquote:bg-slate-50 prose-blockquote:py-1"
                                dangerouslySetInnerHTML={{ __html: news.content || '<p class="text-slate-400">暂无正文内容</p>' }}
                            />
                        </div>
                    </div>
                </div>

                {/* 底部操作栏 */}
                <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0 flex justify-between items-center">
                    <p className="text-xs text-slate-400">
                        此为预览效果，实际展示可能因前台样式略有差异
                    </p>
                    <button
                        onClick={onClose}
                        className="px-6 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors font-medium"
                    >
                        关闭预览
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
