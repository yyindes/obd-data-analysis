/**
 * PostgreSQL 数据库连接层
 * 使用 pg 库连接 PostgreSQL + pgvector
 * 增强：自动重连机制和连接池健康检查
 */

const { Pool } = require('pg');

// 数据库连接池
let pool = null;
let isReconnecting = false;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 10;
const RECONNECT_INTERVAL = 5000; // 5秒

/**
 * 初始化PostgreSQL数据库连接
 */
async function initDatabase() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL 环境变量未设置');
  }

  pool = new Pool({
    connectionString,
    max: 20,                    // 最大连接数
    idleTimeoutMillis: 30000,   // 空闲连接超时
    connectionTimeoutMillis: 5000, // 连接超时
  });

  // ============================================
  // 连接池错误处理 - 防止连接断开导致进程崩溃
  // ============================================
  pool.on('error', (err, client) => {
    console.error('❌ [PostgreSQL] 连接池发生错误:', err.message);
    // 不让错误传播导致进程崩溃
    handleConnectionError();
  });

  pool.on('connect', (client) => {
    reconnectAttempts = 0; // 重置重连计数
  });

  // 测试连接
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    console.log('✅ PostgreSQL数据库连接成功');
  } catch (error) {
    console.error('❌ PostgreSQL数据库连接失败:', error.message);
    throw error;
  }

  return pool;
}

/**
 * 处理连接错误，尝试重连
 */
async function handleConnectionError() {
  if (isReconnecting) return;

  if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
    console.error('❌ [PostgreSQL] 重连次数已达上限，停止重连');
    return;
  }

  isReconnecting = true;
  reconnectAttempts++;

  console.log(`🔄 [PostgreSQL] 尝试重连... (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);

  setTimeout(async () => {
    try {
      // 尝试简单查询测试连接
      const client = await pool.connect();
      await client.query('SELECT 1');
      client.release();
      console.log('✅ [PostgreSQL] 重连成功');
      reconnectAttempts = 0;
    } catch (err) {
      console.error('❌ [PostgreSQL] 重连失败:', err.message);
    } finally {
      isReconnecting = false;
    }
  }, RECONNECT_INTERVAL);
}

/**
 * 获取数据库连接池
 */
function getDatabase() {
  return pool;
}

/**
 * 获取连接池（用于健康检查）
 */
function getPool() {
  return pool;
}



/**
 * 执行查询，返回所有结果
 * @param {string} sql - SQL语句
 * @param {Array} params - 参数数组
 * @returns {Array} 查询结果
 */
async function query(sql, params = []) {
  if (!pool) {
    console.warn('⚠️ Database query attempted before initialization');
    return [];
  }
  try {
    const result = await pool.query(sql, params);
    return result.rows;
  } catch (error) {
    // 连接错误，触发重连
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === '57P01') {
      console.error('❌ [PostgreSQL] 连接错误，触发重连:', error.message);
      handleConnectionError();
      return [];
    }
    // 对于表不存在错误 (42P01)，只记录警告，不抛出异常导致服务崩溃
    if (error.code === '42P01') {
      console.warn('⚠️ Table does not exist:', error.message);
      return [];
    }
    console.error('Query error:', sql, error.message);
    throw error;
  }
}

/**
 * 执行查询，返回单条结果
 * @param {string} sql - SQL语句
 * @param {Array} params - 参数数组
 * @returns {Object|null} 单条结果或null
 */
async function queryOne(sql, params = []) {
  const results = await query(sql, params);
  return results[0] || null;
}

/**
 * 执行更新/插入/删除操作
 * @param {string} sql - SQL语句
 * @param {Array} params - 参数数组
 * @returns {number} 影响的行数
 */
async function run(sql, params = []) {
  if (!pool) {
    console.warn('⚠️ Database run attempted before initialization');
    return 0;
  }
  try {
    const result = await pool.query(sql, params);
    return result.rowCount;
  } catch (error) {
    // 连接错误，触发重连
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === '57P01') {
      console.error('❌ [PostgreSQL] 连接错误，触发重连:', error.message);
      handleConnectionError();
      return 0;
    }
    // 对于表不存在错误 (42P01)，只记录警告，不抛出异常导致服务崩溃
    if (error.code === '42P01') {
      console.warn('⚠️ Table does not exist:', error.message);
      return 0;
    }
    console.error('Run error:', sql, error.message);
    throw error;
  }
}

/**
 * 保存数据库（PostgreSQL无需此操作，保留接口兼容）
 */
function saveDatabase() {
  // PostgreSQL自动保存，无需操作
}

/**
 * 关闭数据库连接
 */
async function closeDatabase() {
  if (pool) {
    await pool.end();
    pool = null;
    console.log('PostgreSQL连接池已关闭');
  }
}

/**
 * 执行事务
 * @param {Function} callback - 事务回调函数，接收client参数
 */
async function transaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * 健康检查
 */
async function healthCheck() {
  if (!pool) return false;
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = {
  initDatabase,
  getDatabase,
  getPool,
  saveDatabase,
  query,
  queryOne,
  run,
  closeDatabase,
  transaction,
  healthCheck
};
