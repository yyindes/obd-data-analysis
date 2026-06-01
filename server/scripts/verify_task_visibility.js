
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');

const tokenPath = path.join(__dirname, '..', 'token.txt');
const token = fs.readFileSync(tokenPath, 'utf8').trim();

async function checkTasks() {
    try {
        const response = await fetch('http://localhost:80/api/tasks/unified?limit=20&page=1', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            console.error('Stats:', response.status);
            const text = await response.text();
            console.error('Error:', text);
            return;
        }

        const json = await response.json();
        console.log('Total Tasks:', json.pagination.total);
        console.log('Returned Tasks:', json.data.length);
        if (json.data.length > 0) {
            console.log('First Task:', JSON.stringify(json.data[0], null, 2));
        } else {
            console.log('No tasks returned.');
        }

    } catch (err) {
        console.error(err);
    }
}

checkTasks();
