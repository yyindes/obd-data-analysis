
const XLSX = require('xlsx');
const path = require('path');

const filePath = 'F:\\OA\\doc\\成都机动车环保技术有限公司在职员工20251217.xls';

try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    
    // Get headers (first row)
    const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    
    if (jsonData.length > 0) {
        console.log('Headers:', jsonData[0]);
        console.log('First 3 rows of data:');
        console.log(jsonData.slice(1, 4));
    } else {
        console.log('File appears empty or could not be read as JSON.');
    }
    
    console.log('Sheet Name:', sheetName);

} catch (error) {
    console.error('Error reading file:', error);
}
