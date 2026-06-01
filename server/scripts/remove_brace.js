
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../routes/settings.js');
const data = fs.readFileSync(filePath, 'utf8');
const lines = data.split('\n');

// Target line 665 (index 664)
console.log('Line 665:', lines[664]);
console.log('Line 664:', lines[663]);

if (lines[664].trim() === '}' && lines[663].trim() === '}') {
    console.log('Detected double brace. Removing line 665.');
    lines.splice(664, 1);
    fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
    console.log('Fixed.');
} else {
    console.log('Conditions not met.');
}
