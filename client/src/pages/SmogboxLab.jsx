import { useState } from 'react';
import { FlaskConical, ExternalLink, Maximize2, Minimize2, RefreshCw } from 'lucide-react';

export default function SmogboxLab() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  // 烟雾箱系统地址
  const SMOGBOX_URL = 'http://localhost:5176/sys/admin';
  
  const handleRefresh = () => {
    setIsLoading(true);
    const iframe = document.getElementById('smogbox-iframe');
    if (iframe) {
      iframe.src = iframe.src;
    }
  };
  
  const handleOpenExternal = () => {
    window.open(SMOGBOX_URL, '_blank');
  };
  
  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  return (
    <div className={`${isFullscreen ? 'fixed inset-0 z-50 bg-white' : 'h-full'} flex flex-col`}>
      {/* 顶部工具栏 */}
      <div className="flex-shrink-0 bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-xl">
              <FlaskConical size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold">光化学烟雾箱实验室</h1>
              <p className="text-indigo-200 text-sm">实验管理 · 设备监控 · 数据分析</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              title="刷新"
            >
              <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={toggleFullscreen}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              title={isFullscreen ? '退出全屏' : '全屏显示'}
            >
              {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
            </button>
            <button
              onClick={handleOpenExternal}
              className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
            >
              <ExternalLink size={18} />
              <span className="hidden sm:inline">新窗口打开</span>
            </button>
          </div>
        </div>
      </div>
      
      {/* iframe 容器 */}
      <div className="flex-1 relative bg-gray-100">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white z-10">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
              <p className="text-gray-600">正在加载烟雾箱系统...</p>
            </div>
          </div>
        )}
        
        <iframe
          id="smogbox-iframe"
          src={SMOGBOX_URL}
          className="w-full h-full border-0"
          onLoad={() => setIsLoading(false)}
          onError={() => setIsLoading(false)}
          title="烟雾箱实验室管理系统"
          allow="fullscreen"
        />
      </div>
    </div>
  );
}
