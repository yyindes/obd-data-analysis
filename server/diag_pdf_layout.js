/**
 * PDF Layout Parser Diagnostic Tool
 * 用于验证布局感知解析器的效果，对比 pdf-parse 的原始输出
 * 
 * Usage: node diag_pdf_layout.js <path_to_pdf>
 */

const fs = require('fs');
const path = require('path');
const { parsePDFLayout } = require('./services/pdfLayoutParser');
const pdfParse = require('pdf-parse');

// 处理输入路径（兼容相对路径）
let filePath = process.argv[2];
if (!filePath) {
    console.log('Usage: node diag_pdf_layout.js <path_to_pdf>');
    process.exit(1);
}

// 如果不是绝对路径，也不是相对于当前目录的有效路径，尝试相对于 uploads
if (!path.isAbsolute(filePath) && !fs.existsSync(filePath)) {
    const uploadsPath = path.join(__dirname, 'uploads', filePath);
    if (fs.existsSync(uploadsPath)) {
        filePath = uploadsPath;
    }
}

if (!fs.existsSync(filePath)) {
    console.log(`File not found: ${filePath}`);
    process.exit(1);
}

(async () => {
    try {
        console.log(`Analyzing: ${filePath}`);
        const dataBuffer = fs.readFileSync(filePath);

        // 1. Standard pdf-parse output
        console.log('\n--- Standard pdf-parse (Head 500 chars) ---');
        try {
            const standardData = await pdfParse(dataBuffer);
            console.log(standardData.text.substring(0, 500).replace(/\n/g, '\\n'));
        } catch (e) {
            console.log('Standard parse failed:', e.message);
        }

        // 2. Layout-Aware output
        console.log('\n--- Layout-Aware Parser (Head 500 chars) ---');
        try {
            const layoutText = await parsePDFLayout(dataBuffer);
            console.log(layoutText.substring(0, 500).replace(/\n/g, '\\n'));

            console.log('\n--- Layout-Aware Output Sample (First 10 lines) ---');
            console.log(layoutText.split('\n').slice(0, 10).join('\n'));

        } catch (e) {
            console.log('Layout parse failed:', e.message);
            console.error(e);
        }

    } catch (err) {
        console.error('Error:', err);
    }
})();
