import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Box, MapPin, Tag, User, Calendar, Shield, Building2, Package, AlertCircle } from 'lucide-react';

// 使用原生 fetch，不走 token 拦截器
const API_BASE = '/api';

export default function EquipmentPublic() {
  const { code } = useParams();
  const [searchParams] = useSearchParams();
  const codeFromQuery = searchParams.get('code');
  const equipmentCode = code || codeFromQuery;
  
  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (equipmentCode) {
      loadEquipment();
    }
  }, [equipmentCode]);

  const loadEquipment = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${API_BASE}/equipment/public/${equipmentCode}`);
      if (!res.ok) {
        if (res.status === 404) {
          setError('设备不存在');
        } else {
          setError('获取设备信息失败');
        }
        return;
      }
      const data = await res.json();
      setEquipment(data);
    } catch (err) {
      setError('网络错误，请检查连接');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return '-';
    return date.split('T')[0];
  };

  // 解析图片
  const images = equipment?.images ? equipment.images.split(',').filter(Boolean) : [];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-500 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-500">加载中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full mx-auto flex items-center justify-center mb-4">
            <AlertCircle size={32} className="text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">{error}</h2>
          <p className="text-gray-500 mb-4">设备编码: {equipmentCode}</p>
        </div>
      </div>
    );
  }

  if (!equipment) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* 头部背景 */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 pt-8 pb-24 px-4">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-2 text-white/80 text-sm mb-2">
            <Building2 size={16} />
            <span>设备资产管理系统</span>
          </div>
          <h1 className="text-2xl font-bold text-white">设备信息</h1>
        </div>
      </div>

      {/* 主内容卡片 */}
      <div className="max-w-lg mx-auto px-4 -mt-16">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          {/* 设备图片 */}
          {images.length > 0 ? (
            <div className="aspect-video bg-gray-100">
              <img 
                src={images[0]} 
                alt={equipment.name}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="aspect-video bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center">
              <Package size={64} className="text-indigo-300" />
            </div>
          )}

          {/* 设备名称和状态 */}
          <div className="p-6 border-b">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{equipment.name}</h2>
                <p className="text-gray-500 mt-1">{equipment.model || '未填写型号'}</p>
              </div>
              <span className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-medium ${equipment.status_color || 'bg-gray-100 text-gray-700'}`}>
                {equipment.status_label || equipment.status}
              </span>
            </div>
          </div>

          {/* 设备信息 */}
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <InfoItem 
                icon={Tag} 
                label="设备编码" 
                value={equipment.code} 
              />
              <InfoItem 
                icon={Box} 
                label="设备分类" 
                value={equipment.category_name || '-'} 
              />
              <InfoItem 
                icon={Shield} 
                label="品牌" 
                value={equipment.brand || '-'} 
              />
              <InfoItem 
                icon={MapPin} 
                label="存放位置" 
                value={equipment.location || '-'} 
              />
              <InfoItem 
                icon={User} 
                label="保管人" 
                value={equipment.custodian_name || '-'} 
              />
              <InfoItem 
                icon={Calendar} 
                label="购置日期" 
                value={formatDate(equipment.purchase_date)} 
              />
            </div>

            {equipment.specifications && (
              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium text-gray-500 mb-2">规格参数</h3>
                <p className="text-gray-700">{equipment.specifications}</p>
              </div>
            )}

            {equipment.description && (
              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium text-gray-500 mb-2">设备说明</h3>
                <p className="text-gray-700">{equipment.description}</p>
              </div>
            )}

            {/* 多图展示 */}
            {images.length > 1 && (
              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium text-gray-500 mb-3">更多图片</h3>
                <div className="grid grid-cols-3 gap-2">
                  {images.slice(1).map((img, idx) => (
                    <div key={idx} className="aspect-square rounded-lg overflow-hidden bg-gray-100">
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 底部 */}
          <div className="px-6 py-4 bg-gray-50 text-center">
            <p className="text-xs text-gray-400">
              扫码时间: {new Date().toLocaleString('zh-CN')}
            </p>
          </div>
        </div>

        {/* 底部提示 */}
        <p className="text-center text-gray-400 text-sm mt-6 pb-8">
          设备资产管理系统
        </p>
      </div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0">
        <Icon size={16} className="text-indigo-500" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-gray-400">{label}</p>
        <p className="text-sm font-medium text-gray-700 truncate">{value}</p>
      </div>
    </div>
  );
}
