/**
 * 数据库迁移脚本 - 添加 last_message 列
 * 运行方式: node add_last_message_column.js
 */

const { Pool } = require('pg');
require('dotenv').config({ path: '../.env' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db'
});

async function migrate() {
    try {
        console.log('🔧 Adding last_message column to ai_conversations...');

        await pool.query(`
      ALTER TABLE ai_conversations 
      ADD COLUMN IF NOT EXISTS last_message TEXT
    `);

        console.log('✅ Column added successfully!');

        // 更新现有对话的 last_message
        console.log('🔧 Updating existing conversations with last message...');

        await pool.query(`
      UPDATE ai_conversations c
      SET last_message = (
        SELECT SUBSTRING(content, 1, 50)
        FROM ai_messages m
        WHERE m.conversation_id = c.id
        ORDER BY m.created_at DESC
        LIMIT 1
      )
      WHERE last_message IS NULL
    `);

        console.log('✅ Existing conversations updated!');

    } catch (error) {
        console.error('❌ Migration failed:', error.message);
    } finally {
        await pool.end();
    }
}

migrate();
