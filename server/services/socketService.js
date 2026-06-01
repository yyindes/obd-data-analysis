/**
 * WebSocket 服务 (Socket.io)
 * 实时通信功能
 */

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let io = null;
const JWT_SECRET = process.env.JWT_SECRET || 'obd-dev-jwt-secret-change-me';

// 在线用户管理
const onlineUsers = new Map(); // userId -> Set<socketId>
const socketToUser = new Map(); // socketId -> userId

/**
 * 初始化 Socket.io
 * @param {http.Server} server HTTP 服务器
 */
function initSocketIO(server) {
    io = new Server(server, {
        cors: {
            origin: process.env.CORS_ORIGIN || '*',
            methods: ['GET', 'POST'],
            credentials: true
        },
        pingTimeout: 60000,
        pingInterval: 25000
    });

    // 认证中间件
    io.use((socket, next) => {
        const token = socket.handshake.auth.token || socket.handshake.query.token;

        if (!token) {
            return next(new Error('认证失败: 未提供 Token'));
        }

        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            socket.userId = decoded.id;
            socket.username = decoded.username;
            socket.role = decoded.role;
            next();
        } catch (error) {
            next(new Error('认证失败: Token 无效'));
        }
    });

    // 连接处理
    io.on('connection', (socket) => {
        const userId = socket.userId;
        console.log(`[Socket.io] 用户连接: ${socket.username} (${socket.id})`);

        // 记录在线用户
        if (!onlineUsers.has(userId)) {
            onlineUsers.set(userId, new Set());
        }
        onlineUsers.get(userId).add(socket.id);
        socketToUser.set(socket.id, userId);

        // 加入用户专属房间
        socket.join(`user:${userId}`);

        // 广播在线状态
        broadcastOnlineUsers();

        // ============ 事件处理 ============

        // 加入项目房间
        socket.on('project:join', (projectId) => {
            socket.join(`project:${projectId}`);
            console.log(`[Socket.io] ${socket.username} 加入项目 ${projectId}`);
        });

        // 离开项目房间
        socket.on('project:leave', (projectId) => {
            socket.leave(`project:${projectId}`);
        });

        // 任务状态变更
        socket.on('task:update', (data) => {
            if (data.projectId) {
                io.to(`project:${data.projectId}`).emit('task:changed', {
                    ...data,
                    updatedBy: socket.username
                });
            }
        });

        // 用户正在输入
        socket.on('typing:start', (data) => {
            if (data.conversationId) {
                socket.to(`conversation:${data.conversationId}`).emit('user:typing', {
                    userId,
                    username: socket.username
                });
            }
        });

        // 停止输入
        socket.on('typing:stop', (data) => {
            if (data.conversationId) {
                socket.to(`conversation:${data.conversationId}`).emit('user:stopped_typing', {
                    userId
                });
            }
        });

        // 断开连接
        socket.on('disconnect', (reason) => {
            console.log(`[Socket.io] 用户断开: ${socket.username} (${reason})`);

            // 清理用户记录
            const userSockets = onlineUsers.get(userId);
            if (userSockets) {
                userSockets.delete(socket.id);
                if (userSockets.size === 0) {
                    onlineUsers.delete(userId);
                }
            }
            socketToUser.delete(socket.id);

            // 广播在线状态
            broadcastOnlineUsers();
        });
    });

    console.log('[Socket.io] ✅ WebSocket 服务已初始化');
    return io;
}

/**
 * 广播在线用户列表
 */
function broadcastOnlineUsers() {
    if (!io) return;

    const users = Array.from(onlineUsers.keys());
    io.emit('users:online', { count: users.length, users });
}

/**
 * 向指定用户发送通知
 * @param {number} userId 用户ID
 * @param {string} event 事件名
 * @param {any} data 数据
 */
function notifyUser(userId, event, data) {
    if (!io) return false;
    io.to(`user:${userId}`).emit(event, data);
    return true;
}

/**
 * 向项目成员广播
 */
function notifyProject(projectId, event, data) {
    if (!io) return false;
    io.to(`project:${projectId}`).emit(event, data);
    return true;
}

/**
 * 全局广播
 */
function broadcast(event, data) {
    if (!io) return false;
    io.emit(event, data);
    return true;
}

/**
 * 获取在线用户列表
 */
function getOnlineUsers() {
    return Array.from(onlineUsers.keys());
}

/**
 * 检查用户是否在线
 */
function isUserOnline(userId) {
    return onlineUsers.has(userId);
}

/**
 * 获取 Socket.io 实例
 */
function getIO() {
    return io;
}

module.exports = {
    initSocketIO,
    getIO,
    notifyUser,
    notifyProject,
    broadcast,
    getOnlineUsers,
    isUserOnline
};
