require('dotenv').config({ path: '../.env' });
const db = require('./db');
const http = require('http');

async function debugData() {
    try {
        await db.initDatabase();
        console.log('✅ 数据库连接成功');

        // Wait a bit for connection to be fully ready
        await new Promise(resolve => setTimeout(resolve, 1000));

        console.log('--- Database Check ---');

        // Check Banners
        const banners = await db.query('SELECT count(*) as count FROM website_banners');
        console.log(`Banners in DB: ${banners.rows[0].count}`);

        // Check News
        const news = await db.query('SELECT count(*) as count FROM website_news');
        console.log(`News in DB: ${news.rows[0].count}`);

        // Check Disclosures
        const disclosures = await db.query('SELECT count(*) as count FROM website_disclosures');
        console.log(`Disclosures in DB: ${disclosures.rows[0].count}`);

        // Check Disclosures Status/Type distribution
        const discTypes = await db.query('SELECT type, status, count(*) as count FROM website_disclosures GROUP BY type, status');
        console.log('Disclosure Distribution:', discTypes.rows);

        console.log('\n--- API Check ---');
        await checkApi('/api/website/banners');
        await checkApi('/api/website/news');
        await checkApi('/api/website/disclosures');

    } catch (err) {
        console.error('Debug failed:', err);
    } finally {
        process.exit();
    }
}

function checkApi(path) {
    return new Promise((resolve) => {
        http.get(`http://localhost:3001${path}`, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                console.log(`GET ${path} Status: ${res.statusCode}`);
                try {
                    const json = JSON.parse(data);
                    if (Array.isArray(json)) {
                        console.log(`Response Array Length: ${json.length}`);
                        if (json.length > 0) console.log('Sample item:', JSON.stringify(json[0]).substring(0, 100) + '...');
                    } else if (json.data && Array.isArray(json.data)) {
                        console.log(`Response Data Array Length: ${json.data.length}`);
                        if (json.data.length > 0) console.log('Sample item:', JSON.stringify(json.data[0]).substring(0, 100) + '...');
                    } else {
                        console.log('Response Structure:', Object.keys(json));
                    }
                } catch (e) {
                    console.log('Response is not JSON:', data.substring(0, 100));
                }
                resolve();
            });
        }).on('error', (err) => {
            console.error(`GET ${path} Failed:`, err.message);
            resolve();
        });
    });
}

debugData();
