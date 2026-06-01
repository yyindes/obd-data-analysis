import { useLocation } from 'react-router-dom';
import { 
  Construction, 
  Sparkles, 
  Bot,
  ArrowLeft,
  UserCircle,
  ClipboardCheck,
  Award,
  GraduationCap,
  UserPlus,
  PiggyBank,
  Receipt,
  Package,
  ScrollText,
  BarChart3,
  Video,
  Car,
  Stamp,
  UserCheck,
  Zap,
  Flag,
  Heart,
  BookOpen,
  Newspaper,
  PieChart,
  TrendingUp,
  FileSearch,
  Shield,
  FileText,
  Settings
} from 'lucide-react';
import { Link } from 'react-router-dom';

// 模块信息配置
const moduleInfo = {
  // 人事管理
  '/hr/employees': { name: '员工档案', icon: UserCircle, color: 'from-blue-500 to-indigo-600', desc: '员工信息管理、入职离职、档案维护' },
  '/hr/attendance': { name: '考勤管理', icon: ClipboardCheck, color: 'from-green-500 to-emerald-600', desc: '打卡记录、加班统计、假期余额' },
  '/hr/performance': { name: '绩效考核', icon: Award, color: 'from-yellow-500 to-orange-600', desc: 'KPI设定、考核评分、绩效分析' },
  '/hr/training': { name: '培训管理', icon: GraduationCap, color: 'from-purple-500 to-violet-600', desc: '培训计划、在线学习、证书管理' },
  '/hr/recruitment': { name: '招聘管理', icon: UserPlus, color: 'from-pink-500 to-rose-600', desc: '职位发布、简历筛选、面试安排' },
  
  // 财务管理
  '/finance/budget': { name: '预算管理', icon: PiggyBank, color: 'from-emerald-500 to-teal-600', desc: '预算编制、执行监控、调整审批' },
  '/finance/expense': { name: '费用报销', icon: Receipt, color: 'from-orange-500 to-amber-600', desc: '差旅报销、办公报销、发票管理' },
  '/finance/assets': { name: '资产核算', icon: Package, color: 'from-cyan-500 to-sky-600', desc: '固定资产、折旧计算、资产盘点' },
  '/finance/contracts': { name: '合同财务', icon: ScrollText, color: 'from-violet-500 to-purple-600', desc: '收付款管理、发票开具、账期跟踪' },
  '/finance/reports': { name: '财务报表', icon: BarChart3, color: 'from-indigo-500 to-blue-600', desc: '收支明细、月度报表、年度分析' },
  
  // 行政管理
  '/admin/meetings': { name: '会议管理', icon: Video, color: 'from-blue-500 to-cyan-600', desc: '会议室预约、会议日程、会议纪要' },
  '/admin/vehicles': { name: '车辆管理', icon: Car, color: 'from-slate-500 to-gray-600', desc: '车辆信息、用车申请、维保管理' },
  '/admin/supplies': { name: '办公用品', icon: Package, color: 'from-amber-500 to-yellow-600', desc: '用品目录、采购申请、库存管理' },
  '/admin/seals': { name: '印章管理', icon: Stamp, color: 'from-red-500 to-rose-600', desc: '印章登记、用印申请、用印记录' },
  '/admin/visitors': { name: '访客管理', icon: UserCheck, color: 'from-teal-500 to-cyan-600', desc: '来访预约、访客登记、接待安排' },
  '/admin/energy': { name: '能耗管理', icon: Zap, color: 'from-green-500 to-lime-600', desc: '用电统计、用水统计、能耗分析' },
  
  // 党群建设
  '/party/members': { name: '党员管理', icon: Flag, color: 'from-red-600 to-red-700', desc: '党员档案、组织关系、党费缴纳' },
  '/party/activities': { name: '组织生活', icon: Heart, color: 'from-red-500 to-pink-600', desc: '三会一课、主题党日、民主评议' },
  '/party/learning': { name: '党建学习', icon: BookOpen, color: 'from-red-600 to-orange-600', desc: '理论学习、学习计划、在线考试' },
  '/party/development': { name: '发展党员', icon: UserPlus, color: 'from-red-500 to-rose-600', desc: '积极分子、发展对象、转正管理' },
  '/party/news': { name: '党建动态', icon: Newspaper, color: 'from-red-600 to-red-800', desc: '党建新闻、支部风采、廉政建设' },
  
  // 数据智能
  '/data/dashboard': { name: '经营驾驶舱', icon: PieChart, color: 'from-indigo-600 to-purple-700', desc: '核心KPI监控、多维分析看板' },
  '/data/reports': { name: '智能报表', icon: BarChart3, color: 'from-blue-600 to-indigo-700', desc: '周报/月报/年报自动生成' },
  '/data/trends': { name: '趋势分析', icon: TrendingUp, color: 'from-emerald-600 to-teal-700', desc: '趋势预测、异常检测、智能洞察' },
  
  // 业务管理
  '/contracts': { name: '合同管理', icon: FileSearch, color: 'from-slate-600 to-gray-700', desc: '合同起草、审批、履行、归档' },
  
  // 系统管理
  '/settings/roles': { name: '角色权限', icon: Shield, color: 'from-gray-600 to-slate-700', desc: '角色管理、权限分配、访问控制' },
  '/settings/logs': { name: '系统日志', icon: FileText, color: 'from-gray-500 to-gray-600', desc: '操作日志、登录日志、审计追踪' },
  '/settings/config': { name: '系统配置', icon: Settings, color: 'from-gray-600 to-gray-700', desc: '参数设置、邮件配置、系统维护' },
};

export default function ComingSoon() {
  const location = useLocation();
  const path = location.pathname;
  const module = moduleInfo[path] || { 
    name: '功能开发中', 
    icon: Construction, 
    color: 'from-gray-500 to-gray-600',
    desc: '该功能正在开发中，敬请期待'
  };
  
  const Icon = module.icon;
  
  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="text-center max-w-lg mx-auto px-4">
        {/* 图标 */}
        <div className={`inline-flex items-center justify-center w-24 h-24 rounded-3xl bg-gradient-to-br ${module.color} shadow-2xl mb-8`}>
          <Icon size={48} className="text-white" />
        </div>
        
        {/* 标题 */}
        <h1 className="text-3xl font-bold text-gray-800 mb-4">
          {module.name}
        </h1>
        
        {/* 描述 */}
        <p className="text-gray-500 mb-8 text-lg">
          {module.desc}
        </p>
        
        {/* 状态标签 */}
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl mb-8">
          <Construction size={20} className="text-amber-500" />
          <span className="text-amber-700 font-medium">功能开发中，即将上线</span>
        </div>
        
        {/* AI融合预告 */}
        <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 rounded-2xl p-6 mb-8 border border-indigo-100">
          <div className="flex items-center justify-center gap-2 mb-3">
            <Bot size={24} className="text-indigo-600" />
            <Sparkles size={20} className="text-purple-500" />
          </div>
          <h3 className="text-lg font-semibold text-indigo-800 mb-2">AI智能融合</h3>
          <p className="text-indigo-600 text-sm">
            该模块将深度集成AI能力，提供智能分析、预测预警、自动化处理等功能
          </p>
        </div>
        
        {/* 返回按钮 */}
        <Link 
          to="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-xl hover:shadow-lg transition-all font-medium"
        >
          <ArrowLeft size={18} />
          返回工作台
        </Link>
      </div>
    </div>
  );
}
