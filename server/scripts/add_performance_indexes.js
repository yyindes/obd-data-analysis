/**
 * Database Index Migration Script
 * Performance optimization: Add indexes for frequently queried columns
 */

const { query } = require('../db');

async function addPerformanceIndexes() {
    console.log('Adding performance indexes...');

    const indexes = [
        // Tasks table indexes
        {
            name: 'idx_tasks_assignee_status',
            sql: 'CREATE INDEX IF NOT EXISTS idx_tasks_assignee_status ON tasks(assignee_id, status)'
        },
        {
            name: 'idx_tasks_creator_created',
            sql: 'CREATE INDEX IF NOT EXISTS idx_tasks_creator_created ON tasks(creator_id, created_at DESC)'
        },
        {
            name: 'idx_tasks_status_due_date',
            sql: 'CREATE INDEX IF NOT EXISTS idx_tasks_status_due_date ON tasks(status, due_date)'
        },
        {
            name: 'idx_tasks_parent_id',
            sql: 'CREATE INDEX IF NOT EXISTS idx_tasks_parent_id ON tasks(parent_id) WHERE parent_id IS NOT NULL'
        },
        {
            name: 'idx_tasks_department_id',
            sql: 'CREATE INDEX IF NOT EXISTS idx_tasks_department_id ON tasks(department_id) WHERE department_id IS NOT NULL'
        },

        // Workflow tables indexes
        {
            name: 'idx_workflow_approvers_user',
            sql: 'CREATE INDEX IF NOT EXISTS idx_workflow_approvers_user ON workflow_current_approvers(user_id)'
        },
        {
            name: 'idx_workflow_approvers_request',
            sql: 'CREATE INDEX IF NOT EXISTS idx_workflow_approvers_request ON workflow_current_approvers(request_id)'
        },
        {
            name: 'idx_workflow_requests_status',
            sql: 'CREATE INDEX IF NOT EXISTS idx_workflow_requests_status ON workflow_requests(status, created_at DESC)'
        },
        {
            name: 'idx_workflow_requests_creator',
            sql: 'CREATE INDEX IF NOT EXISTS idx_workflow_requests_creator ON workflow_requests(creator_id, status)'
        },

        // Notifications table indexes
        {
            name: 'idx_notifications_user_read',
            sql: 'CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC)'
        },

        // Documents table indexes
        {
            name: 'idx_documents_creator',
            sql: 'CREATE INDEX IF NOT EXISTS idx_documents_creator ON documents(creator_id, created_at DESC)'
        },
        {
            name: 'idx_documents_department',
            sql: 'CREATE INDEX IF NOT EXISTS idx_documents_department ON documents(department_id) WHERE department_id IS NOT NULL'
        },

        // Task logs for audit trail
        {
            name: 'idx_task_logs_task_id',
            sql: 'CREATE INDEX IF NOT EXISTS idx_task_logs_task_id ON task_logs(task_id, created_at DESC)'
        },

        // Task collaborations
        {
            name: 'idx_task_collaborations_user',
            sql: 'CREATE INDEX IF NOT EXISTS idx_task_collaborations_user ON task_collaborations(collaborator_id, status)'
        }
    ];

    let successCount = 0;
    let failCount = 0;

    for (const index of indexes) {
        try {
            await query(index.sql);
            console.log(`✓ Created index: ${index.name}`);
            successCount++;
        } catch (error) {
            console.error(`✗ Failed to create index ${index.name}:`, error.message);
            failCount++;
        }
    }

    console.log(`\nIndex migration complete: ${successCount} created, ${failCount} failed`);
    return { successCount, failCount };
}

// Run if called directly
if (require.main === module) {
    addPerformanceIndexes()
        .then(() => process.exit(0))
        .catch(err => {
            console.error('Migration failed:', err);
            process.exit(1);
        });
}

module.exports = { addPerformanceIndexes };
