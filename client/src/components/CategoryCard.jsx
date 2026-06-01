import { Link } from 'react-router-dom';

export default function CategoryCard({ category }) {
  return (
    <Link
      to={`/?category=${category.id}`}
      className="bg-white rounded-xl shadow-sm border hover:shadow-md transition-all p-5 group"
    >
      <div className="flex items-center space-x-4">
        <div
          className="w-12 h-12 rounded-lg flex items-center justify-center text-2xl"
          style={{ backgroundColor: `${category.color}20` }}
        >
          {category.icon}
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 group-hover:text-primary-600 transition">
            {category.name}
          </h3>
          <p className="text-sm text-gray-500 mt-1 line-clamp-1">
            {category.description || '暂无描述'}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {category.document_count || 0} 篇文档
          </p>
        </div>
      </div>
    </Link>
  );
}
