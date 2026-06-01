require('dotenv').config({ path: '../.env' });
const taskRegistry = require('./services/taskRegistry');

async function testRegistry() {
    console.log('🧪 Testing Task Registry...');

    // 1. Register a mock task
    const taskId = taskRegistry.registerTask('test_task', 'doc_123', 'Testing Mock Task');
    console.log(`✅ Registered Task ID: ${taskId}`);

    // 2. Verify it's in the list
    let tasks = taskRegistry.getTasks();
    let myTask = tasks.find(t => t.id === taskId);
    if (!myTask || myTask.status !== 'running') {
        console.error('❌ Task not found or status incorrect');
        return;
    }
    console.log('✅ Task found in running state');

    // 3. Update progress
    taskRegistry.updateTask(taskId, 50, 'running', 'Halfway there');
    myTask = taskRegistry.getTasks().find(t => t.id === taskId);
    if (myTask.progress !== 50) {
        console.error('❌ Progress update failed');
        return;
    }
    console.log('✅ Progress updated to 50%');

    // 4. Complete task
    taskRegistry.completeTask(taskId, { success: true });
    myTask = taskRegistry.getTasks().find(t => t.id === taskId);
    if (myTask.status !== 'completed') {
        console.error('❌ Completion failed');
        return;
    }
    console.log('✅ Task completed successfully');

    console.log('🎉 Task Registry Test Passed!');
}

testRegistry();
