require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const fs = require('fs');
const path = require('path');
const { parsePDFLayout } = require('./services/pdfLayoutParser');
const { initDatabase, queryOne } = require('./db');

async function verify() {
    try {
        await initDatabase();
        // 获取测试文档的文件路径
        const doc = await queryOne("SELECT file_path, title FROM documents WHERE title LIKE '%第2期%' AND title LIKE '%117%'");
        if (!doc) {
            console.error('Document not found');
            process.exit(1);
        }

        const filePath = path.join('f:/OA/server/uploads', doc.file_path);
        console.log(`Testing file: ${filePath}`);

        if (!fs.existsSync(filePath)) {
            console.error(`File NOT found at ${filePath}`);
            process.exit(1);
        }

        const dataBuffer = fs.readFileSync(filePath);
        const result = await parsePDFLayout(dataBuffer);

        console.log('--- PREVIEW (First 2000 chars) ---');
        console.log(result.substring(0, 2000));

        fs.writeFileSync('parsing_test_output.md', result, 'utf8');
        console.log('\nFull output saved to parsing_test_output.md');

        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

verify();
