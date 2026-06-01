/**
 * 数据库迁移脚本：添加缺失的列
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('开始数据库迁移...');
    
    // 添加 original_content 列
    await client.query(`
      ALTER TABLE documents 
      ADD COLUMN IF NOT EXISTS original_content TEXT
    `);
    console.log('✅ 添加 original_content 列');
    
    // 添加 processing_info 列
    await client.query(`
      ALTER TABLE documents 
      ADD COLUMN IF NOT EXISTS processing_info TEXT
    `);
    console.log('✅ 添加 processing_info 列');
    
    // 添加 parse_quality 列（如果不存在）
    await client.query(`
      ALTER TABLE documents 
      ADD COLUMN IF NOT EXISTS parse_quality INTEGER DEFAULT 0
    `);
    console.log('✅ 添加 parse_quality 列');
    
    console.log('🎉 数据库迁移完成！');
  } catch (error) {
    console.error('迁移失败:', error.message);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
