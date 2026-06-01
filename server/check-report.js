/**
 * 检查第27期周报 - 详细版
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('./db/index');

async function checkReport27() {
    await db.initDatabase();

    // 列出所有文档标题（简洁版）
    console.log('=== 所有周报标题 ===\n');
    const allDocs = await db.query(`
    SELECT title FROM documents ORDER BY title
  `);
    allDocs.forEach((d, i) => {
        console.log(`${i + 1}. ${d.title}`);
    });

    // 查找第27期
    console.log('\n=== 包含"27"或"第27"的文档 ===');
    const docs27 = await db.query(`
    SELECT title FROM documents 
    WHERE title LIKE '%27%'
  `);
    console.log(docs27.length > 0 ? docs27 : '未找到');

    process.exit(0);
}

checkReport27();
