const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const db = require('../db');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

async function fetchAndSaveImage(url) {
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Fetch failed: ${res.statusText}`);

        const contentType = res.headers.get('content-type');
        let ext = '.jpg';
        if (contentType) {
            if (contentType.includes('png')) ext = '.png';
            else if (contentType.includes('gif')) ext = '.gif';
            else if (contentType.includes('webp')) ext = '.webp';
            else if (contentType.includes('svg')) ext = '.svg';
        }

        const filename = `${uuidv4()}${ext}`;
        const filePath = path.join(UPLOAD_DIR, filename);
        const fileStream = fs.createWriteStream(filePath);

        await new Promise((resolve, reject) => {
            res.body.pipe(fileStream);
            res.body.on('error', reject);
            fileStream.on('finish', resolve);
        });

        return `/uploads/${filename}`;
    } catch (error) {
        console.error(`Failed to download ${url}:`, error.message);
        return null;
    }
}

async function main() {
    console.log('🚀 Starting remote image migration...');
    await db.initDatabase();

    try {
        // 1. Get all disclosures
        const disclosures = await db.query('SELECT id, title, content FROM website_disclosures WHERE content IS NOT NULL');
        console.log(`Found ${disclosures.length} records.`);

        let updatedCount = 0;
        let totalImagesProcessed = 0;

        for (const record of disclosures) {
            let content = record.content;
            let hasChange = false;

            // Regex to find img src
            // Matches src="http..." but excludes src="/..." and src="data:..."
            const imgRegex = /<img[^>]+src="([^">]+)"/g;
            let match;
            const replacements = [];

            while ((match = imgRegex.exec(content)) !== null) {
                const src = match[1];

                // Filter out local images and data URIs
                if (src.startsWith('data:') || src.startsWith('/') || src.includes('/uploads/')) {
                    continue;
                }

                // Must be http/https
                if (!src.startsWith('http')) continue;

                console.log(`[Record ${record.id}] Found remote image: ${src}`);

                const localUrl = await fetchAndSaveImage(src);
                if (localUrl) {
                    replacements.push({ src, localUrl });
                    totalImagesProcessed++;
                    hasChange = true;
                }
            }

            // Apply replacements
            if (hasChange) {
                for (const rep of replacements) {
                    // Use global replace to handle multiple occurrences of same URL
                    content = content.split(rep.src).join(rep.localUrl);
                }

                // Update DB
                await db.query('UPDATE website_disclosures SET content = $1 WHERE id = $2', [content, record.id]);
                console.log(`✅ Updated record: ${record.title}`);
                updatedCount++;
            }
        }

        console.log('========================================');
        console.log(`Migration Complete.`);
        console.log(`Records updated: ${updatedCount}`);
        console.log(`Images downloaded: ${totalImagesProcessed}`);

    } catch (error) {
        console.error('Migration failed:', error);
    } finally {
        process.exit(0);
    }
}

main();
