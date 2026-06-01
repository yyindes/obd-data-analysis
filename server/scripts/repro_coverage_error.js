const jwt = require('jsonwebtoken');
const http = require('http');

// Use the default secret from auth middleware
const JWT_SECRET = 'oa-jwt-secret-key-for-production-2025';

// Generate a valid token
const token = jwt.sign(
    {
        id: 1,
        username: 'admin',
        role: 'admin',
        permissions: '*'
    },
    JWT_SECRET,
    { expiresIn: '1h' }
);

console.log('Generated Token:', token);

// Make the request
const options = {
    hostname: 'localhost',
    port: 8080, // Access via Nginx
    path: '/api/obd/coverage?startDate=2024-01-01&endDate=2024-12-31',
    method: 'GET',
    headers: {
        'Authorization': `Bearer ${token}`
    }
};

const req = http.request(options, (res) => {
    console.log(`STATUS: ${res.statusCode}`);
    let data = '';

    res.on('data', (chunk) => {
        data += chunk;
    });

    res.on('end', () => {
        console.log('BODY:', data);
    });
});

req.on('error', (e) => {
    console.error(`problem with request: ${e.message}`);
});

req.end();
