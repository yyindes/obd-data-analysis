const { v4: uuidv4 } = require('uuid');
const { run } = require('../db');
const taskWebSocket = require('./taskWebSocket'); // Singleton

class NotificationService {

    /**
     * Create a notification (Persist + Push)
     * @param {Object} params 
     * @param {string} params.userId - Target user
     * @param {string} params.type - 'task', 'workflow', 'system'
     * @param {string} params.title - Notification title
     * @param {string} params.content - Notification body
     * @param {Object} params.data - Metadata (taskId, requestId, etc)
     */
    async create(params) {
        const { userId, type, title, content, data } = params;

        try {
            // 1. Persist to DB
            const id = uuidv4();
            await run(`
                INSERT INTO notifications (id, user_id, type, title, content, data, is_read, created_at)
                VALUES ($1, $2, $3, $4, $5, $6, false, NOW())
            `, [id, userId, type, title, content, JSON.stringify(data || {})]);

            // 2. Push via WebSocket
            // We use a standardized event 'notification'
            taskWebSocket.notifyUser(userId, 'notification', {
                id,
                type,
                title,
                content,
                data,
                created_at: new Date()
            });

            console.log(`[Notification] Sent to ${userId}: ${title}`);
            return id;
        } catch (error) {
            console.error('[NotificationService] Create error:', error);
            // Don't throw, notifications shouldn't break main flow
        }
    }

    /**
     * Mark as read
     */
    async markAsRead(id, userId) {
        await run('UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2', [id, userId]);
    }
}

module.exports = new NotificationService();
