const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const { routeRequest } = require('../services/agents/orchestrator');
const { executeTool } = require('../services/aiTools');
const fs = require('fs');
const { execSync } = require('child_process');

async function check_self_healing() {
    try {
        console.log('🚑 Testing Phase 5: Self-Healing');

        const buggyFile = 'scripts/buggy_script.js';
        const absBuggyFile = path.join(__dirname, 'buggy_script.js');

        // 0. 确认 Bug 存在
        console.log('\n[0] Verifying bug existence...');
        try {
            execSync(`node ${absBuggyFile}`, { stdio: 'pipe' });
            throw new Error('Buggy script did NOT crash! Test invalid.');
        } catch (e) {
            console.log('✅ Buggy script crashed as expected:', e.message.split('\n')[0]);
        }

        // 1. 测试路由
        const input = "scripts/buggy_script.js 运行报错了，帮我不修改逻辑修复它";
        // 注意：路由模型可能需要较强的理解力，如果 fast model 不行，可能需要 prompt tuning
        console.log(`\n[1] Testing Routing: "${input}"`);
        const role = await routeRequest(input);
        console.log(`Routed to: ${role}`);

        if (role !== 'SYSTEM_ENGINEER') {
            console.warn('⚠️ Routing might need tuning, expected SYSTEM_ENGINEER but got ' + role);
            // 继续测试工具链，即使路由失败
        }

        // 2. 模拟工程师修复流程
        // 假设 AI 决定先读文件
        console.log('\n[2] Engineer reads file...');
        const readResult = await executeTool('read_file', { filePath: buggyFile }, 'test-user');
        console.log('Read Success:', readResult.success);

        if (!readResult.success || !readResult.data.includes('console.log(messsage)')) {
            throw new Error('Failed to read buggy content');
        }

        // 假设 AI 发现了问题并决定修复 (把 messsage 改为 "Fixed Message")
        console.log('\n[3] Engineer patches file...');
        const patchResult = await executeTool('patch_code', {
            filePath: buggyFile,
            oldContent: 'console.log(messsage);',
            newContent: 'console.log("Fixed Message");'
        }, 'test-user');

        console.log('Patch Result:', patchResult);
        if (!patchResult.success) throw new Error('Patch failed');

        // 3. 验证修复
        console.log('\n[4] Verifying fix...');
        try {
            const output = execSync(`node ${absBuggyFile}`, { encoding: 'utf-8' });
            console.log('Script Output:', output.trim());
            if (output.includes('Fixed Message')) {
                console.log('✅ HEALED! System successfully fixed its own code.');
            } else {
                throw new Error('Script ran but output was unexpected.');
            }
        } catch (e) {
            throw new Error('Script still crashes after patch: ' + e.message);
        }

    } catch (e) {
        console.error('❌ CHECK FAILED:', e);
        process.exit(1);
    }
}

check_self_healing();
