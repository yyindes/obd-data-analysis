
const { initDatabase } = require('./db');
const openClawBridge = require('./services/openClawBridge');
// Mock user object
const mockUser = {
    id: 'ce2bfe35-0f07-47b2-8578-44386178c0a9', // YinDeSheng
    username: '13668117155',
    real_name: '尹德生'
};

async function test() {
    console.log('Initializing Bridge...');
    try {
        await openClawBridge.connect();

        // Wait for connection
        await new Promise(r => setTimeout(r, 2000));

        if (!openClawBridge.connected) {
            console.error('Bridge failed to connect');
            process.exit(1);
        }

        console.log('Sending chat: "我的待办任务"');
        const response = await openClawBridge.sendChat(mockUser, '我的待办任务');
        console.log('Agent Response:', response);

        if (response.includes('get_tasks') || response.includes('任务列表')) {
            console.log('✅ Skill seems to be working!');
        } else {
            console.log('⚠️ Response looks generic.');
        }

    } catch (e) {
        console.error('Error:', e);
    }
    process.exit(0);
}

// Mock Token if needed
process.env.OPENCLAW_GATEWAY_TOKEN = '7f4b8c2d9e1a3f5g6h8i0j2k4l6m8n0p';

test();
