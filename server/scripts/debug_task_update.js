require('dotenv').config({ path: '../.env' });
const { run, queryOne, initDatabase, closeDatabase } = require('../db');
const fs = require('fs');

// 使用一个存在的任务ID（从用户日志中获取的）
const TASK_ID = '8d9571b7-52b8-4f0a-b61b-f9e9b7b1c1b5';
const TEST_PROGRESS = 45;

async function testUpdate() {
    try {
        console.log('1. 初始化数据库连接...');
        await initDatabase();

        console.log('2. 检查任务是否存在...');
        const task = await queryOne('SELECT id, title, progress FROM tasks WHERE id = $1', [TASK_ID]);
        if (!task) {
            console.error('❌ 任务不存在，请在脚本中修改 TASK_ID 为有效的任务ID');

            const anyTask = await queryOne('SELECT id, title FROM tasks LIMIT 1');
            if (anyTask) {
                console.log(`💡 建议使用此任务ID测试: ${anyTask.id} (${anyTask.title})`);
            }
            return;
        }
        console.log('✅ 任务存在:', task);

        console.log('3. 尝试更新进度...');
        const sql = 'UPDATE tasks SET progress = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2';
        const params = [TEST_PROGRESS, TASK_ID];

        console.log('   SQL:', sql);
        console.log('   Params:', params);

        const result = await run(sql, params);
        console.log('✅ 更新成功，影响行数:', result);

        console.log('4. 验证更新结果...');
        const updatedTask = await queryOne('SELECT progress FROM tasks WHERE id = $1', [TASK_ID]);
        console.log('   当前进度:', updatedTask.progress);

    } catch (error) {
        console.error('❌ 测试发生错误:', error);

        // 写入错误日志文件
        fs.writeFileSync('debug_error.log', `Date: ${new Date().toISOString()}\nError: ${error.message}\nStack: ${error.stack}\n`, 'utf8');

    } finally {
        await closeDatabase();
    }
}

testUpdate();
