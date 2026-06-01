/**
 * SQL 兼容辅助函数
 * 处理 PostgreSQL 和 SQLite 之间的语法差异
 */

const { isPostgres } = require('../../../db');

// 日期转换（PostgreSQL用::date，SQLite用date()）
const dateColumn = (col) => isPostgres ? `${col}::date` : `date(${col})`;

// 当前日期
const currentDate = () => isPostgres ? 'CURRENT_DATE' : "date('now')";

// 时间间隔
const interval = (days) => isPostgres ? `NOW() - INTERVAL '${days} days'` : `datetime('now', '-${days} days')`;

// ILIKE 兼容（SQLite 不支持 ILIKE）
const ilike = (col, paramNum) => isPostgres ? `${col} ILIKE $${paramNum}` : `${col} LIKE $${paramNum}`;

module.exports = {
    dateColumn,
    currentDate,
    interval,
    ilike
};
