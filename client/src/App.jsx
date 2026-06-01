import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AIProvider } from './contexts/AIContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import FloatingAIButton from './components/ai/FloatingAIButton';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Register from './pages/Register';
import DocumentList from './pages/DocumentList';
import DocumentDetail from './pages/DocumentDetail';
import DocumentEditor from './pages/DocumentEditor';
import TaskList from './pages/TaskList';
import TaskDetail from './pages/TaskDetail';
import ScheduleList from './pages/ScheduleList';
import AnnouncementList from './pages/AnnouncementList';
import WorkflowList from './pages/WorkflowList';
import WorkflowDesigner from './pages/workflow/Designer';
import AIAssistant from './pages/AIAssistant';
import ContactList from './pages/ContactList';
import OrganizationManage from './pages/OrganizationManage';
import EquipmentList from './pages/EquipmentList';
import EquipmentCategories from './pages/EquipmentCategories';
import EquipmentPublic from './pages/EquipmentPublic';
import ProjectList from './pages/ProjectList';
import ProjectDetail from './pages/ProjectDetail';
import EmailList from './pages/EmailList';
import ComingSoon from './pages/ComingSoon';
import EmployeeList from './pages/hr/EmployeeList';
import AttendanceList from './pages/hr/AttendanceList';
import PerformanceList from './pages/hr/PerformanceList';
import PartyMembers from './pages/party/PartyMembers';
import PartyActivities from './pages/party/PartyActivities';
import PartyLearning from './pages/party/PartyLearning';
import PartyDevelopment from './pages/party/PartyDevelopment';
import PartyNews from './pages/party/PartyNews';
import ExpenseList from './pages/finance/ExpenseList';
import BudgetList from './pages/finance/BudgetList';
import AssetList from './pages/finance/AssetList';
import FinanceReports from './pages/finance/FinanceReports';
import MeetingList from './pages/admin/MeetingList';
import VehicleList from './pages/admin/VehicleList';
import SupplyList from './pages/admin/SupplyList';
import SealList from './pages/admin/SealList';
import VisitorList from './pages/admin/VisitorList';
import EnergyList from './pages/admin/EnergyList';
import TrainingList from './pages/hr/TrainingList';
import RecruitmentList from './pages/hr/RecruitmentList';
import ContractList from './pages/ContractList';
import DataDashboard from './pages/data/DataDashboard';
import DataCockpit from './pages/data/DataCockpit';
import ReportList from './pages/data/ReportList';
import TrendAnalysis from './pages/data/TrendAnalysis';
import SmogboxLab from './pages/SmogboxLab';
import RolesManage from './pages/settings/RolesManage';
import SystemLogs from './pages/settings/SystemLogs';
import SystemConfig from './pages/settings/SystemConfig';
import UserManage from './pages/settings/UserManage';
import OrgUserManage from './pages/settings/OrgUserManage'; // [NEW] (Merged Organization & Users)
import OBDDashboard from './pages/admin/obd/OBDDashboard'; // [NEW]
import AIConfig from './pages/settings/AIConfig';
import DataManage from './pages/settings/DataManage';
import NotificationsConfig from './pages/settings/NotificationsConfig';
import MenusConfig from './pages/settings/MenusConfig';
import AIStats from './pages/settings/AIStats';
import LogDashboard from './pages/settings/LogDashboard'; // [NEW]
import AISecurity from './pages/settings/AISecurity';
import Profile from './pages/Profile';

// 官网管理
import BannerManage from './pages/admin/website/BannerManage';
import NewsManage from './pages/admin/website/NewsManage';
import DisclosureManage from './pages/admin/website/DisclosureManage';
import PageEditor from './pages/admin/website/PageEditor';
import MessageList from './pages/admin/website/MessageList';
import AboutManage from './pages/admin/website/AboutManage';
import TestingManage from './pages/admin/website/TestingManage';
import InnovationManage from './pages/admin/website/InnovationManage';
import CooperationManage from './pages/admin/website/CooperationManage';
import PartyManage from './pages/admin/website/PartyManage';
import HomeConfigManage from './pages/admin/website/HomeConfigManage';
import SEOManage from './pages/admin/website/SEOManage';
import WebsiteLogs from './pages/admin/website/WebsiteLogs';

// 官网页面
import WebsiteHome from './pages/website/Home';
import WebsiteNews from './pages/website/News';
import WebsiteTesting from './pages/website/Testing';
import WebsiteInnovation from './pages/website/Innovation';
import WebsiteDisclosure from './pages/website/Disclosure';
import WebsiteDisclosureDetail from './pages/website/DisclosureDetail';
import JobApply from './pages/website/JobApply';
import WebsiteNewsDetail from './pages/website/NewsDetail';
import WebsiteCooperation from './pages/website/Cooperation';
import WebsiteParty from './pages/website/Party';
import WebsitePartyDetail from './pages/website/PartyDetail';
import WebsiteAbout from './pages/website/About';
import TestPage from './pages/TestPage';

// Wrappers for dynamic admin routes
import { useParams } from 'react-router-dom';

import CasdoorCallback from './pages/CasdoorCallback'; // [NEW]
import { APP_BASE, redirectToProjectLogin, routePath, USE_X_PROJECT_LOGIN } from './config/runtime';

function PageEditorWrapper() {
  const { slug } = useParams();
  const titleMap = {
    'about-intro': '公司简介',
    'about-structure': '组织架构',
    'about-partners': '合作伙伴',
    'about-honor': '公司荣誉',
    'about-contact': '联系我们',
    'about-video': '视频专区',
    'testing-scope': '检验检测范围',
    'testing-equipment': '设备展示',
    'testing-standard': '标准规范',
    'innovation-platform': '科研平台',
    'innovation-achievement': '科研成果',
    'innovation-team': '科研团队',
    'cooperation-intro': '招商合作介绍'
  };
  return <PageEditor title={titleMap[slug] || '页面编辑'} slug={slug} />;
}

function NewsManageWrapper({ type }) {
  const { category } = useParams();
  const titleMap = {
    'company': '公司动态',
    'industry': '行业资讯',
    'notice': '通知公告',
    'integrity': '廉洁文化',
    'activities': '党建活动',
    'learning': '理论学习'
  };

  // For party/news, we pass the category directly as fixedCategory.
  // Ensure that categories like 'integrity' are recognized by the system.

  return <NewsManage title={titleMap[category] || '资讯管理'} fixedCategory={category} />;
}

function ProjectLoginRedirect() {
  useEffect(() => {
    redirectToProjectLogin();
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
    </div>
  );
}

// 受保护的路由组件
function ProtectedRoute({ children, fullScreen = false }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  if (!user) {
    if (USE_X_PROJECT_LOGIN) {
      return <ProjectLoginRedirect />;
    }
    return <Navigate to="/login" replace />;
  }

  return (
    <AIProvider>
      {fullScreen ? children : <Layout>{children}</Layout>}
      <FloatingAIButton />
    </AIProvider>
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* 官网公开路由 */}
      <Route path="/website" element={<WebsiteHome />} />
      <Route path="/test" element={<TestPage />} />

      <Route path="/website/news" element={<WebsiteNews />} />
      <Route path="/website/news/:id" element={<WebsiteNewsDetail />} />
      <Route path="/website/testing" element={<WebsiteTesting />} />
      <Route path="/website/innovation" element={<WebsiteInnovation />} />
      <Route path="/website/about" element={<WebsiteAbout />} />
      <Route path="/website/party" element={<WebsiteParty />} />
      <Route path="/website/party/:category/:id" element={<WebsitePartyDetail />} />
      <Route path="/website/disclosure" element={<WebsiteDisclosure />} />
      <Route path="/website/disclosure/:category/:id" element={<WebsiteDisclosureDetail />} />
      <Route path="/website/apply/:id" element={<JobApply />} />
      <Route path="/website/cooperation" element={<WebsiteCooperation />} />

      {/* 登录注册 */}
      <Route path="/login" element={USE_X_PROJECT_LOGIN ? <ProjectLoginRedirect /> : <Login />} />
      <Route path="/register" element={USE_X_PROJECT_LOGIN ? <ProjectLoginRedirect /> : <Register />} />
      <Route path="/callback" element={<CasdoorCallback />} />
      <Route path="/equipment/public/:code" element={<EquipmentPublic />} />
      <Route path="/e/:code" element={<EquipmentPublic />} />

      {/* 受保护路由 */}
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/" element={<Navigate to={routePath('/obd/dashboard')} replace />} />
      <Route path="/documents" element={<ProtectedRoute><DocumentList /></ProtectedRoute>} />
      <Route path="/documents/new" element={<ProtectedRoute><DocumentEditor /></ProtectedRoute>} />
      <Route path="/documents/:id" element={<ProtectedRoute><DocumentDetail /></ProtectedRoute>} />
      <Route path="/documents/:id/edit" element={<ProtectedRoute><DocumentEditor /></ProtectedRoute>} />
      <Route path="/tasks" element={<ProtectedRoute><TaskList /></ProtectedRoute>} />
      <Route path="/tasks/:id" element={<ProtectedRoute><TaskDetail /></ProtectedRoute>} />
      <Route path="/schedules" element={<ProtectedRoute><ScheduleList /></ProtectedRoute>} />
      <Route path="/announcements" element={<ProtectedRoute><AnnouncementList /></ProtectedRoute>} />
      <Route path="/workflow/*" element={<ProtectedRoute><WorkflowList /></ProtectedRoute>} />
      <Route path="/workflow/design/:id" element={<ProtectedRoute><WorkflowDesigner /></ProtectedRoute>} />
      <Route path="/ai-assistant" element={<ProtectedRoute><AIAssistant /></ProtectedRoute>} />
      <Route path="/contacts" element={<ProtectedRoute><ContactList /></ProtectedRoute>} />
      <Route path="/organization" element={<ProtectedRoute><OrganizationManage /></ProtectedRoute>} />
      <Route path="/equipment" element={<ProtectedRoute><EquipmentCategories /></ProtectedRoute>} />
      <Route path="/equipment/category/:categoryId" element={<ProtectedRoute><EquipmentList /></ProtectedRoute>} />
      <Route path="/projects" element={<ProtectedRoute><ProjectList /></ProtectedRoute>} />
      <Route path="/projects/:id" element={<ProtectedRoute><ProjectDetail /></ProtectedRoute>} />
      <Route path="/email" element={<ProtectedRoute><EmailList /></ProtectedRoute>} />

      {/* 人事管理模块 */}
      <Route path="/hr/employees" element={<ProtectedRoute><EmployeeList /></ProtectedRoute>} />
      <Route path="/hr/attendance" element={<ProtectedRoute><AttendanceList /></ProtectedRoute>} />
      <Route path="/hr/performance" element={<ProtectedRoute><PerformanceList /></ProtectedRoute>} />
      <Route path="/hr/training" element={<ProtectedRoute><TrainingList /></ProtectedRoute>} />
      <Route path="/hr/recruitment" element={<ProtectedRoute><RecruitmentList /></ProtectedRoute>} />

      {/* 财务管理模块 */}
      <Route path="/finance/budget" element={<ProtectedRoute><BudgetList /></ProtectedRoute>} />
      <Route path="/finance/expense" element={<ProtectedRoute><ExpenseList /></ProtectedRoute>} />
      <Route path="/finance/assets" element={<ProtectedRoute><AssetList /></ProtectedRoute>} />
      <Route path="/finance/reports" element={<ProtectedRoute><FinanceReports /></ProtectedRoute>} />

      {/* 行政管理模块 */}
      <Route path="/admin/meetings" element={<ProtectedRoute><MeetingList /></ProtectedRoute>} />
      <Route path="/admin/vehicles" element={<ProtectedRoute><VehicleList /></ProtectedRoute>} />
      <Route path="/admin/supplies" element={<ProtectedRoute><SupplyList /></ProtectedRoute>} />
      <Route path="/admin/seals" element={<ProtectedRoute><SealList /></ProtectedRoute>} />
      <Route path="/admin/visitors" element={<ProtectedRoute><VisitorList /></ProtectedRoute>} />
      <Route path="/admin/visitors" element={<ProtectedRoute><VisitorList /></ProtectedRoute>} />
      <Route path="/admin/energy" element={<ProtectedRoute><EnergyList /></ProtectedRoute>} />

      {/* 官网管理模块 */}
      <Route path="/admin/website/banners" element={<ProtectedRoute><BannerManage /></ProtectedRoute>} />
      <Route path="/admin/website/home-config" element={<ProtectedRoute><HomeConfigManage /></ProtectedRoute>} />
      <Route path="/admin/website/news" element={<ProtectedRoute><NewsManage /></ProtectedRoute>} />
      <Route path="/admin/website/disclosures" element={<ProtectedRoute><DisclosureManage /></ProtectedRoute>} />
      <Route path="/admin/website/about" element={<ProtectedRoute><AboutManage /></ProtectedRoute>} />
      <Route path="/admin/website/testing" element={<ProtectedRoute><TestingManage /></ProtectedRoute>} />
      <Route path="/admin/website/innovation" element={<ProtectedRoute><InnovationManage /></ProtectedRoute>} />
      <Route path="/admin/website/cooperation" element={<ProtectedRoute><CooperationManage /></ProtectedRoute>} />

      {/* 官网管理 - 新增模块 (Dynamic Pages) */}
      <Route path="/admin/website/pages/:slug" element={<ProtectedRoute><PageEditorWrapper /></ProtectedRoute>} />

      {/* 官网管理 - News Categories */}
      <Route path="/admin/website/news/:category" element={<ProtectedRoute><NewsManageWrapper type="news" /></ProtectedRoute>} />

      {/* 官网管理 - 党建引领 */}
      <Route path="/admin/website/party" element={<ProtectedRoute><PartyManage /></ProtectedRoute>} />
      <Route path="/admin/website/party/:category" element={<ProtectedRoute><NewsManageWrapper type="party" /></ProtectedRoute>} />

      <Route path="/admin/website/messages" element={<ProtectedRoute><MessageList /></ProtectedRoute>} />
      <Route path="/admin/website/seo" element={<ProtectedRoute><SEOManage /></ProtectedRoute>} />
      <Route path="/admin/website/logs" element={<ProtectedRoute><WebsiteLogs /></ProtectedRoute>} />

      {/* 党群建设模块 */}
      <Route path="/party/members" element={<ProtectedRoute><PartyMembers /></ProtectedRoute>} />
      <Route path="/party/activities" element={<ProtectedRoute><PartyActivities /></ProtectedRoute>} />
      <Route path="/party/learning" element={<ProtectedRoute><PartyLearning /></ProtectedRoute>} />
      <Route path="/party/development" element={<ProtectedRoute><PartyDevelopment /></ProtectedRoute>} />
      <Route path="/party/news" element={<ProtectedRoute><PartyNews /></ProtectedRoute>} />

      {/* 数据智能模块 */}
      <Route path="/data/dashboard" element={<ProtectedRoute><DataDashboard /></ProtectedRoute>} />
      <Route path="/data/cockpit" element={<ProtectedRoute><DataCockpit /></ProtectedRoute>} />
      <Route path="/data/reports" element={<ProtectedRoute><ReportList /></ProtectedRoute>} />
      <Route path="/data/trends" element={<ProtectedRoute><TrendAnalysis /></ProtectedRoute>} />


      {/* 业务管理模块 */}
      <Route path="/contracts" element={<ProtectedRoute><ContractList /></ProtectedRoute>} />
      <Route path="/smogbox" element={<ProtectedRoute><SmogboxLab /></ProtectedRoute>} />
      <Route path={routePath('/obd/dashboard')} element={<ProtectedRoute fullScreen={true}><OBDDashboard /></ProtectedRoute>} />
      <Route path="/business/tco" element={<ProtectedRoute><ComingSoon /></ProtectedRoute>} />
      <Route path="/business/survey" element={<ProtectedRoute><ComingSoon /></ProtectedRoute>} />

      {/* 系统管理模块 - 按管理逻辑排序 */}
      <Route path="/settings/users" element={<ProtectedRoute><UserManage /></ProtectedRoute>} />
      <Route path="/settings/org-users" element={<ProtectedRoute><OrgUserManage /></ProtectedRoute>} /> {/* [NEW] */}
      <Route path="/settings/roles" element={<ProtectedRoute><RolesManage /></ProtectedRoute>} />
      <Route path="/settings/config" element={<ProtectedRoute><SystemConfig /></ProtectedRoute>} />
      <Route path="/settings/data" element={<ProtectedRoute><DataManage /></ProtectedRoute>} />
      <Route path="/settings/logs" element={<ProtectedRoute><SystemLogs /></ProtectedRoute>} />
      <Route path="/settings/ai" element={<ProtectedRoute><AIConfig /></ProtectedRoute>} />
      <Route path="/settings/ai-stats" element={<ProtectedRoute><AIStats /></ProtectedRoute>} />
      <Route path="/settings/ai-security" element={<ProtectedRoute><AISecurity /></ProtectedRoute>} />
      <Route path="/settings/menus" element={<ProtectedRoute><MenusConfig /></ProtectedRoute>} />
      <Route path="/settings/notifications" element={<ProtectedRoute><NotificationsConfig /></ProtectedRoute>} />
      <Route path="/settings/dozzle" element={<ProtectedRoute><LogDashboard /></ProtectedRoute>} />

      {/* 兼容旧路由 */}
      <Route path="/doc/:id" element={<Navigate to="/documents/:id" replace />} />
      <Route path="/create" element={<Navigate to="/documents/new" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ConfirmProvider>
          <Router basename={APP_BASE || undefined} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AppRoutes />
            <Toaster
              position="top-center"
              toastOptions={{
                duration: 3000,
                style: {
                  borderRadius: '10px',
                  background: '#333',
                  color: '#fff',
                },
              }}
            />
          </Router>
        </ConfirmProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
