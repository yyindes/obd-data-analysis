import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import {
  BookOpen, FileText, Video, Link2, Plus, Eye, Download, RefreshCw,
  Search, Filter, Star, Clock, CheckCircle, Award, Bot, Sparkles
} from 'lucide-react';

export default function PartyLearning() {
  const { token, user } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ category: '' });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);

  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  });

  // 学习分类
  const categories = {
    theory: { label: '理论学习', icon: BookOpen, color: 'bg-red-100 text-red-700' },
    policy: { label: '政策文件', icon: FileText, color: 'bg-blue-100 text-blue-700' },
    video: { label: '视频课程', icon: Video, color: 'bg-purple-100 text-purple-700' },
    party_history: { label: '党史学习', icon: Star, color: 'bg-yellow-100 text-yellow-700' },
    discipline: { label: '廉政教育', icon: Award, color: 'bg-green-100 text-green-700' }
  };

  // 获取学习资料
  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([_, v]) => v)));
      const res = await api.get(`/party/learning?${params}`);
      if (res.data.success) {
        setMaterials(res.data.data);
      }
    } catch (error) {
      console.error('获取学习资料失败:', error);
    } finally {
      setLoading(false);
    }
  }, [token, filters]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  // 创建资料
  const [newMaterial, setNewMaterial] = useState({
    title: '', category: 'theory', content: '', is_required: false
  });

  const handleCreate = async () => {
    try {
      const res = await api.post('/party/learning', newMaterial);
      if (res.data.success) {
        alert('学习资料创建成功');
        setShowCreateModal(false);
        setNewMaterial({ title: '', category: 'theory', content: '', is_required: false });
        fetchMaterials();
      }
    } catch (error) {
      console.error('创建失败:', error);
      alert('创建失败: ' + (error.response?.data?.message || error.message));
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-red-600 to-orange-600 rounded-xl shadow-lg">
            <BookOpen className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">党建学习</h1>
            <p className="text-gray-500 text-sm">理论学习、党史教育、在线考试</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-red-50 to-orange-50 text-red-600 border border-red-200 rounded-lg hover:shadow-md transition-all">
            <Bot size={18} />
            <Sparkles size={14} />
            <span>AI推荐</span>
          </button>
          {user?.role === 'admin' && (
            <button 
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors shadow-lg"
            >
              <Plus size={18} />
              <span>上传资料</span>
            </button>
          )}
        </div>
      </div>

      {/* AI学习建议 */}
      <div className="bg-gradient-to-r from-red-50 via-orange-50 to-yellow-50 rounded-2xl p-6 border border-red-100">
        <div className="flex items-center gap-2 mb-4">
          <Bot className="text-red-600" size={24} />
          <h3 className="text-lg font-bold text-red-800">AI学习推荐</h3>
          <Sparkles className="text-orange-500" size={16} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl p-4 border border-red-100">
            <div className="flex items-center gap-2 mb-2">
              <Star className="text-yellow-500" size={18} />
              <span className="font-medium text-gray-700">必学内容</span>
            </div>
            <p className="text-sm text-gray-500">本月有3份必学材料待完成，建议优先学习党的二十大报告要点。</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-red-100">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="text-blue-500" size={18} />
              <span className="font-medium text-gray-700">学习进度</span>
            </div>
            <p className="text-sm text-gray-500">您本月学习时长累计8.5小时，达标率85%，继续保持！</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-red-100">
            <div className="flex items-center gap-2 mb-2">
              <Award className="text-green-500" size={18} />
              <span className="font-medium text-gray-700">个性推荐</span>
            </div>
            <p className="text-sm text-gray-500">根据您的学习记录，推荐《新时代中国特色社会主义》专题。</p>
          </div>
        </div>
      </div>

      {/* 分类筛选 */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setFilters({ category: '' })}
          className={`px-4 py-2 rounded-lg transition-colors ${
            !filters.category ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          全部
        </button>
        {Object.entries(categories).map(([key, val]) => {
          const Icon = val.icon;
          return (
            <button
              key={key}
              onClick={() => setFilters({ category: key })}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                filters.category === key ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Icon size={16} />
              {val.label}
            </button>
          );
        })}
        <button onClick={fetchMaterials} className="ml-auto flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* 学习资料列表 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600"></div>
          </div>
        ) : materials.length === 0 ? (
          <div className="col-span-full text-center py-16 text-gray-500">
            <BookOpen size={48} className="mx-auto mb-4 text-gray-300" />
            <p>暂无学习资料</p>
          </div>
        ) : (
          materials.map(material => {
            const cat = categories[material.category] || categories.theory;
            const CatIcon = cat.icon;
            
            return (
              <div key={material.id} className="bg-white rounded-xl shadow-sm border hover:shadow-md transition-all overflow-hidden">
                <div className={`h-2 ${material.is_required ? 'bg-gradient-to-r from-red-500 to-orange-500' : 'bg-gradient-to-r from-gray-200 to-gray-300'}`}></div>
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`p-2 rounded-lg ${cat.color}`}>
                      <CatIcon size={20} />
                    </div>
                    {material.is_required && (
                      <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded-full">
                        必学
                      </span>
                    )}
                  </div>
                  
                  <h3 className="font-semibold text-gray-800 mb-2 line-clamp-2">{material.title}</h3>
                  
                  <p className="text-sm text-gray-500 line-clamp-2 mb-4">
                    {material.content?.substring(0, 80) || '暂无描述'}...
                  </p>
                  
                  <div className="flex items-center justify-between pt-4 border-t">
                    <span className="text-xs text-gray-400">{cat.label}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSelectedMaterial(material)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="查看详情"
                      >
                        <Eye size={16} />
                      </button>
                      {material.attachment_url && (
                        <button className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors" title="下载">
                          <Download size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 创建资料弹窗 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b">
              <h2 className="text-xl font-bold text-gray-800">上传学习资料</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">资料标题</label>
                <input
                  type="text"
                  value={newMaterial.title}
                  onChange={(e) => setNewMaterial(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                  placeholder="请输入资料标题"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">资料分类</label>
                <select
                  value={newMaterial.category}
                  onChange={(e) => setNewMaterial(prev => ({ ...prev, category: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                >
                  {Object.entries(categories).map(([key, val]) => (
                    <option key={key} value={key}>{val.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">资料内容</label>
                <textarea
                  value={newMaterial.content}
                  onChange={(e) => setNewMaterial(prev => ({ ...prev, content: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 h-32"
                  placeholder="请输入资料内容或摘要..."
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_required"
                  checked={newMaterial.is_required}
                  onChange={(e) => setNewMaterial(prev => ({ ...prev, is_required: e.target.checked }))}
                  className="w-4 h-4 text-red-600 rounded focus:ring-red-500"
                />
                <label htmlFor="is_required" className="text-sm text-gray-700">设为必学内容</label>
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg">
                取消
              </button>
              <button onClick={handleCreate} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
                创建
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 资料详情弹窗 */}
      {selectedMaterial && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setSelectedMaterial(null)}>
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto m-4" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b bg-gradient-to-r from-red-50 to-orange-50 sticky top-0">
              <h2 className="text-xl font-bold text-gray-800">{selectedMaterial.title}</h2>
              <div className="flex items-center gap-2 mt-2">
                <span className={`px-2 py-1 rounded-lg text-xs font-medium ${categories[selectedMaterial.category]?.color || 'bg-gray-100'}`}>
                  {categories[selectedMaterial.category]?.label || '其他'}
                </span>
                {selectedMaterial.is_required && (
                  <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded-full">必学</span>
                )}
              </div>
            </div>
            <div className="p-6">
              <div className="prose max-w-none text-gray-700 whitespace-pre-wrap">
                {selectedMaterial.content || '暂无内容'}
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end sticky bottom-0">
              <button onClick={() => setSelectedMaterial(null)} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg">
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
