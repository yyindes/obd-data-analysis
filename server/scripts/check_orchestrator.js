const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { routeRequest } = require('../services/agents/orchestrator');

// 模拟 callLLM
// 注意：orchestrator 依赖 reactAgent.callLLM，但 reactAgent 里的 callLLM 可能依赖 fetch env
// 这里我们只是 mock 一下 callLLM 或者确保 reactAgent 能跑通
// 更好的方式是直接运行 orchestrator 看日志，或者写个简单的集成测试

async function check_orchestrator() {
    try {
        console.log('Testing Orchestrator Routing...');

        const cases = [
            '分析一下上周的销售数据',
            '帮我写一份关于年会的总结报告',
            '明天有什么会议安排吗？',
            '对比一下Q1和Q2的增长率',
            '起草一封给客户的道歉邮件'
        ];

        for (const input of cases) {
            const role = await routeRequest(input);
            console.log(`Input: "${input}" -> Role: ${role}`);
        }

    } catch (e) {
        console.error('Check failed:', e);
    } finally {
        process.exit(0);
    }
}

check_orchestrator();
