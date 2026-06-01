import { Link } from 'react-router-dom';
import { Eye, Star, Calendar, Tag } from 'lucide-react';

export default function DocumentCard({ document, onFavorite }) {
  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border hover:shadow-md transition-shadow p-5">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          {/* 分类标签 */}
          {document.category_name && (
            <span
              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mb-2"
              style={{ backgroundColor: `${document.category_color}20`, color: document.category_color }}
            >
              {document.category_icon} {document.category_name}
            </span>
          )}

          {/* 标题 */}
          <Link to={`/doc/${document.id}`}>
            <h3 className="text-lg font-semibold text-gray-900 hover:text-primary-600 transition line-clamp-2">
              {document.title}
            </h3>
          </Link>

          {/* 摘要 */}
          {document.summary && (
            <p className="mt-2 text-gray-600 text-sm line-clamp-2">
              {document.summary}
            </p>
          )}

          {/* 标签 */}
          {document.tags && document.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-3">
              {document.tags.slice(0, 3).map((tag, index) => (
                <span
                  key={index}
                  className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-600"
                >
                  <Tag className="w-3 h-3 mr-1" />
                  {tag}
                </span>
              ))}
              {document.tags.length > 3 && (
                <span className="text-xs text-gray-400">+{document.tags.length - 3}</span>
              )}
            </div>
          )}

          {/* 元信息 */}
          <div className="flex items-center gap-4 mt-4 text-sm text-gray-500">
            <span className="flex items-center">
              <Calendar className="w-4 h-4 mr-1" />
              {formatDate(document.created_at)}
            </span>
            <span className="flex items-center">
              <Eye className="w-4 h-4 mr-1" />
              {document.view_count}
            </span>
            {document.author_name && (
              <span>作者: {document.author_name}</span>
            )}
          </div>
        </div>

        {/* 收藏按钮 */}
        {onFavorite && (
          <button
            onClick={() => onFavorite(document.id)}
            className={`p-2 rounded-lg transition ${
              document.is_favorited
                ? 'text-yellow-500 bg-yellow-50'
                : 'text-gray-400 hover:text-yellow-500 hover:bg-yellow-50'
            }`}
          >
            <Star className={`w-5 h-5 ${document.is_favorited ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>
    </div>
  );
}
