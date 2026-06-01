/**
 * 对比文档解析前后内容
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const db = require('../db');

async function compareContent() {
    console.log('🔍 对比第32期文档解析前后内容...\n');

    try {
        await db.initDatabase();

        // 根据标题找到最新的文档
        const doc = await db.queryOne(`
      SELECT id, title, 
             LENGTH(content) as content_len, 
             LENGTH(original_content) as orig_len, 
             parse_quality,
             file_size,
             content,
             original_content
      FROM documents 
      WHERE title LIKE '%第32期%' 
      ORDER BY created_at DESC
      LIMIT 1
    `);

        if (!doc) {
            console.log('未找到第32期文档');
            return;
        }

        console.log('📄 文档信息:');
        console.log(`  ID: ${doc.id}`);
        console.log(`  标题: ${doc.title}`);
        console.log(`  解析后长度: ${doc.content_len} 字符`);
        console.log(`  原始内容长度: ${doc.orig_len} 字符`);
        console.log(`  解析分数: ${doc.parse_quality}`);

        // 对比前2000个字符
        console.log('\n--- [原始内容 (提取到的文字)] ---');
        console.log(doc.original_content.substring(0, 1500));
        console.log('\n--- [解析后内容 (Markdown格式化及清洗后)] ---');
        console.log(doc.content.substring(0, 1500));
        console.log('\n--------------------------------');

        await db.closeDatabase();
    } catch (error) {
        console.error('错误:', error);
    }
}

compareContent();
