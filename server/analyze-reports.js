/**
 * 提取第26期和第27期周报内容进行分析
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('./db/index');
const fs = require('fs');

async function analyzeReports() {
    await db.initDatabase();

    // 获取第26期和第27期
    const reports = await db.query(`
    SELECT id, title, content, LENGTH(content) as len 
    FROM documents 
    WHERE title LIKE '%第26期%' OR title LIKE '%第27期%'
    ORDER BY title
  `);

    console.log(`找到 ${reports.length} 份周报\n`);

    for (const report of reports) {
        console.log(`=== ${report.title} ===`);
        console.log(`内容长度: ${report.len} 字\n`);

        // 保存到文件供分析
        const fileName = report.title.includes('第26期') ? 'report_26.txt' : 'report_27.txt';
        fs.writeFileSync(fileName, report.content);
        console.log(`已保存到 ${fileName}\n`);

        // 显示前2000字符
        console.log('--- 内容预览 (前2000字) ---');
        console.log(report.content.substring(0, 2000));
        console.log('\n...(截断)...\n');
    }

    process.exit(0);
}

analyzeReports();
