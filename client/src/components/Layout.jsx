import { useState, useEffect, useRef, useMemo, useCallback } from 'react'; // HMR trigger
import axios from 'axios';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authAPI, notificationsAPI, announcementsAPI } from '../services/api';
import toast from 'react-hot-toast';
import useActivityMonitor from '../hooks/useActivityMonitor';
import IdleTimeoutWarning from './IdleTimeoutWarning';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Home,
  FileText,
  Users,
  CheckSquare,
  Calendar,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Building2,
  GitBranch,
  MessageSquare,
  User,
  Bot,
  Sparkles,
  Microscope,
  ChevronRight,
  Sun,
  Moon,
  Cloud,
  CloudMoon,
  CloudRain,
  CloudMoonRain,
  CalendarDays,
  GripVertical,
  RotateCcw,
  Mail,
  FolderKanban,
  Megaphone,
  Clock,
  AlertCircle,
  ArrowRight,
  Send,
  // 新增模块图标
  UserCircle,
  ClipboardCheck,
  Award,
  GraduationCap,
  UserPlus,
  Wallet,
  Receipt,
  PiggyBank,
  ScrollText,
  BarChart3,
  Video,
  Car,
  Package,
  Stamp,
  UserCheck,
  Zap,
  Flag,
  BookOpen,
  Heart,
  Newspaper,
  TrendingUp,
  PieChart,
  LayoutDashboard,
  Shield,
  FileSearch,
  FlaskConical,
  ExternalLink,
  Database,
  Globe,
  Image as ImageIcon,
  Search,
  Terminal,
  Star,
} from 'lucide-react';

// 分组主题配色
const groupThemes = {
  // 工作台 - 独特的青绿渐变（与Dashboard页面一致）
  dashboard: {
    gradient: 'from-blue-600 via-cyan-500 to-teal-500',
    cardBgColor: 'rgba(207, 250, 254, 0.95)', // cyan-100
    iconColor: '#14b8a6', // teal-500
    bg: 'bg-cyan-50',
    bgHover: 'hover:bg-cyan-50/80',
    iconBg: 'bg-gradient-to-br from-blue-600 to-teal-500',
    iconBgInactive: 'bg-cyan-100',
    text: 'text-teal-700',
    textInactive: 'text-teal-600',
    border: 'border-cyan-200',
    activeBg: 'from-blue-600 to-teal-500',
  },
  // 综合管理 - 蓝色系
  general: {
    gradient: 'from-blue-500 to-indigo-500',
    cardBgColor: 'rgba(191, 219, 254, 0.95)', // blue-200
    iconColor: '#3b82f6', // blue-500
    bg: 'bg-blue-50',
    bgHover: 'hover:bg-blue-50/80',
    iconBg: 'bg-gradient-to-br from-blue-500 to-indigo-500',
    iconBgInactive: 'bg-blue-100',
    text: 'text-blue-700',
    textInactive: 'text-blue-600',
    border: 'border-blue-200',
    activeBg: 'from-blue-500 to-indigo-500',
  },
  // 任务协作 - 紫粉色系（与任务管理页面一致）
  collaboration: {
    gradient: 'from-purple-600 via-pink-500 to-rose-500',
    cardBgColor: 'rgba(243, 232, 255, 0.95)', // purple-100
    iconColor: '#a855f7', // purple-500
    bg: 'bg-purple-50',
    bgHover: 'hover:bg-purple-50/80',
    iconBg: 'bg-gradient-to-br from-purple-600 to-pink-500',
    iconBgInactive: 'bg-purple-100',
    text: 'text-purple-700',
    textInactive: 'text-purple-600',
    border: 'border-purple-200',
    activeBg: 'from-purple-600 to-pink-500',
  },
  // 信息发布 - 橙色系（与工作流审批页面一致）
  information: {
    gradient: 'from-orange-500 via-amber-500 to-yellow-500',
    cardBgColor: 'rgba(254, 215, 170, 0.95)', // orange-200
    iconColor: '#f97316', // orange-500
    bg: 'bg-orange-50',
    bgHover: 'hover:bg-orange-50/80',
    iconBg: 'bg-gradient-to-br from-orange-500 to-amber-500',
    iconBgInactive: 'bg-orange-100',
    text: 'text-orange-700',
    textInactive: 'text-orange-600',
    border: 'border-orange-200',
    activeBg: 'from-orange-500 to-amber-500',
  },
  hr: {
    gradient: 'from-violet-500 to-purple-500',
    cardBgColor: 'rgba(221, 214, 254, 0.95)', // violet-200
    iconColor: '#8b5cf6', // violet-500
    bg: 'bg-violet-50',
    bgHover: 'hover:bg-violet-50/80',
    iconBg: 'bg-gradient-to-br from-violet-500 to-purple-500',
    iconBgInactive: 'bg-violet-100',
    text: 'text-violet-700',
    textInactive: 'text-violet-600',
    border: 'border-violet-200',
    activeBg: 'from-violet-500 to-purple-500',
  },
  finance: {
    gradient: 'from-green-500 to-emerald-500',
    cardBgColor: 'rgba(187, 247, 208, 0.95)', // green-200
    iconColor: '#22c55e', // green-500
    bg: 'bg-green-50',
    bgHover: 'hover:bg-green-50/80',
    iconBg: 'bg-gradient-to-br from-green-500 to-emerald-500',
    iconBgInactive: 'bg-green-100',
    text: 'text-green-700',
    textInactive: 'text-green-600',
    border: 'border-green-200',
    activeBg: 'from-green-500 to-emerald-500',
  },
  admin: {
    gradient: 'from-sky-500 to-blue-500',
    cardBgColor: 'rgba(186, 230, 253, 0.95)', // sky-200
    iconColor: '#0ea5e9', // sky-500
    bg: 'bg-sky-50',
    bgHover: 'hover:bg-sky-50/80',
    iconBg: 'bg-gradient-to-br from-sky-500 to-blue-500',
    iconBgInactive: 'bg-sky-100',
    text: 'text-sky-700',
    textInactive: 'text-sky-600',
    border: 'border-sky-200',
    activeBg: 'from-sky-500 to-blue-500',
  },
  business: {
    gradient: 'from-indigo-500 to-violet-500',
    cardBgColor: 'rgba(199, 210, 254, 0.95)', // indigo-200
    iconColor: '#6366f1', // indigo-500
    bg: 'bg-indigo-50',
    bgHover: 'hover:bg-indigo-50/80',
    iconBg: 'bg-gradient-to-br from-indigo-500 to-violet-500',
    iconBgInactive: 'bg-indigo-100',
    text: 'text-indigo-700',
    textInactive: 'text-indigo-600',
    border: 'border-indigo-200',
    activeBg: 'from-indigo-500 to-violet-500',
  },
  party: {
    gradient: 'from-red-500 to-rose-500',
    cardBgColor: 'rgba(254, 202, 202, 0.95)', // red-200
    iconColor: '#ef4444', // red-500
    bg: 'bg-red-50',
    bgHover: 'hover:bg-red-50/80',
    iconBg: 'bg-gradient-to-br from-red-500 to-rose-500',
    iconBgInactive: 'bg-red-100',
    text: 'text-red-700',
    textInactive: 'text-red-600',
    border: 'border-red-200',
    activeBg: 'from-red-500 to-rose-500',
  },
  data: {
    gradient: 'from-purple-500 to-pink-500',
    cardBgColor: 'rgba(233, 213, 255, 0.95)', // purple-200
    iconColor: '#a855f7', // purple-500
    bg: 'bg-purple-50',
    bgHover: 'hover:bg-purple-50/80',
    iconBg: 'bg-gradient-to-br from-purple-500 to-pink-500',
    iconBgInactive: 'bg-purple-100',
    text: 'text-purple-700',
    textInactive: 'text-purple-600',
    border: 'border-purple-200',
    activeBg: 'from-purple-500 to-pink-500',
  },
  system: {
    gradient: 'from-slate-500 to-gray-600',
    cardBgColor: 'rgba(226, 232, 240, 0.95)', // slate-200
    iconColor: '#64748b', // slate-500
    bg: 'bg-slate-50',
    bgHover: 'hover:bg-slate-50/80',
    iconBg: 'bg-gradient-to-br from-slate-500 to-gray-600',
    iconBgInactive: 'bg-slate-100',
    text: 'text-slate-700',
    textInactive: 'text-slate-600',
    border: 'border-slate-200',
    activeBg: 'from-slate-500 to-gray-600',
  },
  'ai-center': {
    gradient: 'from-violet-500 to-fuchsia-500',
    cardBgColor: 'rgba(232, 214, 255, 0.95)', // purple-200
    iconColor: '#a855f7', // purple-500
    bg: 'bg-purple-50',
    bgHover: 'hover:bg-purple-50/80',
    iconBg: 'bg-gradient-to-br from-violet-500 to-fuchsia-500',
    iconBgInactive: 'bg-purple-100',
    text: 'text-purple-700',
    textInactive: 'text-purple-600',
    border: 'border-purple-200',
    activeBg: 'from-violet-500 to-fuchsia-500',
  },
  common: {
    gradient: 'from-amber-400 to-orange-500',
    cardBgColor: 'rgba(254, 243, 199, 0.95)', // amber-100
    iconColor: '#d97706', // amber-600
    bg: 'bg-amber-50',
    bgHover: 'hover:bg-amber-50/80',
    iconBg: 'bg-gradient-to-br from-amber-400 to-orange-500',
    iconBgInactive: 'bg-amber-100',
    text: 'text-amber-800',
    textInactive: 'text-amber-700',
    border: 'border-amber-200',
    activeBg: 'from-amber-400 to-orange-500',
  },
  'agent-dev': {
    gradient: 'from-indigo-600 via-purple-600 to-fuchsia-600',
    cardBgColor: 'rgba(238, 242, 255, 0.95)', // indigo-50
    iconColor: '#4f46e5', // indigo-600
    bg: 'bg-indigo-50',
    bgHover: 'hover:bg-indigo-50/80',
    iconBg: 'bg-gradient-to-br from-indigo-600 to-purple-600',
    iconBgInactive: 'bg-indigo-100',
    text: 'text-indigo-700',
    textInactive: 'text-indigo-600',
    border: 'border-indigo-200',
    activeBg: 'from-indigo-600 to-purple-600',
  },
};

// 两级菜单配置（第一级为管理大类，第二级为具体功能）
const menuGroups = [
  // 工作台 - 顶级单独项
  {
    id: 'dashboard',
    label: '工作台',
    icon: Home,
    path: '/',
    category: 'public',
    isTopLevel: true,
    children: []
  },
  // 知识库 - 顶级单独项
  {
    id: 'documents',
    label: '知识库',
    icon: FileText,
    path: '/documents',
    category: 'public',
    isTopLevel: true,
    children: []
  },
  // 任务协作：按使用频率排序
  {
    id: 'collaboration',
    label: '任务协作',
    icon: CheckSquare,
    category: 'public',
    children: [
      { id: 'tasks', icon: CheckSquare, label: '任务管理', path: '/tasks' },           // 高频
      { id: 'schedules', icon: Calendar, label: '日程安排', path: '/schedules' },      // 高频
      { id: 'projects', icon: FolderKanban, label: '项目管理', path: '/projects' },    // 中频
      { id: 'workflow', icon: GitBranch, label: '工作流审批', path: '/workflow' },     // 中频
      { id: 'announcements', icon: Bell, label: '公告通知', path: '/announcements' }, // 查看为主
      { id: 'email', icon: Mail, label: '企业邮箱', path: '/email' },                  // 辅助
    ]
  },

  // 人事管理：按业务流程排序（入职→日常→发展）
  {
    id: 'hr',
    label: '人事管理',
    icon: UserCircle,
    category: 'public',
    children: [
      { id: 'hr-employees', icon: UserCircle, label: '员工档案', path: '/hr/employees' },    // 核心
      { id: 'hr-recruitment', icon: UserPlus, label: '招聘管理', path: '/hr/recruitment' },  // 入职前
      { id: 'hr-attendance', icon: ClipboardCheck, label: '考勤管理', path: '/hr/attendance' }, // 日常
      { id: 'hr-performance', icon: Award, label: '绩效考核', path: '/hr/performance' },     // 定期
      { id: 'hr-training', icon: GraduationCap, label: '培训管理', path: '/hr/training' },   // 发展
    ]
  },
  // 财务管理：按业务流程排序（预算→支出→合同→资产→报表）
  {
    id: 'finance',
    label: '财务管理',
    icon: Wallet,
    category: 'public',
    children: [
      { id: 'finance-expense', icon: Receipt, label: '费用报销', path: '/finance/expense' },   // 高频
      { id: 'finance-budget', icon: PiggyBank, label: '预算管理', path: '/finance/budget' },   // 规划
      { id: 'contracts', icon: ScrollText, label: '合同管理', path: '/contracts' },            // 业务
      { id: 'finance-assets', icon: Package, label: '资产核算', path: '/finance/assets' },     // 管理
      { id: 'finance-reports', icon: BarChart3, label: '财务报表', path: '/finance/reports' }, // 分析
    ]
  },
  // 行政管理：按使用频率排序
  {
    id: 'admin',
    label: '行政管理',
    icon: Building2,
    category: 'public',
    children: [
      { id: 'admin-meetings', icon: Video, label: '会议管理', path: '/admin/meetings' },     // 高频
      { id: 'admin-supplies', icon: Package, label: '办公用品', path: '/admin/supplies' },   // 高频
      { id: 'admin-vehicles', icon: Car, label: '车辆管理', path: '/admin/vehicles' },       // 中频
      { id: 'admin-seals', icon: Stamp, label: '印章管理', path: '/admin/seals' },           // 中频
      { id: 'admin-visitors', icon: UserCheck, label: '访客管理', path: '/admin/visitors' }, // 低频
      { id: 'admin-energy', icon: Zap, label: '能耗管理', path: '/admin/energy' },           // 低频
    ]
  },
  // 官网管理
  {
    id: 'website',
    label: '官网管理',
    icon: Globe,
    category: 'admin',
    requiredRole: 'admin',
    children: [
      { id: 'web-banners', icon: ImageIcon, label: '轮播图管理', path: '/admin/website/banners' },
      { id: 'web-home', icon: Globe, label: '首页配置', path: '/admin/website/home-config' },
      { id: 'web-about', icon: FileText, label: '关于我们', path: '/admin/website/about' },
      { id: 'web-party', icon: Flag, label: '党建引领', path: '/admin/website/party' },
      { id: 'web-news', icon: Newspaper, label: '新闻中心', path: '/admin/website/news' },
      { id: 'web-testing', icon: Microscope, label: '检验检测', path: '/admin/website/testing' },
      { id: 'web-innovation', icon: Sparkles, label: '科技创新', path: '/admin/website/innovation' },
      { id: 'web-disclosures', icon: ClipboardCheck, label: '信息公示', path: '/admin/website/disclosures' },
      { id: 'web-cooperation', icon: Users, label: '招商合作', path: '/admin/website/cooperation' },
      { id: 'web-messages', icon: MessageSquare, label: '留言管理', path: '/admin/website/messages' },
      { id: 'web-seo', icon: Search, label: 'SEO设置', path: '/admin/website/seo' },
      { id: 'web-logs', icon: FileText, label: '操作日志', path: '/admin/website/logs' },
    ]
  },
  // 业务专项
  {
    id: 'business',
    label: '业务专项',
    icon: Microscope,
    category: 'private',
    children: [
      { id: 'equipment', icon: Microscope, label: '设备管理', path: '/equipment', requiredPermission: 'equipment:access' },
      { id: 'tco-model', icon: TrendingUp, label: 'TCO模型', path: '/business/tco', placeholder: true, requiredPermission: 'tco:access' },
      { id: 'survey', icon: ClipboardCheck, label: '问卷调查', path: '/business/survey', placeholder: true, requiredPermission: 'survey:access' },
    ]
  },
  // 党群建设：按组织逻辑排序
  {
    id: 'party',
    label: '党群建设',
    icon: Flag,
    category: 'public',
    children: [
      { id: 'party-news', icon: Newspaper, label: '党建动态', path: '/party/news' },           // 入口
      { id: 'party-members', icon: Flag, label: '党员管理', path: '/party/members' },           // 核心
      { id: 'party-activities', icon: Heart, label: '组织生活', path: '/party/activities' },   // 活动
      { id: 'party-learning', icon: BookOpen, label: '党建学习', path: '/party/learning' },     // 学习
      { id: 'party-development', icon: UserPlus, label: '发展党员', path: '/party/development' }, // 发展
    ]
  },
  // 数据智能：按使用场景排序
  {
    id: 'data',
    label: '数据智能',
    icon: TrendingUp,
    category: 'public',
    children: [

      { id: 'data-reports', icon: BarChart3, label: '智能报表', path: '/data/reports' },       // 分析
      { id: 'data-trends', icon: TrendingUp, label: '趋势分析', path: '/data/trends' },        // 深度
    ]
  },
  // 常用功能：高频使用的工具
  {
    id: 'common',
    label: '常用功能',
    icon: Star,
    category: 'public',
    children: [
      { id: 'contacts', icon: Users, label: '通讯录', path: '/contacts' },
    ]
  },
  // 智能体开发
  {
    id: 'agent-dev',
    label: '智能体开发',
    icon: Bot,
    category: 'private',
    children: [
      { id: 'obd_dashboard', icon: LayoutDashboard, label: 'OBD数据', path: '/obd/dashboard', requiredPermission: 'obd:access' },
    ]
  },
  // AI智能中心：集中管理所有AI相关功能
  {
    id: 'ai-center',
    label: 'AI智能中心',
    icon: Bot,
    category: 'admin',
    children: [
      { id: 'ai-assistant', icon: MessageSquare, label: 'AI助手', path: '/ai-assistant' },      // 功能入口
      { id: 'settings-ai-stats', icon: BarChart3, label: 'AI使用统计', path: '/settings/ai-stats' }, // 数据分析
      { id: 'settings-ai-security', icon: Shield, label: 'AI安全中心', path: '/settings/ai-security' }, // 安全监控
      { id: 'settings-ai', icon: Settings, label: 'AI参数配置', path: '/settings/ai' },          // 基础配置
    ]
  },
  // 系统管理：按管理逻辑排序（组织→用户→权限→配置→日志）
  {
    id: 'system',
    label: '系统管理',
    icon: Settings,
    category: 'admin',
    requiredRole: 'admin',
    children: [
      { id: 'settings-org-users', icon: Users, label: '组织人员', path: '/settings/org-users' }, // Merged Organization & Users
      { id: 'settings-roles', icon: Shield, label: '角色权限', path: '/settings/roles' },      // 3. 基础：权限

      { id: 'settings-menus', icon: LayoutDashboard, label: '菜单配置', path: '/settings/menus' }, // 4. 界面配置
      { id: 'settings-notifications', icon: Bell, label: '通知设置', path: '/settings/notifications' }, // 5. 通用配置
      { id: 'settings-config', icon: Settings, label: '系统配置', path: '/settings/config' },  // 6. 核心配置
      { id: 'settings-dozzle', icon: Terminal, label: '容器日志', path: '/settings/dozzle' },  // 7. 实时监控

      { id: 'settings-data', icon: Database, label: '数据管理', path: '/settings/data' },      // 10. 运维：数据
      { id: 'settings-logs', icon: FileText, label: '系统日志', path: '/settings/logs' },      // 11. 运维：日志
    ]
  },

];

// 兼容旧的扁平化菜单配置（用于拖拽排序等）
const defaultMenuItems = menuGroups.flatMap(group =>
  group.children.map(item => ({
    ...item,
    category: group.category,
    groupId: group.id,
    requiredPermission: group.requiredPermission,
    requiredRole: group.requiredRole
  }))
);

// 从 localStorage 获取排序（作为本地缓存）
const getLocalMenuOrder = () => {
  try {
    const stored = localStorage.getItem('menuOrder');
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
};

// 保存排序到 localStorage
const saveLocalMenuOrder = (order) => {
  if (order) {
    localStorage.setItem('menuOrder', JSON.stringify(order));
  } else {
    localStorage.removeItem('menuOrder');
  }
};

// 根据存储的顺序重新排列菜单
const reorderMenuItems = (items, storedOrder) => {
  if (!storedOrder) return items;

  const itemMap = new Map(items.map(item => [item.id, item]));
  const ordered = [];

  // 按存储顺序添加
  storedOrder.forEach(id => {
    const item = itemMap.get(id);
    if (item) {
      ordered.push(item);
      itemMap.delete(id);
    }
  });

  // 添加新增的菜单项（不在存储中的）
  itemMap.forEach(item => ordered.push(item));

  return ordered;
};

// 可拖拽菜单分组组件（用于编辑模态框 - 顶级栏目排序）
function SortableMenuGroup({ group }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: group.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  // 顶级栏目的渐变色
  const topLevelGradients = {
    'dashboard': 'from-blue-500 to-cyan-500',
    'ai-assistant': 'from-violet-500 to-fuchsia-500',
    'documents': 'from-emerald-500 to-teal-500',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all
        ${isDragging ? 'bg-blue-50 border-blue-300 shadow-lg' : 'bg-white border-gray-200 hover:border-gray-300'}`}
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 touch-none"
      >
        <GripVertical size={18} />
      </button>
      <div className={`p-2 rounded-lg ${group.isTopLevel ? `bg-gradient-to-r ${topLevelGradients[group.id] || 'from-blue-500 to-cyan-500'}` : 'bg-gray-100'}`}>
        <group.icon size={18} className={group.isTopLevel ? 'text-white' : 'text-gray-500'} />
      </div>
      <div className="flex-1">
        <span className="font-medium text-gray-700">{group.label}</span>
        {!group.isTopLevel && group.children?.length > 0 && (
          <span className="ml-2 text-xs text-gray-400">{group.children.length} 项功能</span>
        )}
      </div>
      {group.category === 'admin' && (
        <span className="text-xs px-2 py-0.5 bg-orange-100 text-orange-600 rounded">管理</span>
      )}
      {group.category === 'private' && (
        <span className="text-xs px-2 py-0.5 bg-purple-100 text-purple-600 rounded">专有</span>
      )}
      {group.isTopLevel && (
        <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-600 rounded">主栏目</span>
      )}
    </div>
  );
}

export default function Layout({ children }) {
  const { user, logout, refreshUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState({});
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [weather] = useState({ temp: 15, condition: 'sunny', desc: '晴', city: '成都' });

  // 菜单排序状态
  const [menuOrder, setMenuOrder] = useState(() => {
    if (user?.menu_order) {
      try {
        const order = typeof user.menu_order === 'string' ? JSON.parse(user.menu_order) : user.menu_order;
        saveLocalMenuOrder(order);
        return order;
      } catch {
        return getLocalMenuOrder();
      }
    }
    return getLocalMenuOrder();
  });
  const [showMenuEditor, setShowMenuEditor] = useState(false);
  const [showUpdateLog, setShowUpdateLog] = useState(false);

  // 通知中心状态
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState(null);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [activeTab, setActiveTab] = useState('todo'); // 'todo' | 'notice'
  const notificationRef = useRef(null);

  // 系统配置（动态获取公司名称和系统名称）
  const [siteConfig, setSiteConfig] = useState({
    company_name: 'AI智能体',
    system_name: 'AI智能体'
  });

  // 空闲超时监控 (开发阶段已禁用)
  const { showWarning: showIdleWarning, remainingTime: idleRemainingTime, resetTimer: resetIdleTimer } = useActivityMonitor({
    timeout: 30 * 60 * 1000, // 30分钟
    warningBefore: 60 * 1000, // 提前1分钟警告
    enabled: false // DEV: 开发阶段禁用空闲超时
  });

  // 加载系统配置
  useEffect(() => {
    axios.get('/api/settings/public-config?_t=' + Date.now())
      .then(res => {
        if (res.data) {
          setSiteConfig(prev => ({
            ...prev,
            company_name: res.data.company_name || prev.company_name,
            system_name: res.data.system_name || prev.system_name,
            logo: res.data.system_logo || prev.logo,
            hidden_menus: res.data.hidden_menus || []
          }));
        }
      })
      .catch(err => console.log('Load site config failed'));

    // 每次加载布局时刷新用户信息，确保权限是最新的
    if (user) {
      refreshUser().catch(err => {
        if (err?.response?.status === 401) {
          console.warn('[Layout] User session invalid, redirecting via API interceptor...');
        } else {
          console.error('[Layout] Init refresh failed:', err);
        }
      });
    }
  }, []);

  // 动态更新页面标题
  useEffect(() => {
    if (siteConfig.company_name && siteConfig.system_name) {
      document.title = `${siteConfig.system_name}--${siteConfig.company_name}`;
    }
  }, [siteConfig]);

  // 拖拽传感器
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // 更新时间
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // 加载通知数据
  const loadNotifications = async () => {
    if (loadingNotifications) return;
    setLoadingNotifications(true);
    try {
      const res = await notificationsAPI.getAll();
      setNotifications(res.data);
    } catch (error) {
      console.error('Load notifications error:', error);
    } finally {
      setLoadingNotifications(false);
    }
  };

  // 定时刷新通知数据
  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 60000); // 每分钟刷新
    return () => clearInterval(timer);
  }, []);

  // 点击通知按钮
  const handleNotificationClick = () => {
    setNotificationOpen(!notificationOpen);
    if (!notificationOpen) {
      loadNotifications();
    }
  };

  // 标记所有公告为已读
  const handleMarkAllRead = async () => {
    try {
      await announcementsAPI.markAllRead();
      toast.success('已全部标记为已读');
      loadNotifications();
    } catch (error) {
      console.error('Mark all read failed:', error);
      toast.error('操作失败');
    }
  };

  // 标记单个公告为已读
  const handleMarkAsRead = async (id, isRead) => {
    // 只有未读的才需要调用接口
    // 这里前端无法直接判断单条是否已读（因为API返回的是unread list，或者mixed），
    // 假设点击即已读，如果是 announcements 链接，通常会跳转详情，详情页加载也会触发已读。
    // 但为了立即反馈，我们可以调用 markRead
    try {
      if (!isRead) {
        await announcementsAPI.markRead(id);
        loadNotifications();
      }
    } catch (error) {
      console.error('Mark read failed:', error);
    }
  };

  // 点击外部关闭通知面板
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setNotificationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);



  // 点击外部关闭用户菜单
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleSubmenu = (label) => {
    setExpandedMenus(prev => {
      // 如果当前栏目已展开，则收起；否则展开并收起其他所有栏目（手风琴效果）
      if (prev[label]) {
        return { ...prev, [label]: false };
      } else {
        // 关闭所有其他栏目，只展开当前栏目
        return { [label]: true };
      }
    });
  };

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  // 检查用户是否有权限访问菜单项
  const hasPermission = useCallback((item) => {
    // 公共栏目，所有用户可见
    if (item.category === 'public') return true;

    // 管理员栏目
    if (item.category === 'admin' || item.requiredRole === 'admin') {
      return user?.role === 'admin' || user?.role === 'superadmin';
    }

    // 专有栏目，需要检查特定权限
    if (item.category === 'private' && item.requiredPermission) {
      // 管理员拥有所有权限
      if (user?.role === 'admin' || user?.role === 'superadmin') return true;
      // 检查用户权限列表
      const userPermissions = user?.permissions || '';
      return userPermissions.includes(item.requiredPermission) || userPermissions.includes('*');
    }

    // 兼容旧的 adminOnly 属性
    if (item.adminOnly) {
      return user?.role === 'admin' || user?.role === 'superadmin';
    }

    return true;
  }, [user]);

  // 检查分组是否有权限显示
  const hasGroupPermission = useCallback((group) => {
    // 公共分组
    if (group.category === 'public') return true;

    // 管理员分组 (系统管理)
    if (group.category === 'admin' || group.requiredRole === 'admin') {
      // 1. 检查角色
      if (user?.role === 'admin' || user?.role === 'superadmin') return true;

      // 2. 检查是否有系统相关权限 (针对董事长/总经理等非admin角色但有权限的情况)
      const perms = user?.permissions || '';
      if (perms === '*') return true;

      // 如果有任何系统模块的权限，也显示系统管理菜单
      // 检查是否拥有该分组下任意子菜单的权限
      if (group.children) {
        // 映射子菜单ID到权限Key的简单规则
        // settings-users -> system:users
        // settings-logs -> system:logs
        // settings-roles -> system:roles
        const hasChildPerm = group.children.some(child => {
          // 简单的权限推断：如果用户有 system:users 权限，应该能看到包含 用户管理 的系统菜单
          if (child.id === 'settings-users') return perms.includes('system:users') || perms.includes('system:*');
          if (child.id === 'settings-logs') return perms.includes('system:logs') || perms.includes('system:*');
          if (child.id === 'settings-roles') return perms.includes('system:roles') || perms.includes('system:*');
          return false;
        });
        if (hasChildPerm) return true;
      }

      return perms.includes('system:*') || perms.includes('system:view');
    }

    // 专有分组
    if (group.category === 'private' && group.requiredPermission) {
      if (user?.role === 'admin' || user?.role === 'superadmin') return true;
      const userPermissions = user?.permissions || '';
      return userPermissions.includes(group.requiredPermission) || userPermissions.includes('*');
    }

    return true;
  }, [user]);

  // 过滤后的菜单分组（支持排序）
  const filteredMenuGroups = useMemo(() => {
    const hiddenMenus = siteConfig.hidden_menus || [];
    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    const filtered = menuGroups.filter(group => {
      // 全局配置隐藏逻辑：如果已隐藏且用户不是管理员，则不显示
      if (hiddenMenus.includes(group.id) && !isAdmin) {
        return false;
      }
      return hasGroupPermission(group);
    });
    // 应用排序
    if (!menuOrder) return filtered;

    const groupMap = new Map(filtered.map(g => [g.id, g]));
    const ordered = [];

    // 按存储顺序添加
    menuOrder.forEach(id => {
      const group = groupMap.get(id);
      if (group) {
        ordered.push(group);
        groupMap.delete(id);
      }
    });

    // 添加新增的分组（不在存储中的）
    groupMap.forEach(group => ordered.push(group));

    return ordered;
  }, [hasGroupPermission, menuOrder, siteConfig, user]);

  // 监听路由变化：1. 关闭移动端菜单/用户菜单 2. 自动展开对应的侧边栏分组
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);

    // OBD仪表盘自动收起侧边栏
    if (location.pathname.startsWith('/obd/dashboard')) {
      setSidebarOpen(false);
    }

    // 自动展开当前激活的菜单分组
    const activeGroup = filteredMenuGroups.find(group =>
      group.children && group.children.some(item => isActive(item.path))
    );

    // 检查是否有强制展开指令 (例如从全屏 OBD 返回时)
    const forceExpandId = localStorage.getItem('forceExpandMenu');
    if (forceExpandId) {
      setExpandedMenus(prev => ({ ...prev, [forceExpandId]: true }));
      localStorage.removeItem('forceExpandMenu');
    } else if (activeGroup) {
      setExpandedMenus(prev => {
        // 如果已经展开，就不变（避免重复渲染）
        if (prev[activeGroup.id]) return prev;
        // 否则展开（手风琴模式：只展开当前的，收起其他的）
        return { [activeGroup.id]: true };
      });
    }
  }, [location.pathname, filteredMenuGroups]);

  // 根据权限过滤菜单项（保留兼容）
  const filteredMenuItems = useMemo(() => {
    return defaultMenuItems.filter(item => hasPermission(item));
  }, [hasPermission]);

  // 处理拖拽结束（编辑模态框中 - 顶级栏目排序）
  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = filteredMenuGroups.findIndex(g => g.id === active.id);
      const newIndex = filteredMenuGroups.findIndex(g => g.id === over.id);

      const newOrder = arrayMove(filteredMenuGroups, oldIndex, newIndex).map(g => g.id);
      setMenuOrder(newOrder);
      saveLocalMenuOrder(newOrder); // 保存到本地
      // 同步到服务器（跨设备同步）
      authAPI.saveMenuOrder(newOrder).catch(err => {
        console.error('Save menu order to server failed:', err);
      });
    }
  };

  // 重置菜单顺序
  const resetMenuOrder = () => {
    setMenuOrder(null);
    saveLocalMenuOrder(null); // 清除本地缓存
    // 同步到服务器
    authAPI.saveMenuOrder(null).catch(err => {
      console.error('Reset menu order on server failed:', err);
    });
  };

  // 格式化日期
  const formatDate = () => {
    const days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const month = currentTime.getMonth() + 1;
    const date = currentTime.getDate();
    const day = days[currentTime.getDay()];
    return `${month}月${date}日 ${day}`;
  };

  // 天气图标（根据时间显示白天/夜间图标）
  const WeatherIcon = () => {
    const hour = currentTime.getHours();
    const isNight = hour >= 18 || hour < 6; // 18:00-6:00 为夜间

    switch (weather.condition) {
      case 'sunny':
        return isNight
          ? <Moon size={16} className="text-yellow-200" />
          : <Sun size={16} className="text-yellow-300" />;
      case 'cloudy':
        return isNight
          ? <CloudMoon size={16} className="text-gray-300" />
          : <Cloud size={16} className="text-white" />;
      case 'rainy':
        return isNight
          ? <CloudMoonRain size={16} className="text-blue-200" />
          : <CloudRain size={16} className="text-blue-300" />;
      default:
        return isNight
          ? <Moon size={16} className="text-yellow-200" />
          : <Sun size={16} className="text-yellow-300" />;
    }
  };

  const isImmersive = location.pathname.startsWith('/obd/dashboard');

  // [UPGRADED] 空闲超时检测已移至 useActivityMonitor hook (支持警告弹窗)

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* 空闲超时警告弹窗 */}
      {showIdleWarning && (
        <IdleTimeoutWarning
          remainingTime={idleRemainingTime}
          onStayActive={resetIdleTimer}
        />
      )}
      {/* 顶部导航栏 */}
      {/* 顶部导航栏 */}
      {!isImmersive && (
        <header className="bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 shadow-lg fixed top-0 left-0 right-0 z-50 h-20">
          <div className="flex items-center justify-between h-full px-4">
            {/* 左侧 Logo 和菜单按钮 */}
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-xl hover:bg-white/20 lg:hidden text-white transition-colors"
                aria-label="切换菜单"
              >
                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 rounded-xl hover:bg-white/20 hidden lg:block text-white transition-colors"
              >
                <Menu size={20} />
              </button>
              <Link
                to="/"
                className="flex items-center space-x-4"
                onClick={() => {
                  setExpandedMenus({});  // 收起所有展开的栏目
                  // 页面滚动到顶部
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  // 侧边栏滚动到顶部
                  document.querySelector('aside nav')?.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <img src="/logo.png" alt="Logo" className="w-14 h-14" />
                <div>
                  <h1 className="text-base md:text-xl font-bold text-white leading-tight">{siteConfig.company_name}</h1>
                  <p className="text-xs md:text-sm text-white/80">{siteConfig.system_name}</p>
                </div>
              </Link>
            </div>

            {/* 中间日期天气 */}
            <div className="hidden lg:flex items-center space-x-3">
              <div className="flex items-center space-x-2 px-4 py-2 bg-white/15 backdrop-blur rounded-xl">
                <CalendarDays size={16} className="text-white" />
                <span className="text-sm font-medium text-white">{formatDate()}</span>
              </div>
              <div className="flex items-center space-x-2 px-4 py-2 bg-white/15 backdrop-blur rounded-xl">
                <WeatherIcon />
                <span className="text-sm font-medium text-white">{weather.city}</span>
                <span className="text-sm font-bold text-white">{weather.temp}°C</span>
                <span className="text-xs text-white/70">{weather.desc}</span>
              </div>
            </div>

            {/* 右侧用户信息 */}
            <div className="flex items-center space-x-2">
              {/* 通知中心 */}
              <div className="relative" ref={notificationRef}>
                <button
                  onClick={handleNotificationClick}
                  className="relative p-2.5 rounded-xl hover:bg-white/20 transition-colors"
                >
                  <Bell size={20} className="text-white" />
                  {notifications?.totalCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-red-500 text-white text-xs font-bold rounded-full border-2 border-white">
                      {notifications.totalCount > 99 ? '99+' : notifications.totalCount}
                    </span>
                  )}
                </button>

                {/* 通知下拉面板 */}
                {notificationOpen && (
                  <div className="absolute right-0 mt-2 w-96 max-h-[85vh] bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50 flex flex-col">
                    {/* 头部：标题与关闭 */}
                    <div className="bg-gradient-to-r from-blue-600 to-cyan-600 px-4 py-3 flex items-center justify-between shrink-0">
                      <h3 className="text-white font-bold flex items-center gap-2">
                        <Bell size={18} />
                        通知中心
                      </h3>
                      <button
                        onClick={() => setNotificationOpen(false)}
                        className="p-1 hover:bg-white/20 rounded-lg transition-colors"
                      >
                        <X size={16} className="text-white" />
                      </button>
                    </div>

                    {/* Tabs */}
                    <div className="flex border-b shrink-0">
                      <button
                        className={`flex-1 py-3 text-sm font-medium transition-colors relative ${activeTab === 'todo' ? 'text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                        onClick={() => setActiveTab('todo')}
                      >
                        待办事项
                        {(notifications?.approvals?.count > 0 || notifications?.tasks?.count > 0) && (
                          <span className="ml-2 px-1.5 py-0.5 bg-red-100 text-red-600 rounded-full text-xs">
                            {(notifications?.approvals?.count || 0) + (notifications?.tasks?.count || 0)}
                          </span>
                        )}
                        {activeTab === 'todo' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />}
                      </button>
                      <button
                        className={`flex-1 py-3 text-sm font-medium transition-colors relative ${activeTab === 'notice' ? 'text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                        onClick={() => setActiveTab('notice')}
                      >
                        通知公告
                        {(notifications?.announcements?.count > 0 || notifications?.schedules?.count > 0) && (
                          <span className="ml-2 px-1.5 py-0.5 bg-red-100 text-red-600 rounded-full text-xs">
                            {(notifications?.announcements?.count || 0) + (notifications?.schedules?.count || 0)}
                          </span>
                        )}
                        {activeTab === 'notice' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />}
                      </button>
                    </div>

                    {/* 通知内容 */}
                    <div className="flex-1 overflow-y-auto max-h-[60vh] min-h-[300px]">
                      {loadingNotifications && !notifications ? (
                        <div className="p-8 text-center text-gray-500 h-full flex flex-col items-center justify-center">
                          <div className="animate-spin w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full mb-2"></div>
                          加载中...
                        </div>
                      ) : (
                        <>
                          {/* 待办 Tab */}
                          {activeTab === 'todo' && (
                            <>
                              {/* 待审批 */}
                              {notifications?.approvals?.count > 0 && (
                                <div className="border-b last:border-0">
                                  <div className="px-4 py-2 bg-orange-50 flex items-center justify-between sticky top-0 backdrop-blur-sm z-10">
                                    <span className="text-xs font-semibold text-orange-600 flex items-center gap-1 uppercase tracking-wider">
                                      <GitBranch size={12} />
                                      待审批
                                    </span>
                                    <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-bold">
                                      {notifications.approvals.count}
                                    </span>
                                  </div>
                                  {notifications.approvals.items.map(item => (
                                    <Link
                                      key={item.id}
                                      to={`/workflow/pending`}
                                      onClick={() => setNotificationOpen(false)}
                                      className="block px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0 group"
                                    >
                                      <div className="flex items-start gap-3">
                                        <div className="p-2 bg-white border border-gray-100 shadow-sm rounded-lg flex-shrink-0 group-hover:border-orange-200 group-hover:shadow-md transition-all">
                                          <GitBranch size={16} className="text-orange-500" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-600 transition-colors">{item.title}</p>
                                          <p className="text-xs text-gray-500 mt-1 flex items-center gap-2">
                                            <span className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">{item.template_name}</span>
                                            <span>· {item.applicant_name}</span>
                                          </p>
                                        </div>
                                      </div>
                                    </Link>
                                  ))}
                                </div>
                              )}

                              {/* 待办任务 */}
                              {notifications?.tasks?.count > 0 && (
                                <div className="border-b last:border-0">
                                  <div className="px-4 py-2 bg-purple-50 flex items-center justify-between sticky top-0 backdrop-blur-sm z-10">
                                    <span className="text-xs font-semibold text-purple-600 flex items-center gap-1 uppercase tracking-wider">
                                      <CheckSquare size={12} />
                                      任务
                                    </span>
                                    <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">
                                      {notifications.tasks.count}
                                    </span>
                                  </div>
                                  {notifications.tasks.items.map(item => (
                                    <Link
                                      key={item.id}
                                      to="/tasks"
                                      onClick={() => setNotificationOpen(false)}
                                      className="block px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0 group"
                                    >
                                      <div className="flex items-start gap-3">
                                        <div className={`p-2 border shadow-sm rounded-lg flex-shrink-0 group-hover:shadow-md transition-all ${item.priority === 'urgent' ? 'bg-red-50 border-red-100' :
                                          item.priority === 'high' ? 'bg-orange-50 border-orange-100' : 'bg-white border-gray-100'
                                          }`}>
                                          <CheckSquare size={16} className={`${item.priority === 'urgent' ? 'text-red-600' :
                                            item.priority === 'high' ? 'text-orange-600' : 'text-purple-500'
                                            }`} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                                            {item.priority === 'urgent' && <span className="text-red-500 mr-1 font-bold">!</span>}
                                            {item.title}
                                          </p>
                                          <p className="text-xs text-gray-500 mt-1 flex items-center gap-2">
                                            {item.due_date && (
                                              <span className={`px-1.5 py-0.5 rounded ${new Date(item.due_date) < new Date() ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-600'}`}>
                                                {new Date(item.due_date).toLocaleDateString('zh-CN')}
                                              </span>
                                            )}
                                            <span>{item.assignee_name}</span>
                                          </p>
                                        </div>
                                      </div>
                                    </Link>
                                  ))}
                                </div>
                              )}

                              {/* 待办空状态 */}
                              {!notifications?.approvals?.count && !notifications?.tasks?.count && (
                                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-gray-400">
                                  <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mb-4">
                                    <ClipboardCheck size={32} />
                                  </div>
                                  <p className="text-sm">暂无待办事项</p>
                                  <p className="text-xs text-gray-400 mt-1">你的工作台非常清爽</p>
                                </div>
                              )}
                            </>
                          )}

                          {/* 通知 Tab */}
                          {activeTab === 'notice' && (
                            <>
                              {/* 操作栏 */}
                              {notifications?.announcements?.count > 0 && (
                                <div className="px-4 py-2 border-b flex justify-end sticky top-0 bg-white/90 backdrop-blur z-10">
                                  <button
                                    onClick={handleMarkAllRead}
                                    className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
                                  >
                                    <CheckSquare size={12} />
                                    全部已读
                                  </button>
                                </div>
                              )}

                              {/* 未读公告 */}
                              {notifications?.announcements?.count > 0 && (
                                <div className="border-b last:border-0">
                                  <div className="px-4 py-2 bg-red-50 flex items-center justify-between">
                                    <span className="text-xs font-semibold text-red-600 flex items-center gap-1 uppercase tracking-wider">
                                      <Megaphone size={12} />
                                      公告
                                    </span>
                                  </div>
                                  {notifications.announcements.items.map(item => (
                                    <Link
                                      key={item.id}
                                      to={`/announcements`}
                                      onClick={() => {
                                        handleMarkAsRead(item.id, false);
                                        setNotificationOpen(false);
                                      }}
                                      className="block px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0 group relative overflow-hidden"
                                    >
                                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500"></div>
                                      <div className="flex items-start gap-3 pl-2">
                                        <div className={`p-2 rounded-lg flex-shrink-0 border shadow-sm ${item.is_important === 1 ? 'bg-red-50 border-red-100' : 'bg-white border-gray-100'
                                          }`}>
                                          {item.is_important === 1
                                            ? <AlertCircle size={16} className="text-red-600" />
                                            : <Bell size={16} className="text-blue-500" />
                                          }
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-600">
                                            {item.is_important === 1 && (
                                              <span className="text-red-500 mr-1">[重要]</span>
                                            )}
                                            {item.title}
                                          </p>
                                          <p className="text-xs text-gray-500 mt-1">
                                            {item.author_name} · {new Date(item.created_at).toLocaleDateString('zh-CN')}
                                          </p>
                                        </div>
                                        <div className="w-2 h-2 rounded-full bg-red-500 mt-2"></div>
                                      </div>
                                    </Link>
                                  ))}
                                </div>
                              )}

                              {/* 今日日程 */}
                              {notifications?.schedules?.count > 0 && (
                                <div className="border-b last:border-0">
                                  <div className="px-4 py-2 bg-green-50 flex items-center justify-between sticky top-0 backdrop-blur-sm z-10">
                                    <span className="text-xs font-semibold text-green-600 flex items-center gap-1 uppercase tracking-wider">
                                      <Calendar size={12} />
                                      日程
                                    </span>
                                  </div>
                                  {notifications.schedules.items.map(item => (
                                    <Link
                                      key={item.id}
                                      to="/schedules"
                                      onClick={() => setNotificationOpen(false)}
                                      className="block px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0 group"
                                    >
                                      <div className="flex items-start gap-3">
                                        <div className="p-2 bg-white border border-gray-100 shadow-sm rounded-lg flex-shrink-0 group-hover:shadow-md transition-all">
                                          <Clock size={16} className="text-green-600" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-600">{item.title}</p>
                                          <p className="text-xs text-gray-500 mt-1 flex items-center gap-2">
                                            <span className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">
                                              {new Date(item.start_time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                            {item.location && <span>📍 {item.location}</span>}
                                          </p>
                                        </div>
                                      </div>
                                    </Link>
                                  ))}
                                </div>
                              )}

                              {/* 通知空状态 */}
                              {!notifications?.announcements?.count && !notifications?.schedules?.count && (
                                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-gray-400">
                                  <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mb-4">
                                    <Bell size={32} />
                                  </div>
                                  <p className="text-sm">暂无新通知</p>
                                </div>
                              )}
                            </>
                          )}
                        </>
                      )}
                    </div>

                    {/* 底部链接 */}
                    <div className="border-t bg-gray-50 p-2 shrink-0">
                      <div className="flex gap-2 text-center text-xs text-gray-500">
                        <Link to="/tasks" className="flex-1 py-2 hover:bg-white hover:shadow-sm rounded transition-all" onClick={() => setNotificationOpen(false)}>任务管理</Link>
                        <Link to="/workflow/pending" className="flex-1 py-2 hover:bg-white hover:shadow-sm rounded transition-all" onClick={() => setNotificationOpen(false)}>审批中心</Link>
                        <Link to="/announcements" className="flex-1 py-2 hover:bg-white hover:shadow-sm rounded transition-all" onClick={() => setNotificationOpen(false)}>全部公告</Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* AI助手 */}
              <Link to="/ai-assistant" className="p-2.5 rounded-xl hover:bg-white/20 transition-colors group">
                <Bot size={20} className="text-white group-hover:scale-110 transition-transform" />
              </Link>

              {/* 用户菜单 */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center space-x-2 p-2 rounded-xl hover:bg-white/20 transition-colors"
                  aria-label="用户菜单"
                >
                  <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center shadow-lg">
                    <span className="text-blue-600 font-bold text-sm">
                      {(user?.real_name || user?.username)?.[0]?.toUpperCase() || 'U'}
                    </span>
                  </div>
                  <span className="hidden md:block text-sm font-medium text-white">
                    {user?.real_name || user?.username || '用户'}
                  </span>
                  <ChevronDown size={16} className="text-white/70" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-50 overflow-hidden">
                    <div className="px-4 py-3 bg-gradient-to-r from-blue-50 to-cyan-50 border-b">
                      <p className="font-bold text-gray-900">{user?.real_name || user?.username}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{user?.email}</p>
                      <span className="inline-block mt-2 px-3 py-1 bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-xs rounded-lg font-medium">
                        {user?.role === 'superadmin' ? '超级管理员' : user?.role === 'admin' ? '管理员' : '员工'}
                      </span>
                    </div>
                    <div className="py-1">
                      <Link
                        to="/profile"
                        className="flex items-center px-4 py-2.5 text-gray-700 hover:bg-gray-50 transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <div className="p-1.5 bg-blue-100 rounded-lg mr-3">
                          <User size={16} className="text-blue-600" />
                        </div>
                        个人中心
                      </Link>
                      {(user?.role === 'admin' || user?.role === 'superadmin') && (
                        <Link
                          to="/settings/config"
                          className="flex items-center px-4 py-2.5 text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          <div className="p-1.5 bg-gray-100 rounded-lg mr-3">
                            <Settings size={16} className="text-gray-600" />
                          </div>
                          系统设置
                        </Link>
                      )}
                    </div>
                    <div className="border-t pt-1">
                      <button
                        onClick={handleLogout}
                        className="flex items-center w-full px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <div className="p-1.5 bg-red-100 rounded-lg mr-3">
                          <LogOut size={16} className="text-red-600" />
                        </div>
                        退出登录
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
      )}

      {/* 沉浸式模式下的侧边栏唤起按钮 */}
      {isImmersive && !sidebarOpen && (
        <button
          onClick={() => {
            setSidebarOpen(true);
            document.exitFullscreen().catch(() => { });
          }}
          className="fixed left-0 top-1/2 -translate-y-1/2 z-50 p-2 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-r-xl border border-l-0 border-white/20 text-white shadow-lg transition-all group"
        >
          <ChevronRight size={24} className="group-hover:scale-110 transition-transform" />
        </button>
      )}

      {/* 侧边栏 - 浅色科技感设计 */}
      <aside
        className={`fixed left-0 bottom-0 z-40 transition-all duration-300 flex flex-col overflow-hidden
          ${mobileMenuOpen ? 'w-72 translate-x-0' : 'w-0 -translate-x-full'}
          ${isImmersive && !sidebarOpen ? 'lg:w-0 lg:-translate-x-full border-none' : 'lg:translate-x-0 border-r border-slate-200/60'}
          ${sidebarOpen ? 'lg:w-72' : (isImmersive ? 'lg:w-0' : 'lg:w-20')}
          ${isImmersive ? 'top-0' : 'top-20'}`}
      >
        {/* 顶部装饰线 */}
        <div className="h-0.5 bg-gradient-to-r from-blue-500 via-cyan-400 to-teal-400" />

        <nav className={`flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-3 ${!sidebarOpen && !mobileMenuOpen ? 'lg:p-2' : ''}`}
          style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(148,163,184,0.4) transparent' }}
        >
          {/* 沉浸式模式下的侧边栏开关 */}
          {isImmersive && (
            <div className="flex justify-center mb-2">
              <button
                onClick={() => {
                  const nextState = !sidebarOpen;
                  setSidebarOpen(nextState);
                  if (isImmersive) {
                    if (!nextState) { // collapsing
                      document.documentElement.requestFullscreen().catch(() => { });
                    } else { // expanding
                      document.exitFullscreen().catch(() => { });
                    }
                  }
                }}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                title={sidebarOpen ? "收起" : "展开"}
              >
                {sidebarOpen ? <ChevronDown className="rotate-90" size={20} /> : <Menu size={20} />}
              </button>
            </div>
          )}

          {/* 两级分组菜单渲染 - 浅色卡片 */}
          {filteredMenuGroups.map((group) => {
            const theme = groupThemes[group.id] || groupThemes.general;
            const isExpanded = expandedMenus[group.id];

            // 顶级单独项（如工作台、AI助手、知识库）直接渲染为链接 - 始终保持渐变背景
            if (group.isTopLevel && group.path) {
              const isActiveItem = isActive(group.path);
              // 根据不同栏目设置不同的渐变色
              const topLevelGradients = {
                'dashboard': 'from-blue-600 via-cyan-500 to-teal-500 shadow-cyan-200/50',
                'ai-assistant': 'from-violet-600 via-purple-500 to-fuchsia-500 shadow-purple-200/50',
                'documents': 'from-emerald-600 via-teal-500 to-cyan-500 shadow-teal-200/50',
              };
              const gradientClass = topLevelGradients[group.id] || topLevelGradients['dashboard'];

              return (
                <Link
                  key={group.id}
                  to={group.path}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setExpandedMenus({});  // 关闭所有展开的栏目（互斥行为）
                    // 侧边栏收起时点击，展开侧边栏
                    if (!sidebarOpen && !mobileMenuOpen) {
                      setSidebarOpen(true);
                    }
                  }}
                  title={!sidebarOpen && !mobileMenuOpen ? group.label : undefined}
                  className={`relative flex items-center rounded-2xl transition-all duration-300 overflow-hidden
                    bg-gradient-to-r ${gradientClass} shadow-lg text-white
                    ${!sidebarOpen && !mobileMenuOpen ? 'lg:justify-center px-2 py-3' : 'px-4 py-3.5'}
                    ${isActiveItem ? 'ring-2 ring-white/50' : 'hover:shadow-xl hover:scale-[1.02]'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative p-2.5 rounded-xl transition-all duration-300 bg-white/20">
                      <group.icon
                        size={18}
                        className="transition-all duration-300 text-white"
                      />
                    </div>
                    {(mobileMenuOpen || sidebarOpen) && (
                      <span className="whitespace-nowrap font-bold text-base transition-colors duration-300 text-white">
                        {group.label}
                      </span>
                    )}
                  </div>
                  {(mobileMenuOpen || sidebarOpen) && isActiveItem && (
                    <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
                  )}
                </Link>
              );
            }

            return (
              <div
                key={group.id}
                className={`relative rounded-2xl transition-all duration-300 overflow-hidden
                  ${isExpanded
                    ? 'bg-white shadow-lg shadow-slate-200/50 border border-slate-200/80 ring-1 ring-slate-100'
                    : `bg-gradient-to-r ${theme.gradient} shadow-md hover:shadow-lg hover:scale-[1.01]`}`}
              >
                {/* 左侧彩色指示条 */}
                {isExpanded && (
                  <div className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-gradient-to-b ${theme.gradient}`} />
                )}

                {/* 第一级：分组标题 */}
                <button
                  onClick={() => {
                    if (sidebarOpen || mobileMenuOpen) {
                      // 侧边栏已展开，正常切换子菜单
                      toggleSubmenu(group.id);
                    } else {
                      // 侧边栏已收起，先展开侧边栏，再展开对应栏目
                      setSidebarOpen(true);
                      setExpandedMenus({ [group.id]: true });
                    }
                  }}
                  title={!sidebarOpen && !mobileMenuOpen ? group.label : undefined}
                  className={`relative w-full flex items-center px-4 py-3.5 transition-all duration-300 group
                    ${!sidebarOpen && !mobileMenuOpen ? 'lg:justify-center lg:px-2' : 'justify-between'}`}
                >
                  <div className="flex items-center gap-3">
                    {/* 图标容器 */}
                    <div className={`relative p-2.5 rounded-xl transition-all duration-300
                      ${isExpanded
                        ? `bg-gradient-to-br ${theme.gradient} shadow-lg`
                        : 'bg-white/20'}`}
                    >
                      <group.icon
                        size={18}
                        className={`transition-all duration-300 ${isExpanded ? 'text-white' : 'text-white'}`}
                      />
                    </div>
                    {(mobileMenuOpen || sidebarOpen) && (
                      <div className="flex flex-col">
                        <span className={`whitespace-nowrap font-bold text-base transition-colors duration-300
                          ${isExpanded ? 'text-slate-800' : 'text-white'}`}
                        >
                          {group.label}
                        </span>
                        {/* 子菜单数量提示 */}
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`text-xs transition-colors duration-300
                            ${isExpanded ? 'text-slate-500' : 'text-white/70'}`}
                          >
                            {group.children.length} 项功能
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  {(mobileMenuOpen || sidebarOpen) && (
                    <div className={`p-1.5 rounded-lg transition-all duration-300
                      ${isExpanded ? 'bg-slate-100' : 'bg-white/20'}`}
                    >
                      <ChevronDown
                        size={16}
                        className={`transition-all duration-300 flex-shrink-0
                          ${isExpanded ? 'rotate-180 text-slate-600' : 'text-white'}`}
                      />
                    </div>
                  )}
                </button>

                {/* 第二级：子菜单 */}
                {(mobileMenuOpen || sidebarOpen) && isExpanded && (
                  <div className="px-3 pb-3 space-y-1 animate-in slide-in-from-top-2 duration-200">
                    {/* 分隔线 */}
                    <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent mb-2" />

                    {group.children.map((item) => (
                      <Link
                        key={item.id}
                        to={item.path}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          if (item.path === '/obd/dashboard') {
                            document.documentElement.requestFullscreen().catch(() => { });
                            setSidebarOpen(false);
                          }
                        }}
                        className={`relative flex items-center px-3 py-2.5 rounded-xl text-sm transition-all duration-200 group/item
                          ${isActive(item.path)
                            ? `bg-gradient-to-r ${theme.activeBg} text-white shadow-md`
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'}`}
                      >
                        <div className={`p-1.5 rounded-lg mr-2.5 transition-all duration-200
                          ${isActive(item.path)
                            ? 'bg-white/20'
                            : 'bg-slate-100 group-hover/item:bg-slate-200/80'}`}
                        >
                          <item.icon
                            size={14}
                            className={`flex-shrink-0 transition-colors duration-200
                              ${isActive(item.path) ? 'text-white' : 'text-slate-400 group-hover/item:text-slate-600'}`}
                          />
                        </div>
                        <span className="truncate font-medium">{item.label}</span>

                        {/* 激活指示器 */}
                        {isActive(item.path) && (
                          <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
                        )}

                        {/* 悬停箭头 */}
                        {!isActive(item.path) && (
                          <ChevronRight
                            size={14}
                            className="ml-auto text-slate-300 opacity-0 group-hover/item:opacity-100 group-hover/item:translate-x-0 -translate-x-2 transition-all duration-200"
                          />
                        )}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* 侧边栏底部 */}
        {(mobileMenuOpen || sidebarOpen) && (
          <div className="flex-shrink-0 p-3 border-t border-slate-200/60 bg-gradient-to-t from-slate-50 to-transparent">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowMenuEditor(true)}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs text-slate-500 hover:text-blue-600 bg-white hover:bg-blue-50 rounded-xl border border-slate-200 hover:border-blue-200 shadow-sm transition-all duration-200"
              >
                <Settings size={14} />
                排序
              </button>
              <button
                onClick={() => setShowUpdateLog(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-blue-50 to-cyan-50 hover:from-blue-100 hover:to-cyan-100 rounded-xl border border-blue-100 hover:border-blue-200 transition-all duration-200 cursor-pointer shadow-sm"
              >
                <Sparkles size={12} className="text-blue-500" />
                <span className="text-xs font-semibold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">v5.3</span>
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* 移动端遮罩 */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* 编辑栏目顺序模态框 */}
      {showMenuEditor && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowMenuEditor(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 标题 */}
            <div className="bg-gradient-to-r from-blue-600 to-cyan-600 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Settings size={24} className="text-white" />
                <h2 className="text-lg font-bold text-white">编辑栏目顺序</h2>
              </div>
              <button
                onClick={() => setShowMenuEditor(false)}
                className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              >
                <X size={20} className="text-white" />
              </button>
            </div>

            {/* 提示 */}
            <div className="px-6 py-3 bg-blue-50 text-sm text-blue-600 flex items-center gap-2">
              <GripVertical size={16} />
              拖动左侧图标调整栏目顺序
            </div>

            {/* 拖拽列表 - 顶级栏目排序 */}
            <div className="p-4 max-h-96 overflow-y-auto">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={filteredMenuGroups.map(group => group.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2">
                    {filteredMenuGroups.map((group) => (
                      <SortableMenuGroup key={group.id} group={group} />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>

            {/* 底部按钮 */}
            <div className="px-6 py-4 bg-gray-50 border-t flex justify-between">
              <button
                onClick={resetMenuOrder}
                className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              >
                <RotateCcw size={16} />
                重置默认
              </button>
              <button
                onClick={() => setShowMenuEditor(false)}
                className="px-6 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-lg hover:shadow-lg transition-all"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 近期更新日志模态框 */}
      {showUpdateLog && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowUpdateLog(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-blue-600 to-cyan-600 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={20} className="text-white" />
                <h2 className="text-lg font-bold text-white">近期更新</h2>
              </div>
              <button
                onClick={() => setShowUpdateLog(false)}
                className="p-1.5 hover:bg-white/20 rounded-lg transition-colors text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[400px] overflow-y-auto">
              <div className="relative pl-4 border-l-2 border-blue-100 space-y-4">
                <div className="relative">
                  <div className="absolute -left-[21px] top-1.5 w-3 h-3 bg-blue-500 rounded-full ring-4 ring-white"></div>
                  <h3 className="font-bold text-gray-800 text-sm">v5.3 侧边栏优化</h3>
                  <p className="text-xs text-gray-500 mt-0.5">2026-01-26</p>
                  <ul className="mt-2 space-y-1 text-xs text-gray-600">
                    <li>• 侧边栏底部布局优化，操作更便捷</li>
                    <li>• 新增点击版本号查看更新日志功能</li>
                  </ul>
                </div>

                <div className="relative">
                  <div className="absolute -left-[21px] top-1.5 w-3 h-3 bg-gray-300 rounded-full ring-4 ring-white"></div>
                  <h3 className="font-bold text-gray-700 text-sm">v5.2 仪表盘增强</h3>
                  <p className="text-xs text-gray-500 mt-0.5">2026-01-26</p>
                  <ul className="mt-2 space-y-1 text-xs text-gray-600">
                    <li>• 修复“本周/本月/本季”时间筛选功能</li>
                    <li>• 仪表盘默认统计周期调整为“本周”</li>
                  </ul>
                </div>

                <div className="relative">
                  <div className="absolute -left-[21px] top-1.5 w-3 h-3 bg-gray-300 rounded-full ring-4 ring-white"></div>
                  <h3 className="font-bold text-gray-700 text-sm">v5.1 视觉统一</h3>
                  <p className="text-xs text-gray-500 mt-0.5">2026-01-26</p>
                  <ul className="mt-2 space-y-1 text-xs text-gray-600">
                    <li>• 统一“风险扫描”与“全司动态”列表样式</li>
                    <li>• 优化风险提示标签的视觉体验</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t flex justify-center">
              <button
                onClick={() => setShowUpdateLog(false)}
                className="px-6 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-600 text-sm rounded-lg transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 主内容区域 */}
      <main
        className={`transition-all duration-300
          ${sidebarOpen ? 'lg:ml-72' : (isImmersive ? 'lg:ml-0' : 'lg:ml-20')}
          ${isImmersive ? 'pt-0' : 'pt-20'}`}
      >
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}