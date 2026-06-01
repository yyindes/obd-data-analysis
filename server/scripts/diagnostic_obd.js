const fetch = require('node-fetch');

async function test() {
    const vin = 'LEFAADC28';
    const year = '2024';
    const range = 'all';
    const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjlkNjA1YjBhLWI3YzctNGFhZC1hZWRiLTk2NGU1NWNiYjI2YyIsInVzZXJuYW1lIjoieWluZGVzIiwiZW1haWwiOiJ5aW5kZXNAY2RlcHQuY29tIiwicm9sZSI6InN1cGVyYWRtaW4iLCJpYXQiOjE3NjY1NzIyNDMsImV4cCI6MTc2NjY1ODY0M30.Pst_SQyqnTGQk8B2U10VG4oCxN1a9StANz_h7jsQxwE';

    const endpoints = [
        `/api/obd/overview/dashboard?vin=${vin}&range=${range}&year=${year}`,
        `/api/obd/ai/diagnosis?vin=${vin}&range=${range}&year=${year}`
    ];

    for (const url of endpoints) {
        console.log(`Testing ${url}...`);
        try {
            const res = await fetch(`http://localhost:3001${url}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            if (!res.ok) {
                console.error(`Error ${res.status}:`, data);
            } else {
                console.log(`Success:`, JSON.stringify(data).slice(0, 100) + '...');
            }
        } catch (e) {
            console.error(`Fetch failed:`, e.message);
        }
    }
}

test();
