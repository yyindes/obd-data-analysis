const http = require('http');

function check(path) {
    return new Promise((resolve) => {
        const req = http.get(`http://localhost:3001${path}`, (res) => {
            console.log(`${path} -> Status: ${res.statusCode}`);
            resolve(res.statusCode);
        });
        req.on('error', (e) => {
            console.log(`${path} -> Error: ${e.message}`);
            resolve(500);
        });
    });
}

async function run() {
    console.log('Verifying AI Routes...');
    await check('/api/ai/health');
    await check('/api/ai/daily-summary');
}

run();
