import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Lock, User, Eye, EyeOff, Cpu, Shield, Zap, BarChart, Briefcase, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import { STORAGE_KEYS } from '../services/api';
import { apiPath, publicPath, routePath } from '../config/runtime';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorModal, setErrorModal] = useState({ show: false, message: '' });
  const [siteConfig, setSiteConfig] = useState({
    company_name: '',
    system_name: '',
    enable_registration: true
  });

  // 加载公开配置
  useEffect(() => {
    axios.get(apiPath('/settings/public-config') + '?_t=' + Date.now())
      .then(res => {
        if (res.data) {
          setSiteConfig({
            company_name: res.data.company_name || '',
            system_name: res.data.system_name || '',
            enable_registration: res.data.enable_registration
          });
          // 更新页面标题
          if (res.data.company_name && res.data.system_name) {
            document.title = `${res.data.system_name}--${res.data.company_name}`;
          } else if (res.data.company_name) {
            document.title = res.data.company_name;
          }
        }
      })
      .catch(() => { });
  }, []);

  const handleCasdoorLogin = async () => {
    try {
      setLoading(true);
      const origin = window.location.origin;
      const response = await axios.get(apiPath(`/auth/casdoor/signin?origin=${origin}`));
      if (response.data.url) {
        window.location.href = response.data.url;
      }
    } catch (error) {
      toast.error('无法连接到认证中心');
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.username || !formData.password) {
      setErrorModal({ show: true, message: '请填写用户名和密码' });
      return;
    }

    try {
      setLoading(true);
      await login(formData.username, formData.password);
      // Double check token is in storage before navigating
      const storedToken = localStorage.getItem(STORAGE_KEYS.TOKEN);
      if (!storedToken) {
        throw new Error('Token save failed');
      }
      toast.success('登录成功');
      navigate(routePath('/obd/dashboard'));
    } catch (error) {
      // toast.error(error.response?.data?.error || '登录失败');
      setErrorModal({
        show: true,
        message: '用户名或密码错误'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">

      {/* 错误弹窗 - 横向布局 */}
      {errorModal.show && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999
        }}>
          <div className="animate-in fade-in zoom-in-95 duration-200" style={{
            background: 'white',
            borderRadius: '16px',
            padding: '24px 32px',
            maxWidth: '480px',
            width: '90%',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '24px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid rgba(255, 255, 255, 0.1)'
          }}>
            <div style={{
              flexShrink: 0,
              marginTop: '2px', // Slight visual alignment
              color: '#EF4444' // Tailwind Red 500
            }}>
              <XCircle size={36} strokeWidth={2} />
            </div>

            <div style={{ flex: 1, textAlign: 'left' }}>
              <h3 style={{ margin: '0 0 6px', color: '#1F2937', fontSize: '18px', fontWeight: 'bold' }}>
                登录失败
              </h3>
              <p style={{ margin: '0 0 20px', color: '#6B7280', fontSize: '14px', lineHeight: '1.5' }}>
                {errorModal.message}
              </p>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => setErrorModal({ show: false, message: '' })}
                  style={{
                    background: '#EF4444',
                    color: 'white',
                    border: 'none',
                    padding: '8px 24px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    boxShadow: '0 4px 6px -1px rgba(239, 68, 68, 0.2)'
                  }}
                  onMouseEnter={e => e.target.style.background = '#DC2626'}
                  onMouseLeave={e => e.target.style.background = '#EF4444'}
                >
                  重试
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 动态背景装饰 */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-cyan-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse" style={{ animationDelay: '2s' }}></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-pulse" style={{ animationDelay: '4s' }}></div>

        {/* 网格背景 */}
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(59, 130, 246, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(59, 130, 246, 0.1) 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }}></div>

        {/* 扫描线效果 */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-blue-500/5 to-transparent h-20 animate-scan"></div>
      </div>

      {/* 左侧信息区 */}
      <div className="hidden lg:flex lg:w-1/2 items-center justify-center p-12 relative z-10">
        <div className="max-w-xl -mt-10">
          <div className="flex items-center mb-10">
            <img src={publicPath('/logo.png')} alt="Logo" className="w-24 h-24 flex-shrink-0" />
            <div className="ml-5">
              <h1 className="text-3xl font-bold text-white whitespace-nowrap">{siteConfig.company_name || 'AI智能体'}</h1>
              <p className="text-blue-300 text-sm mt-1">Chengdu Vehicle Environmental Protection Technology Co., Ltd.</p>
            </div>
          </div>

          <h2 className="text-4xl font-bold text-white mb-6">
            {siteConfig.system_name || <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">AI智能体</span>}
          </h2>

          <p className="text-blue-200/80 text-lg mb-8 leading-relaxed">
            融合 AI 与大数据技术，集数据分析、业务管理、协同办公于一体，全面驱动企业数字化转型。
          </p>

          <div className="space-y-4">
            <div className="flex items-center text-blue-200/90">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center mr-4">
                <BarChart className="w-5 h-5 text-cyan-400" />
              </div>
              <span>多维数据分析，洞察业务趋势</span>
            </div>
            <div className="flex items-center text-blue-200/90">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center mr-4">
                <Briefcase className="w-5 h-5 text-cyan-400" />
              </div>
              <span>全流程业务管理，提升运营效率</span>
            </div>
            <div className="flex items-center text-blue-200/90">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center mr-4">
                <Cpu className="w-5 h-5 text-cyan-400" />
              </div>
              <span>AI 智能助手，赋能日常办公</span>
            </div>
          </div>
        </div>
      </div>

      {/* 右侧登录区 */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 relative z-10">
        <div className="w-full max-w-md">
          {/* 玻璃态卡片 */}
          <div className="backdrop-blur-xl bg-white/10 rounded-3xl shadow-2xl shadow-black/20 p-8 border border-white/20">
            <div className="text-center mb-8">
              <div className="lg:hidden mb-6">
                <img src={publicPath('/logo.png')} alt="Logo" className="w-16 h-16 mx-auto" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">欢迎回来</h2>
              <p className="text-blue-200/70">登录 {siteConfig.system_name || 'AI智能体'}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-blue-200/90 mb-2">
                  用户名 / 邮箱
                </label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-5 h-5" />
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="请输入用户名或邮箱"
                    className="w-full pl-12 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-blue-300/40 focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 focus:bg-white/10 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-blue-200/90 mb-2">
                  密码
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-5 h-5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="请输入密码"
                    className="w-full pl-12 pr-12 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-blue-300/40 focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 focus:bg-white/10 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 transform -translate-y-1/2 text-blue-300/50 hover:text-blue-200 transition"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-xl font-semibold hover:from-cyan-400 hover:to-blue-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 hover:scale-[1.02] active:scale-[0.98]"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    登录中...
                  </span>
                ) : '登 录'}
              </button>

              <div className="text-sm text-center mt-6 text-blue-200/40">
                支持本地账号或统一认证登录
              </div>
            </form>

            <div className="mt-8 text-center">
              {siteConfig.enable_registration !== false && (
                <p className="text-blue-200/60">
                  还没有账户？
                  <Link to="/register" className="text-cyan-400 hover:text-cyan-300 font-medium ml-1 hover:underline">
                    立即注册
                  </Link>
                </p>
              )}
            </div>
          </div>

          {/* 底部版权 */}
          <p className="text-center text-blue-300/40 text-sm mt-6">
            © {new Date().getFullYear()} {siteConfig.company_name || 'AI智能体'}
          </p>
        </div>
      </div>
    </div>
  );
}
