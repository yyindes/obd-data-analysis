/**
 * 系统配置服务
 * 动态读取数据库中的系统配置
 */

const { queryOne, query } = require('../db');

// 配置缓存
let configCache = {};
let lastFetch = 0;
const CACHE_TTL = 60 * 1000; // 1分钟缓存

/**
 * 刷新配置缓存
 */
async function refreshCache() {
  try {
    const configs = await query('SELECT key, value FROM system_config');
    configCache = configs.reduce((acc, c) => {
      acc[c.key] = c.value;
      return acc;
    }, {});
    lastFetch = Date.now();
  } catch (error) {
    console.error('Failed to refresh system config cache:', error.message);
  }
}

/**
 * 获取单个配置值
 * @param {string} key - 配置键
 * @param {any} defaultValue - 默认值
 * @returns {Promise<string>}
 */
async function getConfig(key, defaultValue = null) {
  // 检查缓存是否过期
  if (Date.now() - lastFetch > CACHE_TTL) {
    await refreshCache();
  }

  // 返回缓存值或默认值
  return configCache[key] ?? defaultValue;
}

/**
 * 获取所有配置
 * @returns {Promise<object>}
 */
async function getAllConfigs() {
  if (Date.now() - lastFetch > CACHE_TTL) {
    await refreshCache();
  }
  return { ...configCache };
}

/**
 * 获取数值类型配置
 */
async function getNumber(key, defaultValue = 0) {
  const value = await getConfig(key, defaultValue);
  return parseInt(value) || defaultValue;
}

/**
 * 获取布尔类型配置
 */
async function getBoolean(key, defaultValue = false) {
  const value = await getConfig(key, null);
  if (value === null) return defaultValue;
  return value === 'true' || value === '1';
}

/**
 * 清除配置缓存（配置更新后调用）
 */
function clearCache() {
  configCache = {};
  lastFetch = 0;
}

// 常用配置快捷方法
const configs = {
  // 上传配置
  getMaxUploadSize: () => getNumber('max_upload_size', 50 * 1024 * 1024), // 默认 50MB

  // 安全配置
  getSessionTimeout: () => getNumber('session_timeout', 7 * 24 * 3600), // 默认 7天(秒)
  isRegistrationEnabled: () => getBoolean('enable_registration', true),

  // 基本配置
  getCompanyName: () => getConfig('company_name', 'AI智能体'),
  getSystemName: () => getConfig('system_name', 'AI智能体'),
  getSystemLogo: () => getConfig('system_logo', '/logo.png'),

  // AI配置
  getAiModel: () => getConfig('ai_model', 'qwen2.5:14b'),

  // 菜单配置
  getHiddenMenus: async () => {
    const value = await getConfig('hidden_menus', '[]');
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
};

module.exports = {
  getConfig,
  getAllConfigs,
  getNumber,
  getBoolean,
  clearCache,
  ...configs
};
