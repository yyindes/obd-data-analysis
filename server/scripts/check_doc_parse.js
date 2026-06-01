/**
 * 检查文档解析状态和OCR功能
 */
require('dotenv').config();
const db = require('../db');

async function checkDocument() {
    console.log('🔍 检查第32期文档解析状态...\n');

    try {
        await db.initDatabase();

        // 获取文档信息
        const doc = await db.queryOne(`
      SELECT id, title, 
             LENGTH(content) as content_len, 
             LENGTH(original_content) as orig_len, 
             parse_quality, 
             file_size,
             processing_info
      FROM documents 
      WHERE title LIKE '%第32期%' 
      LIMIT 1
    `);

        if (!doc) {
            console.log('未找到第32期文档');
            return;
        }

        console.log('📄 文档信息:');
        console.log(`  ID: ${doc.id}`);
        console.log(`  标题: ${doc.title}`);
        console.log(`  内容长度: ${doc.content_len} 字符`);
        console.log(`  原始内容长度: ${doc.orig_len} 字符`);
        console.log(`  文件大小: ${(doc.file_size / 1024 / 1024).toFixed(2)} MB`);
        console.log(`  解析质量: ${doc.parse_quality}`);
        console.log(`  每字符字节数: ${(doc.file_size / doc.content_len).toFixed(0)}`);

        if (doc.processing_info) {
            console.log(`  处理信息: ${JSON.stringify(doc.processing_info, null, 2)}`);
        }

        // 获取内容前500字符
        const contentDoc = await db.queryOne(`
      SELECT LEFT(content, 800) as content_preview
      FROM documents 
      WHERE id = $1
    `, [doc.id]);

        console.log('\n📝 内容预览 (前800字符):');
        console.log('---');
        console.log(contentDoc.content_preview);
        console.log('---');

        await db.closeDatabase();
    } catch (error) {
        console.error('错误:', error);
    }
}

checkDocument();
