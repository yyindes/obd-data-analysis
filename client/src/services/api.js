import axios from 'axios';
import { API_BASE, apiPath, publicPath, USE_X_PROJECT_LOGIN, X_PROJECT_LOGIN_PATH } from '../config/runtime';

// ============================================
// Axios 配置 - 增强超时和重试机制
// ============================================

const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000, // 15秒超时
  headers: {
    'Content-Type': 'application/json'
  },
  withCredentials: true
});

// 重试配置
const RETRY_CONFIG = {
  maxRetries: 3,
  retryDelay: 1000,
  retryableStatuses: [408, 500, 502, 503, 504],
  retryableMethods: ['get', 'head', 'options']
};

// 延迟函数
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Token 过期检测工具函数
const isTokenExpired = (token) => {
  if (!token) return true;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const now = Math.floor(Date.now() / 1000);
    // 提前 60 秒判断为过期，避免边界情况
    return payload.exp && payload.exp < now + 60;
  } catch (e) {
    console.error('[API] Token decode failed:', e);
    return true;
  }
};

export const STORAGE_KEYS = {
  TOKEN: 'obd_token',
  REFRESH_TOKEN: 'obd_refresh_token',
  USER: 'obd_user',
  AUTH: 'obd_auth_storage'
};

// ============================================
// 旧缓存兼容性清理（一次性执行）
// 解决旧版本浏览器缓存导致的登录闪退问题
// ============================================
const LEGACY_KEYS = [
  'authToken', 'auth_token', 'token',       // 旧 token 键
  'user', 'currentUser', 'userInfo',        // 旧用户信息键
  'oa_token', 'oa_user', 'accessToken',     // 其他可能的旧键
  'auth-storage',                           // [v3新增] 旧版认证存储
  'oa_cache_migrated_v2',                   // [v3新增] 清理旧的迁移标记
  'oa_cache_migrated_v3',                   // [v4新增] 清理v3迁移标记
  'oa_token_prod',                          // [v4新增] 当前生产token (强制清理过期数据)
  'oa_user_prod',                           // [v4新增] 当前生产用户
  'oa_auth_storage_prod'                    // [v4新增] 当前认证存储
];

// 只在应用初始化时执行一次 - v4版本强制重新清理过期token问题
const MIGRATION_FLAG = 'oa_cache_migrated_v4';
if (!localStorage.getItem(MIGRATION_FLAG)) {
  console.log('[API] 执行旧缓存清理 v3...');
  let cleaned = 0;
  LEGACY_KEYS.forEach(key => {
    if (localStorage.getItem(key)) {
      localStorage.removeItem(key);
      cleaned++;
      console.log(`[API] 已清理旧缓存键: ${key}`);
    }
  });
  // 标记已完成迁移
  localStorage.setItem(MIGRATION_FLAG, Date.now().toString());
  if (cleaned > 0) {
    console.log(`[API] 共清理 ${cleaned} 个旧缓存键`);
  }
}

// 清理过期 token 并重定向
const handleExpiredToken = () => {
  console.warn('[API] Token expired, clearing and redirecting...');
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER);
  localStorage.removeItem(STORAGE_KEYS.AUTH);
  window.location.href = USE_X_PROJECT_LOGIN ? X_PROJECT_LOGIN_PATH : publicPath('/login');
};

// 请求拦截器 - 添加 Token、过期预检和重试计数
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);

    // ⭐ 关键：请求前预检 token 是否过期
    // [FIX] 移除客户端时间检查，防止因客户端时间不准导致误判。依靠服务器返回 401 处理过期。
    if (token && !config.url.includes('/auth/login') && !config.url.includes('/auth/register')) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // 初始化重试计数
    config._retryCount = config._retryCount || 0;
    return config;
  },
  (error) => Promise.reject(error)
);

// 用于防止重复弹窗的标志
let isSessionExpiredAlertShown = false;

// 响应拦截器 - 处理错误和自动重试
api.interceptors.response.use(
  (response) => {
    // [NEW] Sliding Window: Check for auto-renewed token
    const newToken = response.headers['x-new-token'];
    if (newToken) {
      console.log('[API] Received new token (sliding window)');
      localStorage.setItem(STORAGE_KEYS.TOKEN, newToken);
      api.defaults.headers.Authorization = `Bearer ${newToken}`;
    }
    return response;
  },
  async (error) => {
    const config = error.config;

    // 网络错误或超时 - 尝试重试
    if (
      (error.code === 'ECONNABORTED' || !error.response) &&
      config &&
      config._retryCount < RETRY_CONFIG.maxRetries &&
      RETRY_CONFIG.retryableMethods.includes(config.method?.toLowerCase())
    ) {
      config._retryCount += 1;
      console.warn(`[API] 请求失败，正在重试 (${config._retryCount}/${RETRY_CONFIG.maxRetries}):`, config.url);
      await delay(RETRY_CONFIG.retryDelay * config._retryCount);
      return api(config);
    }

    // 服务器错误 - 尝试重试
    if (
      error.response &&
      RETRY_CONFIG.retryableStatuses.includes(error.response.status) &&
      config &&
      config._retryCount < RETRY_CONFIG.maxRetries &&
      RETRY_CONFIG.retryableMethods.includes(config.method?.toLowerCase())
    ) {
      config._retryCount += 1;
      console.warn(`[API] 服务器错误 ${error.response.status}，正在重试 (${config._retryCount}/${RETRY_CONFIG.maxRetries}):`, config.url);
      await delay(RETRY_CONFIG.retryDelay * config._retryCount);
      return api(config);
    }

    // [Feature] Silent Refresh Logic with Retry
    const originalRequest = error.config;

    // Detected 401 Unauthorized (Token Expired)
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (originalRequest.url.includes('/auth/login') || originalRequest.url.includes('/auth/refresh-token')) {
        // If login or refresh itself failed, redirect to login
        handleExpiredToken();
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);

      if (refreshToken) {
        // Retry refresh up to 2 times
        const MAX_REFRESH_RETRIES = 2;
        for (let attempt = 1; attempt <= MAX_REFRESH_RETRIES; attempt++) {
          try {
            console.log(`[API] Attempting token refresh (attempt ${attempt}/${MAX_REFRESH_RETRIES})...`);
            const { data } = await axios.post(apiPath('/auth/refresh-token'), { refreshToken });

            if (data.token) {
              console.log('[API] Token refreshed silently');

              // Update Local Storage
              localStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
              if (data.refreshToken) {
                localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken);
              }

              // Update Header and Retry Original Request
              api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
              originalRequest.headers['Authorization'] = `Bearer ${data.token}`;
              return api(originalRequest);
            }
          } catch (refreshError) {
            console.error(`[API] Refresh attempt ${attempt} failed:`, refreshError.message);
            if (attempt < MAX_REFRESH_RETRIES) {
              // Wait before retry
              await delay(1000);
            }
            // Continue to next attempt or fall through
          }
        }
        console.error('[API] All refresh attempts exhausted');
      }
    }

    // Default 401 Handling (Cleanup and Redirect)
    if (error.response?.status === 401) {
      if (!USE_X_PROJECT_LOGIN && (window.location.pathname === publicPath('/login') || window.location.pathname === '/login')) return Promise.reject(error);

      if (!isSessionExpiredAlertShown) {
        isSessionExpiredAlertShown = true;
        console.error('[API] 认证失效 (401), 清除存储并重定向', originalRequest?.url);
        handleExpiredToken();
      }
      return Promise.reject(error);
    }
    return Promise.reject(error);
  }
);

// 认证 API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  updateMe: (data) => api.put('/auth/me', data),
  changePassword: (data) => api.put('/auth/password', data),
  // 菜单顺序（跨设备同步）
  getMenuOrder: () => api.get('/auth/menu-order'),
  saveMenuOrder: (menu_order) => api.put('/auth/menu-order', { menu_order })
};

// 分类 API
export const categoriesAPI = {
  getAll: () => api.get('/categories'),
  getOne: (id) => api.get(`/categories/${id}`),
  create: (data) => api.post('/categories', data),
  update: (id, data) => api.put(`/categories/${id}`, data),
  delete: (id) => api.delete(`/categories/${id}`)
};

// 文档 API
export const documentsAPI = {
  getAll: (params) => api.get('/documents', { params }),
  getOne: (id) => api.get(`/documents/${id}`),
  getRelated: (id, limit = 5) => api.get(`/documents/${id}/related`, { params: { limit } }),
  create: (data) => api.post('/documents', data),
  update: (id, data) => api.put(`/documents/${id}`, data),
  delete: (id) => api.delete(`/documents/${id}`),
  batchDelete: (ids) => api.post('/documents/batch-delete', { ids }),
  clearCategory: (categoryId) => api.post(`/documents/clear-category/${categoryId}`),
  refreshTitles: () => api.post('/documents/refresh-titles'),
  reparse: (id) => api.post(`/documents/${id}/reparse`),
  toggleFavorite: (id) => api.post(`/documents/${id}/favorite`),
  getFavorites: (params) => api.get('/documents/user/favorites', { params }),
  getMyDocs: (params) => api.get('/documents/user/my-docs', { params }),
  getTags: () => api.get('/documents/meta/tags'),
  getStats: () => api.get('/documents/meta/stats')
};

// 任务 API
export const tasksAPI = {
  getUnifiedTasks: (params) => api.get('/tasks/unified', { params }),
  getAll: (params) => api.get('/tasks', { params }),
  getOne: (id) => api.get(`/tasks/${id}`),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  delete: (id) => api.delete(`/tasks/${id}`),
  updateStatus: (id, status) => api.patch(`/tasks/${id}/status`, { status }),
  batchDelete: (ids) => api.post('/tasks/batch-delete', { ids }),
  batchUpdateStatus: (ids, status) => api.post('/tasks/batch-status', { ids, status }),
  // Unified batch operations (new)
  batch: (ids, action, data = {}) => api.post('/tasks/batch', { ids, action, data }),

  // 子任务 API
  createSubtask: (parentId, data) => api.post(`/tasks/${parentId}/subtasks`, data),
  batchDistribute: (parentId, data) => api.post(`/tasks/${parentId}/distribute`, data),

  // 标签管理 API
  getTags: () => api.get('/tasks/tags'),
  createTag: (data) => api.post('/tasks/tags', data),
  addTagToTask: (taskId, tagId) => api.post(`/tasks/${taskId}/tags`, { tagId }),
  removeTagFromTask: (taskId, tagId) => api.delete(`/tasks/${taskId}/tags/${tagId}`),

  // 全生命周期API
  getComments: (id) => api.get(`/tasks/${id}/comments`),
  addComment: (id, content) => api.post(`/tasks/${id}/comments`, { content }),
  getAttachments: (id) => api.get(`/tasks/${id}/attachments`),
  uploadAttachment: (taskId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/tasks/${taskId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  // 领导层看板 API
  getExecutiveOverview: () => api.get('/dashboard/cockpit/global'),
  getDepartmentOverview: ({ deptId } = {}) => api.get(`/dashboard/cockpit/department/${deptId || 'my'}`),
  getRiskRadar: (scope) => api.get('/tasks/risk-radar', { params: { scope } }),

  // 督办中心 API (Executive Supervision)
  getMyAssignedTasks: (params = {}) => api.get('/tasks/my-assigned', { params }),
  getSupervisionStats: () => api.get('/tasks/supervision'),
  urgeTask: (id) => api.post(`/tasks/${id}/urge`),

  deleteAttachment: (id) => api.delete(`/tasks/attachments/${id}`),
  updateProgress: (id, progress, note, files = []) => {
    const formData = new FormData();
    formData.append('progress', progress);
    if (note) formData.append('note', note);
    if (files && files.length > 0) {
      files.forEach(file => formData.append('files', file));
    }
    return api.put(`/tasks/${id}/progress`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  submit: (id, result) => api.post(`/tasks/${id}/submit`, { result }),
  review: (id, approved, comment, score) => api.post(`/tasks/${id}/review`, { approved, comment, score }),
  getLogs: (id) => api.get(`/tasks/${id}/logs`),
  // 进度节点API
  getProgressNodes: (id) => api.get(`/tasks/${id}/progress-nodes`),
  addProgressNode: (id, content) => api.post(`/tasks/${id}/progress-nodes`, { content }),
  // 协作审批API
  getCollaborators: (id) => api.get(`/tasks/${id}/collaborators`),
  addCollaborator: (id, collaborator_id, reason) => api.post(`/tasks/${id}/collaborators`, { collaborator_id, reason }),
  removeCollaborator: (id, collabId) => api.delete(`/tasks/${id}/collaborators/${collabId}`),
  getPendingCollaborations: () => api.get('/tasks/collaborations/pending'),
  approveCollaboration: (collabId, approved, reason) => api.post(`/tasks/collaborations/${collabId}/approve`, { approved, reason }),
  // 任务模板API
  getTemplates: () => api.get('/tasks/templates/list'),
  saveAsTemplate: (data) => api.post('/tasks/templates', data),
  createFromTemplate: (templateId, data) => api.post(`/tasks/from-template/${templateId}`, data),
  deleteTemplate: (id) => api.delete(`/tasks/templates/${id}`),
  // 工时统计API
  getWorkHoursStats: (params) => api.get('/tasks/stats/work-hours', { params }),
  // 获取任务关联的工作流审批
  getWorkflow: (id) => api.get(`/tasks/${id}/workflows`)
};

// 日程 API
export const schedulesAPI = {
  getUnified: (params) => api.get('/schedules/unified', { params }),
  getAll: (params) => api.get('/schedules', { params }),
  getToday: () => api.get('/schedules/today'),
  getOne: (id) => api.get(`/schedules/${id}`),
  create: (data) => api.post('/schedules', data),
  update: (id, data) => api.put(`/schedules/${id}`, data),
  delete: (id) => api.delete(`/schedules/${id}`)
};

// 通知中心 API
export const notificationsAPI = {
  getAll: () => api.get('/dashboard/notifications')
};

// 公告 API
export const announcementsAPI = {
  getAll: (params) => api.get('/announcements', { params }),
  getOne: (id) => api.get(`/announcements/${id}`),
  create: (data) => api.post('/announcements', data),
  update: (id, data) => api.put(`/announcements/${id}`, data),
  delete: (id) => api.delete(`/announcements/${id}`),
  markRead: (id) => api.post(`/announcements/${id}/read`),
  markAllRead: () => api.post('/announcements/read-all'),
  getReaders: (id) => api.get(`/announcements/${id}/readers`)
};

// 工作流 API
export const workflowAPI = {
  getTemplates: () => api.get('/workflow/templates'),
  getTemplate: (id) => api.get(`/workflow/templates/${id}`),
  updateTemplate: (id, data) => api.put(`/workflow/templates/${id}`, data),
  getAll: (params) => api.get('/workflow', { params }),
  getPending: (params) => api.get('/workflow/pending', { params }), // This route is custom, at root of router
  getMy: (params) => api.get('/workflow/my', { params }), // This route is custom, at root of router
  getOne: (id) => api.get(`/workflow/requests/${id}`),
  create: (data) => api.post('/workflow/requests', data),
  approve: (id, data) => api.post(`/workflow/requests/${id}/approve`, data),
  reject: (id, data) => api.post(`/workflow/requests/${id}/reject`, data),
  revoke: (id) => api.post(`/workflow/requests/${id}/revoke`),
  delete: (id) => api.delete(`/workflow/requests/${id}`),
  // Phase 7: Urgency
  urge: (id) => api.post(`/workflow/requests/${id}/urge`),
  // Enterprise: Rollback & Add-Sign
  rollback: (id, data) => api.post(`/workflow/requests/${id}/rollback`, data),
  addSign: (id, data) => api.post(`/workflow/requests/${id}/add-sign`, data),
  transfer: (id, data) => api.post(`/workflow/requests/${id}/transfer`, data),
  // Withdraw (撤回申请)
  withdraw: (id, data) => api.post(`/workflow/requests/${id}/withdraw`, data),
  // Phase 4: Workflow Home
  getHome: () => api.get('/workflow/home'),
  // Phase 7: Batch & Versioning
  batchAction: (data) => api.post('/workflow/requests/batch-action', data),
  getVersions: (id) => api.get(`/workflow/requests/${id}/versions`),
  // Phase 7: Proxy & Stats
  getProxies: () => api.get('/workflow/proxies'),
  createProxy: (data) => api.post('/workflow/proxies', data),
  deleteProxy: (id) => api.delete(`/workflow/proxies/${id}`),
  getPerformanceStats: () => api.get('/workflow/stats/performance'),
  getUserLoadStats: () => api.get('/workflow/stats/user-load')
};

// 组织架构 API
export const organizationAPI = {
  getTree: () => api.get('/organization/tree'),
  getDepartments: () => api.get('/organization/departments'),
  getEmployees: (params) => api.get('/organization/employees', { params }),
  getAllUsers: () => api.get('/organization/users'), // 获取所有用户（无分页，用于下拉选择）
  getRoles: () => api.get('/organization/roles'),
  createDepartment: (data) => api.post('/organization/departments', data),
  updateDepartment: (id, data) => api.put(`/organization/departments/${id}`, data),
  deleteDepartment: (id) => api.delete(`/organization/departments/${id}`),
  updateEmployee: (id, data) => api.put(`/organization/employees/${id}`, data)
};

// 设备管理 API
export const equipmentAPI = {
  // 分类管理
  getCategories: () => api.get('/equipment/categories'),
  createCategory: (data) => api.post('/equipment/categories', data),
  updateCategory: (id, data) => api.put(`/equipment/categories/${id}`, data),
  deleteCategory: (id) => api.delete(`/equipment/categories/${id}`),
  // 状态管理
  getStatus: () => api.get('/equipment/status'),
  createStatus: (data) => api.post('/equipment/status', data),
  updateStatus: (id, data) => api.put(`/equipment/status/${id}`, data),
  deleteStatus: (id) => api.delete(`/equipment/status/${id}`),
  // 设备管理
  getAll: (params) => api.get('/equipment', { params }),
  getOne: (id) => api.get(`/equipment/${id}`),
  getPublic: (code) => api.get(`/equipment/public/${code}`),
  create: (data) => api.post('/equipment', data),
  update: (id, data) => api.put(`/equipment/${id}`, data),
  delete: (id) => api.delete(`/equipment/${id}`),
  // 维护管理
  getMaintenance: (id) => api.get(`/equipment/${id}/maintenance`),
  createMaintenance: (id, data) => api.post(`/equipment/${id}/maintenance`, data),
  updateMaintenance: (id, data) => api.put(`/equipment/maintenance/${id}`, data),
  // 借用管理
  getBorrow: (id) => api.get(`/equipment/${id}/borrow`),
  createBorrow: (id, data) => api.post(`/equipment/${id}/borrow`, data),
  returnBorrow: (id, data) => api.post(`/equipment/borrow/${id}/return`, data),
  // 报废管理
  getScrap: (id) => api.get(`/equipment/${id}/scrap`),
  createScrap: (id, data) => api.post(`/equipment/${id}/scrap`, data),
  approveScrap: (id, data) => api.post(`/equipment/scrap/${id}/approve`, data),
  // 统计分析
  getStats: () => api.get('/equipment/stats/overview')
};

// 文件上传 API
export const uploadAPI = {
  uploadFile: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  fetchUrl: (url) => api.post('/upload/fetch-url', { url }),
  uploadMultiple: (files) => {
    const formData = new FormData();
    files.forEach(f => formData.append('files', f));
    return api.post('/upload/multiple', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  // 文档上传并解析（PDF/Word/Excel等）- 支持进度回调
  uploadDocument: (file, onProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 300000, // 5分钟超时
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      }
    });
  },
  // 批量文档上传并直接创建 - 支持进度回调
  uploadDocumentsBatch: (files, categoryId, onProgress) => {
    const formData = new FormData();
    files.forEach(f => formData.append('files', f));
    if (categoryId) formData.append('category_id', categoryId);
    return api.post('/documents/upload-batch', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 600000, // 10分钟超时（批量上传需要更长时间）
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      }
    });
  },
  getSupportedTypes: () => api.get('/documents/supported-types')
};

// 邮件 API
export const emailAPI = {
  // 系统配置（管理员）
  getSettings: () => api.get('/email/settings'),
  saveSettings: (data) => api.post('/email/settings', data),
  // 用户账户配置
  getAccount: () => api.get('/email/account'),
  saveAccount: (data) => api.post('/email/account', data),
  testConnection: (data) => api.post('/email/test-connection', data),
  // 邮件收取
  getInbox: (params) => api.get('/email/inbox', { params }),
  getMessage: (uid, folder = 'INBOX') => api.get(`/email/message/${uid}`, { params: { folder } }),
  getFolders: () => api.get('/email/folders'),
  // 邮件发送
  send: (data) => api.post('/email/send', data),
  // 草稿与搜索
  getDrafts: () => api.get('/email/drafts'),
  saveDraft: (data) => api.post('/email/drafts', data),
  deleteDraft: (id) => api.delete(`/email/drafts/${id}`),
  search: (q) => api.get('/email/search', { params: { q } })
};

export const projectsAPI = {
  // 统计
  getStats: () => api.get('/projects/stats'),
  // 项目 CRUD
  getAll: (params) => api.get('/projects', { params }),
  getOne: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
  // 成员管理
  getMembers: (id) => api.get(`/projects/${id}/members`),
  addMember: (id, data) => api.post(`/projects/${id}/members`, data),
  removeMember: (id, memberId) => api.delete(`/projects/${id}/members/${memberId}`),
  updateMemberOrder: (id, memberIds) => api.put(`/projects/${id}/members/order`, { memberIds }),
  // 任务管理
  getTasks: (id, params) => api.get(`/projects/${id}/tasks`, { params }),
  createTask: (id, data) => api.post(`/projects/${id}/tasks`, data),
  updateTask: (taskId, data) => api.put(`/projects/tasks/${taskId}`, data),
  deleteTask: (taskId) => api.delete(`/projects/tasks/${taskId}`),
  // 里程碑管理
  getMilestones: (id) => api.get(`/projects/${id}/milestones`),
  createMilestone: (id, data) => api.post(`/projects/${id}/milestones`, data),
  updateMilestone: (milestoneId, data) => api.put(`/projects/milestones/${milestoneId}`, data),
  deleteMilestone: (milestoneId) => api.delete(`/projects/milestones/${milestoneId}`),
  // 文档管理
  getDocuments: (id) => api.get(`/projects/${id}/documents`),
  uploadDocument: (id, data) => api.post(`/projects/${id}/documents`, data),
  deleteDocument: (docId) => api.delete(`/projects/documents/${docId}`),
  // 风险管理
  getRisks: (id) => api.get(`/projects/${id}/risks`),
  createRisk: (id, data) => api.post(`/projects/${id}/risks`, data),
  updateRisk: (riskId, data) => api.put(`/projects/risks/${riskId}`, data),
  // 成本管理
  getCosts: (id) => api.get(`/projects/${id}/costs`),
  addCost: (id, data) => api.post(`/projects/${id}/costs`, data),
  // 活动日志
  getActivities: (id, limit) => api.get(`/projects/${id}/activities`, { params: { limit } }),
  // 变更管理
  getChanges: (id) => api.get(`/projects/${id}/changes`),
  createChange: (id, data) => api.post(`/projects/${id}/changes`, data),
  approveChange: (changeId, data) => api.put(`/projects/changes/${changeId}/approve`, data),
  // 评论管理
  getComments: (id, params) => api.get(`/projects/${id}/comments`, { params }),
  addComment: (id, data) => api.post(`/projects/${id}/comments`, data),
  deleteComment: (commentId) => api.delete(`/projects/comments/${commentId}`),
  // 绩效评估
  getPerformance: (id) => api.get(`/projects/${id}/performance`),
  // 验收交付
  acceptance: (id, data) => api.post(`/projects/${id}/acceptance`, data)
};

// 人事管理 API
export const hrAPI = {
  // 员工档案
  getEmployees: (params) => api.get('/hr/employees', { params }),
  getEmployee: (id) => api.get(`/hr/employees/${id}`),
  updateEmployee: (id, data) => api.put(`/hr/employees/${id}`, data),
  // 考勤管理
  getAttendance: (params) => api.get('/hr/attendance', { params }),
  checkIn: (type) => api.post('/hr/attendance/check', { type }),
  getAttendanceStats: (params) => api.get('/hr/attendance/stats', { params }),
  // 绩效考核
  getPerformance: (params) => api.get('/hr/performance', { params }),
  createPerformance: (data) => api.post('/hr/performance', data),
  // 培训管理
  getTrainings: (params) => api.get('/hr/trainings', { params }),
  getTraining: (id) => api.get(`/hr/trainings/${id}`),
  createTraining: (data) => api.post('/hr/trainings', data),
  updateTraining: (id, data) => api.put(`/hr/trainings/${id}`, data),
  deleteTraining: (id) => api.delete(`/hr/trainings/${id}`),
  enrollTraining: (id) => api.post(`/hr/trainings/${id}/enroll`),
  // AI分析
  getTurnoverRisk: () => api.get('/hr/ai/turnover-risk')
};

// 招聘管理 API（简历管理）
export const recruitmentAPI = {
  // 获取简历申请列表
  getApplications: (params) => api.get('/hr/applications', { params }),
  // 获取简历申请统计
  getStats: () => api.get('/hr/applications/stats'),
  // 获取单个简历详情
  getApplicationDetail: (id) => api.get(`/hr/applications/${id}`),
  // 更新简历状态
  updateStatus: (id, status, notes) => api.put(`/hr/applications/${id}/status`, { status, notes }),
  // 安排面试
  scheduleInterview: (id, data) => api.put(`/hr/applications/${id}/interview`, data),
  // 获取招聘职位列表（来自信息公示）
  getJobPositions: () => api.get('/hr/job-positions'),

  // === 兼容旧接口（逐步废弃）===
  getJobs: () => api.get('/hr/job-positions').then(res => ({ data: { data: res.data?.data || [] } })),
  getCandidates: () => api.get('/hr/applications').then(res => ({
    data: { data: res.data?.data?.data || [] }
  })),
  getAnalysis: () => Promise.resolve({ data: { data: null } })
};

// 官网简历投递 API（公众端，无需登录）
export const jobApplyAPI = {
  // 投递简历
  submit: (data) => api.post('/website/apply-job', data)
};

// AI 助手 API
export const aiAPI = {
  // 流式聊天 (options: { conversationId, userLocation })
  chat: (message, history = [], options = {}) => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    return fetch(apiPath('/ai/chat'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        message,
        history,
        conversationId: options.conversationId || null,
        userLocation: options.userLocation || null
      })
    });
  },
  // 同步聊天（非流式）
  chatSync: (message, history = []) => api.post('/ai/chat/sync', { message, history }),
  // 获取模型信息
  getModel: () => api.get('/ai/model'),
  // 健康检查
  health: () => api.get('/ai/health'),
  // 对话管理
  getConversations: () => api.get('/ai/conversations'),
  createConversation: (title) => api.post('/ai/conversations', { title }),
  getConversation: (id) => api.get(`/ai/conversations/${id}`),
  updateConversation: (id, title) => api.put(`/ai/conversations/${id}`, { title }),
  deleteConversation: (id) => api.delete(`/ai/conversations/${id}`),
  deleteAllConversations: () => api.delete('/ai/conversations'),
  saveMessages: (id, messages) => api.post(`/ai/conversations/${id}/messages`, { messages }),
  // 提示词模板
  getPrompts: () => api.get('/ai/prompts'),
  // RAG 增强
  ragIndex: () => api.post('/ai/rag/index', {}, { timeout: 300000 }),  // 5分钟超时
  ragStatus: () => api.get('/ai/rag/status'),
  ragSearch: (query, topK = 5) => api.post('/ai/rag/search', { query, topK })
};

// 官网管理 API
export const websiteAPI = {
  // Pages
  getPage: (slug) => api.get(`/website/pages/${slug}`),
  savePage: (slug, data) => api.put(`/website/admin/pages/${slug}`, data),

  // Banners
  getBanners: (admin = false) => api.get(admin ? '/website/admin/banners' : '/website/banners'),
  createBanner: (data) => api.post('/website/admin/banners', data),
  updateBanner: (id, data) => api.put(`/website/admin/banners/${id}`, data),
  deleteBanner: (id) => api.delete(`/website/admin/banners/${id}`),
  // News (Admin with pagination)
  getNews: (params) => api.get('/website/news', { params }), // Public with search/filter
  getNewsDetail: (id) => api.get(`/website/news/${id}`),
  getHotNews: (limit = 5) => api.get('/website/news-hot', { params: { limit } }),
  getAdminNews: (params) => api.get('/website/admin/news', { params }), // Admin list with pagination
  createNews: (data) => api.post('/website/admin/news', data),
  updateNews: (id, data) => api.put(`/website/admin/news/${id}`, data),
  deleteNews: (id) => api.delete(`/website/admin/news/${id}`),
  batchDeleteNews: (ids) => api.post('/website/admin/news/batch-delete', { ids }),
  // Disclosures (Admin with pagination)
  getDisclosures: (params) => api.get('/website/disclosures', { params }), // Public
  getDisclosureDetail: (id) => api.get(`/website/disclosures/${id}`),
  getAdminDisclosures: (params) => api.get('/website/admin/disclosures', { params }), // With pagination
  createDisclosure: (data) => api.post('/website/admin/disclosures', data),
  updateDisclosure: (id, data) => api.put(`/website/admin/disclosures/${id}`, data),
  deleteDisclosure: (id) => api.delete(`/website/admin/disclosures/${id}`),
  batchDeleteDisclosures: (ids) => api.post('/website/admin/disclosures/batch-delete', { ids }),

  // Messages
  submitMessage: (data) => api.post(`/website/messages`, data),
  getAdminMessages: () => api.get(`/website/admin/messages`),
  updateMessageStatus: (id, status) => api.put(`/website/admin/messages/${id}/status`, { status }),
  deleteMessage: (id) => api.delete(`/website/admin/messages/${id}`),

  // 企业级增强API
  // 操作日志
  getLogs: (params) => api.get('/website/admin/logs', { params }),

  // 批量状态更新
  batchUpdateNewsStatus: (ids, isPublished) => api.post('/website/admin/news/batch-status', { ids, is_published: isPublished }),
  batchUpdateDisclosureStatus: (ids, status) => api.post('/website/admin/disclosures/batch-status', { ids, status }),

  // 排序
  updateBannerSort: (orders) => api.post('/website/admin/banners/sort', { orders }),

  // Projects
  getProjects: (params) => api.get('/website/projects', { params }),
  createProject: (data) => api.post('/website/admin/projects', data),
  updateProject: (id, data) => api.put(`/website/admin/projects/${id}`, data),
  deleteProject: (id) => api.delete(`/website/admin/projects/${id}`),
};


export default api;
