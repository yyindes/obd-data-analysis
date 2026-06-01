/**
 * Redis 缓存服务
 * 用于缓存热点数据，提升响应速度
 */

let Redis;
let redisAvailable = false;

try {
  Redis = require('ioredis');
  redisAvailable = true;
} catch (e) {
  console.log('⚠️ ioredis 不可用，缓存功能禁用');
}

const REDIS_HOST = process.env.REDIS_HOST || 'localhost';
const REDIS_PORT = parseInt(process.env.REDIS_PORT) || 6379;

let client = null;

// 默认缓存时间（秒）
const DEFAULT_TTL = {
  short: 60,        // 1分钟
  medium: 300,      // 5分钟
  long: 3600,       // 1小时
  day: 86400        // 1天
};

/**
 * 初始化Redis连接
 */
async function initCache() {
  if (!redisAvailable) {
    console.log('⚠️ 跳过Redis初始化 (ioredis 不可用)');
    return false;
  }

  try {
    client = new Redis({
      host: REDIS_HOST,
      port: REDIS_PORT,
      maxRetriesPerRequest: 3,
      retryDelayOnFailover: 100,
      lazyConnect: true
    });

    await client.connect();
    console.log('✅ Redis缓存连接成功');
    return true;
  } catch (error) {
    console.log('⚠️ Redis缓存未连接，将跳过缓存:', error.message);
    client = null;
    return false;
  }
}

/**
 * 获取缓存
 * @param {string} key - 缓存键
 * @returns {any} 缓存值或null
 */
async function get(key) {
  if (!client) return null;

  try {
    const value = await client.get(key);
    if (value) {
      return JSON.parse(value);
    }
    return null;
  } catch (error) {
    console.error('Cache get error:', error.message);
    return null;
  }
}

/**
 * 设置缓存
 * @param {string} key - 缓存键
 * @param {any} value - 缓存值
 * @param {number} ttl - 过期时间（秒），默认5分钟
 */
async function set(key, value, ttl = DEFAULT_TTL.medium) {
  if (!client) return false;

  try {
    await client.setex(key, ttl, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error('Cache set error:', error.message);
    return false;
  }
}

/**
 * 删除缓存
 * @param {string} key - 缓存键
 */
async function del(key) {
  if (!client) return false;

  try {
    await client.del(key);
    return true;
  } catch (error) {
    console.error('Cache del error:', error.message);
    return false;
  }
}

/**
 * 批量删除缓存（按模式）
 * @param {string} pattern - 键模式（如 "user:*"）
 */
async function delPattern(pattern) {
  if (!client) return false;

  try {
    const keys = await client.keys(pattern);
    if (keys.length > 0) {
      await client.del(...keys);
    }
    return true;
  } catch (error) {
    console.error('Cache delPattern error:', error.message);
    return false;
  }
}

/**
 * 缓存包装器 - 自动缓存函数结果
 * @param {string} key - 缓存键
 * @param {Function} fn - 获取数据的函数
 * @param {number} ttl - 过期时间（秒）
 */
async function cached(key, fn, ttl = DEFAULT_TTL.medium) {
  // 尝试从缓存获取
  const cachedValue = await get(key);
  if (cachedValue !== null) {
    return cachedValue;
  }

  // 执行函数获取数据
  const value = await fn();

  // 存入缓存
  await set(key, value, ttl);

  return value;
}

/**
 * 缓存键生成器
 */
const keys = {
  // ============================================
  // 用户与权限
  // ============================================
  user: (id) => `user:${id}`,
  userPermissions: (id) => `user:${id}:permissions`,
  userList: (page) => `users:list:${page || 1}`,

  // ============================================
  // 知识库 / 文档
  // ============================================
  document: (id) => `doc:${id}`,
  documentList: (page, limit) => `docs:list:${page}:${limit}`,
  documentSearch: (query) => `docs:search:${Buffer.from(query).toString('base64')}`,
  categories: () => 'categories:all',
  categoryDocs: (id) => `category:${id}:docs`,

  // ============================================
  // 仪表盘
  // ============================================
  dashboardStats: (userId) => `dashboard:${userId}`,
  dashboardGlobal: () => 'dashboard:global',

  // ============================================
  // RAG / AI
  // ============================================
  ragIndexStatus: () => 'rag:status',
  ragSearchResult: (query) => `rag:search:${Buffer.from(query).toString('base64')}`,
  aiConversation: (id) => `ai:conversation:${id}`,

  // ============================================
  // 协同办公模块
  // ============================================
  // 任务
  taskList: (userId, status) => `tasks:list:${userId || 'all'}:${status || 'all'}`,
  taskDetail: (id) => `task:${id}`,

  // 流程
  workflowList: (userId, status) => `workflow:list:${userId || 'all'}:${status || 'all'}`,
  workflowDetail: (id) => `workflow:${id}`,

  // 公告
  announcementList: (page) => `announcements:list:${page || 1}`,
  announcementDetail: (id) => `announcement:${id}`,

  // 日程
  scheduleList: (userId, month) => `schedules:${userId}:${month || 'current'}`,

  // 项目
  projectList: (page) => `projects:list:${page || 1}`,
  projectDetail: (id) => `project:${id}`,

  // 设备
  equipmentList: (page) => `equipment:list:${page || 1}`,
  equipmentDetail: (id) => `equipment:${id}`,

  // ============================================
  // HR 人事模块
  // ============================================
  employeeList: (dept) => `hr:employees:${dept || 'all'}`,
  employeeDetail: (id) => `hr:employee:${id}`,
  attendanceList: (month) => `hr:attendance:${month || 'current'}`,
  performanceList: (period) => `hr:performance:${period || 'current'}`,
  trainingList: (page) => `hr:training:${page || 1}`,
  recruitmentList: (status) => `hr:recruitment:${status || 'all'}`,

  // ============================================
  // 党建模块
  // ============================================
  partyMemberList: (page) => `party:members:${page || 1}`,
  partyActivityList: (page) => `party:activities:${page || 1}`,
  partyNewsList: (page) => `party:news:${page || 1}`,

  // ============================================
  // 财务模块
  // ============================================
  expenseList: (userId, month) => `finance:expense:${userId || 'all'}:${month || 'current'}`,
  budgetList: (year) => `finance:budget:${year || 'current'}`,
  assetList: (page) => `finance:assets:${page || 1}`,

  // ============================================
  // 行政模块
  // ============================================
  meetingList: (date) => `admin:meetings:${date || 'today'}`,
  vehicleList: () => 'admin:vehicles',
  supplyList: (page) => `admin:supplies:${page || 1}`,
  visitorList: (date) => `admin:visitors:${date || 'today'}`,

  // ============================================
  // 官网模块
  // ============================================
  newsList: (category, page) => `website:news:list:${category || 'all'}:${page || 1}`,
  newsDetail: (id) => `website:news:${id}`,
  newsHot: () => 'website:news:hot',
  banners: () => 'website:banners:active',
  disclosureList: (type, page) => `website:disclosure:list:${type || 'all'}:${page || 1}`,
  disclosureDetail: (id) => `website:disclosure:${id}`,
  page: (slug) => `website:page:${slug}`,
  homeData: () => 'website:home:aggregate'
};

/**
 * 缓存失效策略
 */
const invalidate = {
  // ============================================
  // 用户与权限
  // ============================================
  user: async (id) => {
    await del(keys.user(id));
    await del(keys.userPermissions(id));
    await delPattern('users:list:*');
  },

  // ============================================
  // 知识库 / 文档
  // ============================================
  document: async (id) => {
    await del(keys.document(id));
    await delPattern('docs:list:*');
    await delPattern('docs:search:*');
    await del(keys.ragIndexStatus());
  },
  category: async (id) => {
    await del(keys.categories());
    if (id) await del(keys.categoryDocs(id));
  },

  // ============================================
  // 仪表盘
  // ============================================
  dashboard: async (userId) => {
    await del(keys.dashboardStats(userId));
    await del(keys.dashboardGlobal());
  },

  // ============================================
  // 协同办公模块
  // ============================================
  task: async (id, userId) => {
    if (id) await del(keys.taskDetail(id));
    await delPattern('tasks:list:*');
    if (userId) await del(keys.dashboardStats(userId));
  },
  workflow: async (id) => {
    if (id) await del(keys.workflowDetail(id));
    await delPattern('workflow:list:*');
  },
  announcement: async (id) => {
    if (id) await del(keys.announcementDetail(id));
    await delPattern('announcements:list:*');
  },
  schedule: async (userId) => {
    await delPattern(`schedules:${userId}:*`);
  },
  project: async (id) => {
    if (id) await del(keys.projectDetail(id));
    await delPattern('projects:list:*');
  },
  equipment: async (id) => {
    if (id) await del(keys.equipmentDetail(id));
    await delPattern('equipment:list:*');
  },

  // ============================================
  // HR 人事模块
  // ============================================
  employee: async (id) => {
    if (id) await del(keys.employeeDetail(id));
    await delPattern('hr:employees:*');
  },
  attendance: async () => {
    await delPattern('hr:attendance:*');
  },
  performance: async () => {
    await delPattern('hr:performance:*');
  },
  training: async () => {
    await delPattern('hr:training:*');
  },
  recruitment: async () => {
    await delPattern('hr:recruitment:*');
  },

  // ============================================
  // 党建模块
  // ============================================
  partyMember: async () => {
    await delPattern('party:members:*');
  },
  partyActivity: async () => {
    await delPattern('party:activities:*');
  },
  partyNews: async () => {
    await delPattern('party:news:*');
  },

  // ============================================
  // 财务模块
  // ============================================
  expense: async (userId) => {
    await delPattern(`finance:expense:${userId || '*'}:*`);
  },
  budget: async () => {
    await delPattern('finance:budget:*');
  },
  asset: async () => {
    await delPattern('finance:assets:*');
  },

  // ============================================
  // 行政模块
  // ============================================
  meeting: async () => {
    await delPattern('admin:meetings:*');
  },
  vehicle: async () => {
    await del(keys.vehicleList());
  },
  supply: async () => {
    await delPattern('admin:supplies:*');
  },
  visitor: async () => {
    await delPattern('admin:visitors:*');
  },

  // ============================================
  // 官网模块
  // ============================================
  news: async (id) => {
    if (id) await del(keys.newsDetail(id));
    await delPattern('website:news:list:*');
    await del(keys.newsHot());
    await del(keys.homeData());
  },
  banners: async () => {
    await del(keys.banners());
    await del(keys.homeData());
  },
  disclosure: async (id) => {
    if (id) await del(keys.disclosureDetail(id));
    await delPattern('website:disclosure:list:*');
    await del(keys.homeData());
  },
  page: async (slug) => {
    await del(keys.page(slug));
  }
};

/**
 * 获取缓存统计信息
 */
async function getStats() {
  if (!client) return { connected: false };

  try {
    const info = await client.info('stats');
    const dbSize = await client.dbsize();

    return {
      connected: true,
      dbSize,
      info: info.split('\r\n').reduce((acc, line) => {
        const [key, value] = line.split(':');
        if (key && value) acc[key] = value;
        return acc;
      }, {})
    };
  } catch (error) {
    return { connected: false, error: error.message };
  }
}

/**
 * 清空所有缓存
 */
async function flushAll() {
  if (!client) return false;

  try {
    await client.flushdb();
    console.log('✅ 缓存已清空');
    return true;
  } catch (error) {
    console.error('Cache flush error:', error.message);
    return false;
  }
}

/**
 * 关闭连接
 */
async function close() {
  if (client) {
    await client.quit();
    client = null;
  }
}

module.exports = {
  initCache,
  get,
  set,
  del,
  delPattern,
  cached,
  keys,
  invalidate,
  getStats,
  flushAll,
  close,
  DEFAULT_TTL,
  isConnected: () => client !== null
};
