/**
 * Task WebSocket Service
 * Real-time notifications for task updates using Socket.io
 */

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');
const eventBus = require('./eventBus');

class TaskWebSocket {
    constructor() {
        this.io = null;
        this.userSockets = new Map(); // userId -> Set of socket ids
    }

    /**
     * Initialize WebSocket server with existing HTTP server
     */
    initialize(httpServer) {
        this.io = new Server(httpServer, {
            cors: {
                origin: ['http://localhost:5173', 'http://localhost:3001', 'http://localhost'],
                methods: ['GET', 'POST'],
                credentials: true
            },
            path: '/ws'
        });

        // Authentication middleware
        this.io.use((socket, next) => {
            const token = socket.handshake.auth.token || socket.handshake.query.token;

            if (!token) {
                return next(new Error('Authentication required'));
            }

            try {
                const decoded = jwt.verify(token, JWT_SECRET);
                socket.userId = decoded.id || decoded.user_id;
                socket.user = decoded;
                next();
            } catch (err) {
                next(new Error('Invalid token'));
            }
        });

        // Connection handler
        this.io.on('connection', (socket) => {
            console.log(`[TaskWS] User ${socket.userId} connected (${socket.id})`);

            // Track user socket
            if (!this.userSockets.has(socket.userId)) {
                this.userSockets.set(socket.userId, new Set());
            }
            this.userSockets.get(socket.userId).add(socket.id);

            // Join user's personal room
            socket.join(`user:${socket.userId}`);

            // Handle task subscription
            socket.on('subscribe:task', (taskId) => {
                socket.join(`task:${taskId}`);
                console.log(`[TaskWS] User ${socket.userId} subscribed to task ${taskId}`);
            });

            socket.on('unsubscribe:task', (taskId) => {
                socket.leave(`task:${taskId}`);
            });

            // Handle disconnect
            socket.on('disconnect', () => {
                console.log(`[TaskWS] User ${socket.userId} disconnected`);
                const userSet = this.userSockets.get(socket.userId);
                if (userSet) {
                    userSet.delete(socket.id);
                    if (userSet.size === 0) {
                        this.userSockets.delete(socket.userId);
                    }
                }
            });
        });

        // Listen to EventBus for task events
        this.setupEventListeners();

        console.log('✅ [TaskWebSocket] Initialized');
    }

    /**
     * Setup EventBus listeners for real-time broadcasting
     */
    setupEventListeners() {
        // Task updated
        eventBus.on('TASK_UPDATED', (data) => {
            this.broadcastToTask(data.taskId, 'task:updated', {
                taskId: data.taskId,
                changes: {
                    status: data.newStatus,
                    oldStatus: data.oldStatus
                }
            });
        });

        // Task submitted
        eventBus.on('TASK_SUBMITTED', (data) => {
            // Notification handled by NotificationListener -> NotificationService
            // Just broadcast state change to viewers
            this.broadcastToTask(data.taskId, 'task:status', {
                taskId: data.taskId,
                status: 'submitted'
            });
        });

        // Task comment added
        eventBus.on('TASK_COMMENT_ADDED', (data) => {
            this.broadcastToTask(data.taskId, 'task:comment', {
                taskId: data.taskId,
                comment: data.comment
            });
        });

        // Collaboration request
        eventBus.on('COLLABORATION_REQUESTED', (data) => {
            if (data.approverId) {
                this.notifyUser(data.approverId, 'collaboration:pending', {
                    taskId: data.taskId,
                    requesterId: data.requesterId
                });
            }
        });
    }

    /**
     * Send notification to specific user
     */
    notifyUser(userId, event, data) {
        if (!this.io) return;
        this.io.to(`user:${userId}`).emit(event, {
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Broadcast to all users subscribed to a task
     */
    broadcastToTask(taskId, event, data) {
        if (!this.io) return;
        this.io.to(`task:${taskId}`).emit(event, {
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Broadcast to all connected users
     */
    broadcastAll(event, data) {
        if (!this.io) return;
        this.io.emit(event, {
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Get online user count
     */
    getOnlineCount() {
        return this.userSockets.size;
    }

    /**
     * Check if user is online
     */
    isUserOnline(userId) {
        return this.userSockets.has(userId);
    }
}

module.exports = new TaskWebSocket();
