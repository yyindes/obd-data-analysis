const fs = require('fs');
const path = require('path');
const { parsePDFLayout } = require('./services/pdfLayoutParser');

async function testParsing() {
    const filePath = 'f:/OA/server/uploads/doc_0e09474d-a225-4922-ad75-2c4f9ea71553.pdf';
    console.log(`Starting test for: ${filePath}`);

    if (!fs.existsSync(filePath)) {
        console.error('File not found');
        return;
    }

    try {
        const dataBuffer = fs.readFileSync(filePath);
        const result = await parsePDFLayout(dataBuffer);

        console.log('--- RESULT SNIPPET ---');
        console.log(result.substring(0, 1500));

        fs.writeFileSync('layout_test_output.md', result, 'utf8');
        console.log('\nSaved full output to layout_test_output.md');
    } catch (e) {
        console.error('Error during parsing:', e);
    }
}

testParsing();
