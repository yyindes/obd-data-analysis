const eventBus = require('../eventBus');
const notificationService = require('../notificationService');
const { queryOne } = require('../../db');

class NotificationListener {
    constructor() {
        this.setupListeners();
        console.log('✅ NotificationListener Initialized');
    }

    setupListeners() {
        eventBus.on('WORKFLOW_UPDATED', this.handleWorkflowUpdated.bind(this));
        eventBus.on('TASK_CREATED', this.handleTaskCreated.bind(this));
        eventBus.on('TASK_SUBMITTED', this.handleTaskSubmitted.bind(this));
        // Add more as needed
    }

    async handleWorkflowUpdated(data) {
        // data: { id, status, applicantId, templateId, ... }
        if (!data.applicantId) return;

        let title = '审批结果更新';
        let content = `您的申请 (ID: ${data.id.slice(0, 8)}) 状态已更新为: ${data.status}`;

        if (data.status === 'approved') {
            title = '申请已通过';
            content = '恭喜，您的审批申请已通过。';
        } else if (data.status === 'rejected') {
            title = '申请被拒绝';
            content = '遗憾，您的审批申请被拒绝。';
        }

        await notificationService.create({
            userId: data.applicantId,
            type: 'workflow',
            title,
            content,
            data: { requestId: data.id, templateId: data.templateId }
        });
    }

    async handleTaskCreated(data) {
        // data: { taskId, assignee_id, title, ... }
        if (data.assignee_id) {
            await notificationService.create({
                userId: data.assignee_id,
                type: 'task',
                title: '新任务指派',
                content: `您被指派了新任务: ${data.title}`,
                data: { taskId: data.taskId }
            });
        }
    }

    async handleTaskSubmitted(data) {
        // data: { taskId, creatorId, ... }
        if (data.creatorId) {
            await notificationService.create({
                userId: data.creatorId,
                type: 'task',
                title: '任务待验收',
                content: `您发布的任务 "${data.title}" 已被提交，请验收。`,
                data: { taskId: data.taskId }
            });
        }
    }
}

module.exports = new NotificationListener();
