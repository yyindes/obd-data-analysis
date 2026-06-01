
const eventBus = require('./services/eventBus');

console.log('Simulating Workflow Creation Event...');

// Mock Event
const eventData = {
    workflowId: 'test-wf-001',
    title: 'Project Alpha Budget Approval',
    applicantId: 'user-001',
    assigneeId: 'e6377753-4813-41fa-96b2-65239a738099', // Matches verify_rag_call.js user
    type: 'task_acceptance'
};

// Emit
eventBus.publish('WORKFLOW_CREATED', eventData);

console.log('Event emitted. Check logs for [OpenClawBridge] reception.');
setTimeout(() => process.exit(0), 1000);
