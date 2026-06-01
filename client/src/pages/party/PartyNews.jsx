import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
    Newspaper, Calendar, Eye, Heart, MessageCircle, Share2,
    ChevronRight, Tag
} from 'lucide-react';
import toast from 'react-hot-toast';

// 新闻分类
const NEWS_CATEGORIES = [
    { key: 'all', label: '全部' },
    { key: 'policy', label: '政策解读' },
    { key: 'activity', label: '活动报道' },
    { key: 'honor', label: '荣誉表彰' },
    { key: 'culture', label: '廉政建设' }
];

export default function PartyNews() {
    const { user } = useAuth();
    const [news, setNews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [category, setCategory] = useState('all');

    useEffect(() => { loadData(); }, [category]);

    const loadData = async () => {
        setLoading(true);
        try {
            setNews([
                {
                    id: 1,
                    title: '公司党委召开2024年度党建工作会议',
                    summary: '会议总结了2023年党建工作成果，部署了2024年重点任务...',
                    category: 'activity',
                    cover: null,
                    views: 256,
                    likes: 45,
                    created_at: '2024-01-18',
                    is_top: true
                },
                {
                    id: 2,
                    title: '学习贯彻党的二十大精神专题培训圆满结束',
                    summary: '为期三天的专题培训班顺利结业，全体党员参与学习...',
                    category: 'activity',
                    cover: null,
                    views: 189,
                    likes: 32,
                    created_at: '2024-01-15',
                    is_top: false
                },
                {
                    id: 3,
                    title: '公司荣获"先进基层党组织"称号',
                    summary: '在全市党建工作表彰大会上，公司党委获此殊荣...',
                    category: 'honor',
                    cover: null,
                    views: 321,
                    likes: 89,
                    created_at: '2024-01-10',
                    is_top: false
                },
                {
                    id: 4,
                    title: '廉政建设月度提醒',
                    summary: '各位党员同志请注意节日期间的纪律要求...',
                    category: 'culture',
                    cover: null,
                    views: 145,
                    likes: 12,
                    created_at: '2024-01-08',
                    is_top: false
                }
            ].filter(n => category === 'all' || n.category === category));
        } catch (error) { toast.error('加载失败'); }
        finally { setLoading(false); }
    };

    return (
        <div className="space-y-6">
            <div className="relative bg-gradient-to-r from-red-600 via-red-700 to-red-800 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute inset-0 bg-grid-white/10" />
                <div className="relative flex items-center gap-4">
                    <div className="p-3 bg-white/20 rounded-xl"><Newspaper size={32} /></div>
                    <div><h1 className="text-2xl font-bold">党建动态</h1><p className="text-white/80 mt-1">党建新闻、支部风采、廉政建设</p></div>
                </div>
            </div>

            {/* 分类筛选 */}
            <div className="flex gap-2 overflow-x-auto pb-2">
                {NEWS_CATEGORIES.map(cat => (
                    <button
                        key={cat.key}
                        onClick={() => setCategory(cat.key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${category === cat.key
                                ? 'bg-red-500 text-white'
                                : 'bg-white border text-gray-600 hover:bg-gray-50'
                            }`}
                    >
                        {cat.label}
                    </button>
                ))}
            </div>

            {/* 新闻列表 */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-red-500 border-t-transparent" />
                </div>
            ) : (
                <div className="space-y-4">
                    {news.map(item => (
                        <div key={item.id} className={`bg-white rounded-xl border p-5 hover:shadow-md transition-all cursor-pointer ${item.is_top ? 'border-red-200 bg-red-50/50' : ''}`}>
                            <div className="flex gap-4">
                                {/* 封面占位 */}
                                <div className="w-32 h-20 bg-gray-100 rounded-lg flex-shrink-0 flex items-center justify-center">
                                    <Newspaper size={24} className="text-gray-300" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        {item.is_top && <span className="px-2 py-0.5 bg-red-500 text-white text-xs rounded">置顶</span>}
                                        <h3 className="font-semibold text-gray-900 truncate">{item.title}</h3>
                                    </div>
                                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{item.summary}</p>
                                    <div className="flex items-center gap-4 mt-3 text-sm text-gray-400">
                                        <span className="flex items-center gap-1"><Calendar size={14} />{item.created_at}</span>
                                        <span className="flex items-center gap-1"><Eye size={14} />{item.views}</span>
                                        <span className="flex items-center gap-1"><Heart size={14} />{item.likes}</span>
                                    </div>
                                </div>
                                <ChevronRight size={20} className="text-gray-300 self-center" />
                            </div>
                        </div>
                    ))}
                    {news.length === 0 && (
                        <div className="text-center py-12 text-gray-500">暂无新闻</div>
                    )}
                </div>
            )}
        </div>
    );
}
