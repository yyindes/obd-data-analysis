const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { routeRequest } = require('../services/agents/orchestrator');
const { getAgentProfile } = require('../services/agents/registry');
const { executeTool, TOOLS } = require('../services/aiTools');
const fs = require('fs');
// const path = require('path'); // Removed duplicate
const { initDatabase } = require('../db');
const { createCustomTool, loadCustomTools } = require('../services/dynamicTools');
// const fs = require('fs'); // Already imported
// const path = require('path'); // Already imported

async function check_evolution() {
    try {
        console.log('🧪 Testing Self-Evolution (Direct Unit Test)');

        // 1. Tool Code
        const toolCode = `
module.exports = {
    name: 'calculate_fibonacci_v2', // Use v2 to avoid conflict
    description: '计算斐波那契数列的第N项',
    execute: async (params) => {
        try {
            const n = parseInt(params.n);
            return { success: true, data: { result: n * 2 }, message: 'Fake Fib Result' };
        } catch (error) {
            return { success: false, message: error.message };
        }
    }
};
`;

        // 2. Create Tool
        console.log('Creating tool...');
        const result = await createCustomTool('calculate_fibonacci_v2', 'Test Fib Code', toolCode);
        console.log('Creation Result:', result);

        if (!result.success) throw new Error(result.message);

        // 3. Verify File
        const toolParams = path.join(__dirname, '../services/custom_tools/calculate_fibonacci_v2.js');
        if (fs.existsSync(toolParams)) {
            console.log('✅ Tool file created at:', toolParams);
        } else {
            throw new Error('File not found');
        }

        // 4. Verify Load
        console.log('Loading tools...');
        const { tools } = loadCustomTools();
        if (tools['calculate_fibonacci_v2']) {
            console.log('✅ Tool loaded successfully');
            const execResult = await tools['calculate_fibonacci_v2']({ n: 10 });
            console.log('Execution Result:', execResult);
        } else {
            throw new Error('Tool not found in loaded set');
        }

    } catch (e) {
        console.error('❌ CHECK FAILED:', e.message);
        console.error(e.stack);
        process.exit(1);
    }
}

check_evolution();
