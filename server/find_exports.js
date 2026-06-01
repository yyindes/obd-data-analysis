const fs = require('fs');
const content = fs.readFileSync('routes/ai.js', 'utf8');
const lines = content.split('\n');
lines.forEach((line, index) => {
    if (line.includes('module.exports')) {
        console.log(`Line ${index + 1}: ${line.trim()}`);
    }
});
