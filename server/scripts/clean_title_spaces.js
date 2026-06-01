/**
 * 清理文档标题中多余的空格
 * 针对中文标题，移除字符之间的空格
 */

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db'
});

async function cleanTitles() {
    console.log('🔧 开始清理文档标题中的空格...\n');

    try {
        // 获取所有文档
        const docs = await pool.query('SELECT id, title FROM documents');

        let cleanedCount = 0;
        const results = [];

        for (const doc of docs.rows) {
            const originalTitle = doc.title;

            // 清理中文标题中的多余空格
            // 只移除中文字符之间的空格，保留英文和数字之间的空格
            let cleanedTitle = originalTitle;

            // 移除中文字符之间的空格
            cleanedTitle = cleanedTitle.replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2');
            // 需要多次执行以处理连续的空格
            while (/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/.test(cleanedTitle)) {
                cleanedTitle = cleanedTitle.replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2');
            }

            // 移除中文标点之间的空格
            cleanedTitle = cleanedTitle.replace(/([\u3000-\u303F\uFF00-\uFFEF])\s+/g, '$1');
            cleanedTitle = cleanedTitle.replace(/\s+([\u3000-\u303F\uFF00-\uFFEF])/g, '$1');

            // 合并连续空格为单个空格
            cleanedTitle = cleanedTitle.replace(/\s+/g, ' ').trim();

            if (cleanedTitle !== originalTitle) {
                await pool.query('UPDATE documents SET title = $1, updated_at = NOW() WHERE id = $2', [cleanedTitle, doc.id]);
                results.push({
                    id: doc.id,
                    before: originalTitle,
                    after: cleanedTitle
                });
                cleanedCount++;
                console.log(`✅ 清理: "${originalTitle.substring(0, 30)}..." -> "${cleanedTitle.substring(0, 30)}..."`);
            }
        }

        console.log(`\n📊 清理完成: 共处理 ${docs.rows.length} 篇文档，清理了 ${cleanedCount} 个标题`);

        if (results.length > 0) {
            console.log('\n--- 详细结果 ---');
            results.forEach(r => {
                console.log(`[${r.id.substring(0, 8)}] "${r.before}" -> "${r.after}"`);
            });
        }

    } catch (error) {
        console.error('清理失败:', error);
    } finally {
        await pool.end();
    }
}

cleanTitles();
