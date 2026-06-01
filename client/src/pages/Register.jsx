import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Mail, Lock, User, Eye, EyeOff, Phone, Building2, UserCircle, Briefcase } from 'lucide-react';
import toast from 'react-hot-toast';
import { organizationAPI } from '../services/api';
import axios from 'axios';
import { apiPath, publicPath, routePath } from '../config/runtime';

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    real_name: '',
    phone: '',
    department_id: '',
    position: '',
    additional_departments: []
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingConfig, setCheckingConfig] = useState(true); // New state to block render
  const [departments, setDepartments] = useState([]);
  const [siteConfig, setSiteConfig] = useState({
    company_name: '',
    system_name: ''
  });

  // 加载部门列表和系统配置
  useEffect(() => {
    const init = async () => {
      try {
        // Parallel fetch
        const [deptRes, configRes] = await Promise.allSettled([
          organizationAPI.getDepartments(),
          axios.get(apiPath('/settings/public-config') + '?_t=' + Date.now())
        ]);

        // Handle Config
        if (configRes.status === 'fulfilled' && configRes.value.data) {
          const config = configRes.value.data;

          if (config.enable_registration === false) {
            toast.error('当前系统已关闭注册功能');
            navigate('/login');
            return; // Stop here
          }

          setSiteConfig({
            company_name: config.company_name || '',
            system_name: config.system_name || ''
          });
          if (config.company_name) {
            document.title = config.company_name;
          }
        }

        // Handle Departments
        if (deptRes.status === 'fulfilled') {
          setDepartments(deptRes.value.data || []);
        }

      } catch (e) {
        console.error('Init failed', e);
      } finally {
        setCheckingConfig(false); // Allow render
      }
    };

    init();
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.username || !formData.email || !formData.password || !formData.real_name || !formData.phone) {
      toast.error('请填写所有必填字段');
      return;
    }

    if (!formData.department_id) {
      toast.error('请选择所属部门');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('两次输入的密码不一致');
      return;
    }

    if (formData.password.length < 6) {
      toast.error('密码长度至少6位');
      return;
    }

    try {
      setLoading(true);
      await register(formData.username, formData.email, formData.password, formData.real_name, formData.phone, formData.department_id, formData.position, formData.additional_departments);
      toast.success('注册成功');
      navigate(routePath('/obd/dashboard'));
    } catch (error) {
      toast.error(error.response?.data?.error || '注册失败');
    } finally {
      setLoading(false);
    }
  };

  if (checkingConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="text-white flex items-center gap-2">
          <svg className="animate-spin h-5 w-5 text-cyan-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          正在验证系统配置...
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen flex relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* 动态背景装饰 */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-cyan-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse" style={{ animationDelay: '2s' }}></div>
        <div className="absolute top-1/2 left-1/3 w-72 h-72 bg-indigo-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-pulse" style={{ animationDelay: '3s' }}></div>

        {/* 网格背景 */}
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(6, 182, 212, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(6, 182, 212, 0.1) 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }}></div>
      </div>

      {/* 中央注册区 */}
      <div className="w-full flex items-center justify-center py-6 px-4 relative z-10">
        <div className="w-full max-w-2xl">
          {/* 玻璃态卡片 */}
          <div className="backdrop-blur-xl bg-white/10 rounded-2xl shadow-2xl shadow-black/20 p-6 border border-white/20">
            <div className="text-center mb-4">
              <img src={publicPath('/logo.png')} alt="Logo" className="w-20 h-20 mx-auto mb-3" />
              <h2 className="text-xl font-bold text-white mb-1">创建账户</h2>
              <p className="text-blue-200/70 text-sm">欢迎加入 {siteConfig.system_name || '智能办公系统'}</p>
            </div>

            <form onSubmit={handleSubmit}>
              {/* 两列布局 */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                {/* 用户名 */}
                <div>
                  <label className="block text-sm font-medium text-blue-200/90 mb-1">用户名 <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-4 h-4" />
                    <input
                      type="text"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="请输入用户名"
                      className="w-full pl-10 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-blue-300/40 focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 transition-all"
                    />
                  </div>
                </div>

                {/* 邮箱 */}
                <div>
                  <label className="block text-sm font-medium text-blue-200/90 mb-1">邮箱 <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-4 h-4" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="name@example.com"
                      className="w-full pl-10 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-blue-300/40 focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 transition-all"
                    />
                  </div>
                </div>

                {/* 密码 */}
                <div>
                  <label className="block text-sm font-medium text-blue-200/90 mb-1">密码 <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-4 h-4" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="至少6位"
                      className="w-full pl-10 pr-10 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-blue-300/40 focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 hover:text-blue-200 transition"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* 确认密码 */}
                <div>
                  <label className="block text-sm font-medium text-blue-200/90 mb-1">确认密码 <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-4 h-4" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder="再次输入密码"
                      className="w-full pl-10 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-blue-300/40 focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 transition-all"
                    />
                  </div>
                </div>

                {/* 真实姓名 */}
                <div>
                  <label className="block text-sm font-medium text-blue-200/90 mb-1">真实姓名 <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <UserCircle className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-4 h-4" />
                    <input
                      type="text"
                      value={formData.real_name}
                      onChange={(e) => setFormData({ ...formData, real_name: e.target.value })}
                      placeholder="请输入真实姓名"
                      className="w-full pl-10 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-blue-300/40 focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 transition-all"
                    />
                  </div>
                </div>

                {/* 手机号码 */}
                <div>
                  <label className="block text-sm font-medium text-blue-200/90 mb-1">手机号码 <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-4 h-4" />
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="请输入手机号码"
                      className="w-full pl-10 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-blue-300/40 focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 transition-all"
                    />
                  </div>
                </div>

                {/* 部门选择 - 跨两列 */}
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-blue-200/90 mb-1">所属部门 <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-4 h-4" />
                    <select
                      value={formData.department_id}
                      onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                      className="w-full pl-10 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 transition-all appearance-none cursor-pointer"
                    >
                      <option value="" className="bg-slate-800">请选择部门</option>
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.id} className="bg-slate-800">
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 职位选择 */}
                <div>
                  <label className="block text-sm font-medium text-blue-200/90 mb-1">职位</label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-300/50 w-4 h-4" />
                    <select
                      value={formData.position}
                      onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                      className="w-full pl-10 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:ring-2 focus:ring-cyan-400/50 focus:border-cyan-400/50 transition-all appearance-none cursor-pointer"
                    >
                      <option value="" className="bg-slate-800">请选择职位</option>
                      <option value="董事长" className="bg-slate-800">董事长</option>
                      <option value="总经理" className="bg-slate-800">总经理</option>
                      <option value="副总经理" className="bg-slate-800">副总经理</option>
                      <option value="部长" className="bg-slate-800">部长</option>
                      <option value="副部长" className="bg-slate-800">副部长</option>
                      <option value="代理部长" className="bg-slate-800">代理部长</option>
                      <option value="工作人员" className="bg-slate-800">工作人员</option>
                    </select>
                  </div>
                </div>

                {/* 兼任部门（复选）- 党支部/工会/纪检 */}
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-blue-200/90 mb-2">兼任部门（可多选）</label>
                  <div className="flex flex-wrap gap-4">
                    {departments.filter(d => ['党支部', '工会', '纪检'].includes(d.name) ||
                      d.id === 'dept-party' || d.id === 'dept-union' || d.id === 'dept-discipline').map(dept => (
                        <label key={dept.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.additional_departments.includes(dept.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setFormData({ ...formData, additional_departments: [...formData.additional_departments, dept.id] });
                              } else {
                                setFormData({ ...formData, additional_departments: formData.additional_departments.filter(id => id !== dept.id) });
                              }
                            }}
                            className="w-4 h-4 rounded border-white/30 bg-white/10 text-cyan-500 focus:ring-cyan-500/50"
                          />
                          <span className="text-sm text-blue-200/90">{dept.name}</span>
                        </label>
                      ))}
                  </div>
                  <p className="text-xs text-blue-300/50 mt-1">党支部、工会、纪检可兼任</p>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-lg font-semibold hover:from-cyan-400 hover:to-blue-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 hover:scale-[1.02] active:scale-[0.98] mt-4"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    注册中...
                  </span>
                ) : '注 册'}
              </button>
            </form>

            <div className="mt-4 text-center">
              <p className="text-blue-200/60 text-sm">
                已有账户？
                <Link to="/login" className="text-cyan-400 hover:text-cyan-300 font-medium ml-1 hover:underline">
                  立即登录
                </Link>
              </p>
            </div>
          </div>

          {/* 底部版权 */}
          <p className="text-center text-blue-300/40 text-xs mt-4">
            © {new Date().getFullYear()} {siteConfig.company_name || '智能办公系统'}
          </p>
        </div>
      </div>
    </div>
  );
}
