require('dotenv').config();
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
const websiteService = require('./services/websiteService');
const db = require('./db');

async function verify() {
    console.log('--- Verifying WebsiteService ---');
    await db.initDatabase(); // Initialize DB Pool
    try {
        // 1. Test Banners
        console.log('Testing getActiveBanners...');
        const banners = await websiteService.getActiveBanners();
        console.log(`Banners found: ${banners.length}`);

        // 2. Test News
        console.log('Testing getNewsPublic...');
        const news = await websiteService.getNewsPublic({ limit: 2 });
        console.log(`News loaded: ${news.data.length} / ${news.total}`);

        // 3. Test Pages & Content Type
        console.log('Testing getPage(testing-scope)...');
        // This simulates what the Controller sees
        const page = await websiteService.getPage('testing-scope');
        if (page) {
            console.log(`Page Title: ${page.title}`);
            console.log(`Content Type: ${page.content_type}`);
            console.log(`Content Is Object? ${typeof page.content === 'object'}`);
            if (typeof page.content === 'object') {
                console.log('PASSED: Auto-deserialization working.');
            } else {
                console.log('WARNING: Content is still string. (Migration might need check or data was empty)');
            }
        } else {
            console.log('WARNING: testing-scope page not found.');
        }

        // 4. Test Cache
        console.log('Testing Cache...');
        const start = Date.now();
        await websiteService.getPage('testing-scope'); // Should hit cache
        console.log(`Cache Read Time: ${Date.now() - start}ms`);

    } catch (err) {
        console.error('Verification Failed:', err);
    } finally {
        process.exit(0);
    }
}

verify();
