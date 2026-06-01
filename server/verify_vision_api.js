const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');
const path = require('path');

const API_BASE = 'http://admin:3001/api/agent/v1'; // Admin Service Internal Hostname
const TEST_IMAGE = path.join(__dirname, 'dummy.png');

async function testVision() {
    console.log('--- Vision API Verification ---');
    try {
        // 1. Upload
        console.log(`[1] Uploading image: ${TEST_IMAGE}`);
        const formData = new FormData();
        formData.append('file', fs.createReadStream(TEST_IMAGE));

        const uploadRes = await axios.post(`${API_BASE}/upload`, formData, {
            headers: {
                ...formData.getHeaders(),
                'Authorization': 'Bearer ' + (process.env.MOLTBOT_GATEWAY_TOKEN || 'oa-agent-secret-token-2025')
            }
        });

        if (!uploadRes.data.success) {
            throw new Error('Upload failed: ' + JSON.stringify(uploadRes.data));
        }

        const fileId = uploadRes.data.file_id;
        console.log(`✅ Upload success. File ID: ${fileId}`);

        // 2. Analyze
        console.log(`[2] Requesting Analysis for ${fileId}...`);
        const visionRes = await axios.post(`${API_BASE}/vision/analyze`, {
            file_id: fileId,
            query: 'Describe this image briefly.'
        }, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + (process.env.MOLTBOT_GATEWAY_TOKEN || 'oa-agent-secret-token-2025')
            }
        });

        if (!visionRes.data.success) {
            console.log('Full Response:', JSON.stringify(visionRes.data, null, 2));
            throw new Error('Analysis failed: ' + JSON.stringify(visionRes.data));
        }

        console.log(`✅ Analysis Success!`);
        console.log(`Description: ${visionRes.data.description}`);

    } catch (error) {
        console.error('❌ Test Failed:', error.response ? error.response.data : error.message);
    }
}

testVision();
