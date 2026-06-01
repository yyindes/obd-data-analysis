/**
 * 数据库适配器
 * 统一使用 PostgreSQL 数据库
 * 
 * 环境变量:
 * - DATABASE_URL: PostgreSQL连接字符串
 */

const DB_TYPE = 'postgres';

const db = require('./database-pg');
console.log('📦 使用 PostgreSQL 数据库');



/**
 * 统一的查询接口
 */
async function query(sql, params = []) {
  return await db.query(sql, params);
}

/**
 * 统一的单条查询接口
 */
async function queryOne(sql, params = []) {
  return await db.queryOne(sql, params);
}

/**
 * 统一的执行接口
 */
async function run(sql, params = []) {
  return await db.run(sql, params);
}

module.exports = {
  initDatabase: db.initDatabase,
  getDatabase: db.getDatabase,
  getPool: db.getPool,
  saveDatabase: db.saveDatabase,
  query,
  queryOne,
  queryOne,
  run,
  closeDatabase: db.closeDatabase,
  transaction: db.transaction,
  healthCheck: db.healthCheck,
  isPostgres: DB_TYPE === 'postgres',
  dbType: DB_TYPE,
  // 直接导出原始模块方法用于特殊场景
  raw: db
};
