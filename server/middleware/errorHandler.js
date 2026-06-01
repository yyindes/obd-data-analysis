/**
 * Enhanced Global Error Handling Middleware
 * Provides consistent error responses with error codes across the application
 */

// Custom Application Error class
class AppError extends Error {
    constructor(code, statusCode = 500, message = null, details = null) {
        super(message || ERROR_MESSAGES[code] || 'Unknown error');
        this.code = code;
        this.statusCode = statusCode;
        this.details = details;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

// Error code to message mapping (中文)
const ERROR_MESSAGES = {
    // Auth errors (401, 403)
    'AUTH_REQUIRED': '请先登录',
    'AUTH_INVALID_TOKEN': '登录已过期，请重新登录',
    'AUTH_FORBIDDEN': '权限不足',
    'AUTH_USER_NOT_FOUND': '用户不存在',

    // Resource errors (404)
    'TASK_NOT_FOUND': '任务不存在',
    'WORKFLOW_NOT_FOUND': '审批流程不存在',
    'DOCUMENT_NOT_FOUND': '文档不存在',
    'USER_NOT_FOUND': '用户不存在',
    'DEPARTMENT_NOT_FOUND': '部门不存在',
    'PROJECT_NOT_FOUND': '项目不存在',

    // Validation errors (400)
    'VALIDATION_ERROR': '参数验证失败',
    'INVALID_ID': '无效的ID格式',
    'MISSING_REQUIRED_FIELD': '缺少必填字段',
    'INVALID_STATUS': '无效的状态值',

    // Business logic errors (400, 409)
    'TASK_ALREADY_COMPLETED': '任务已完成，无法修改',
    'WORKFLOW_ALREADY_APPROVED': '审批已通过，无法重复审批',
    'CANNOT_DELETE_ACTIVE_TASK': '无法删除进行中的任务',
    'DUPLICATE_ENTRY': '记录已存在',

    // Rate limiting (429)
    'RATE_LIMIT_EXCEEDED': '请求过于频繁，请稍后再试',

    // Server errors (500)
    'DATABASE_ERROR': '数据库错误',
    'INTERNAL_ERROR': '服务器内部错误'
};

// Error code to HTTP status mapping
const ERROR_STATUS = {
    'AUTH_REQUIRED': 401,
    'AUTH_INVALID_TOKEN': 401,
    'AUTH_FORBIDDEN': 403,
    'TASK_NOT_FOUND': 404,
    'WORKFLOW_NOT_FOUND': 404,
    'DOCUMENT_NOT_FOUND': 404,
    'USER_NOT_FOUND': 404,
    'VALIDATION_ERROR': 400,
    'INVALID_ID': 400,
    'TASK_ALREADY_COMPLETED': 409,
    'WORKFLOW_ALREADY_APPROVED': 409,
    'DUPLICATE_ENTRY': 409,
    'RATE_LIMIT_EXCEEDED': 429,
    'DATABASE_ERROR': 500,
    'INTERNAL_ERROR': 500
};

// Helper to create AppError with automatic status code
function createError(code, details = null) {
    const statusCode = ERROR_STATUS[code] || 500;
    return new AppError(code, statusCode, null, details);
}

// Global error handler middleware
const errorHandler = (err, req, res, next) => {
    // Log error with context
    console.error(`[Error] ${req.method} ${req.url}:`, {
        code: err.code || 'UNKNOWN',
        message: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });

    // Handle AppError
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            success: false,
            error: {
                code: err.code,
                message: err.message,
                details: err.details
            },
            timestamp: new Date().toISOString()
        });
    }

    // Handle Multer file upload errors
    if (err.name === 'MulterError') {
        return res.status(400).json({
            success: false,
            error: {
                code: 'FILE_UPLOAD_ERROR',
                message: `文件上传失败: ${err.message}`
            },
            timestamp: new Date().toISOString()
        });
    }

    // Handle validation errors
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: '参数验证失败',
                details: err.errors || err.message
            },
            timestamp: new Date().toISOString()
        });
    }

    // Default error response
    const statusCode = err.status || err.statusCode || 500;
    res.status(statusCode).json({
        success: false,
        error: {
            code: err.code || 'INTERNAL_ERROR',
            message: err.message || '服务器内部错误'
        },
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
        timestamp: new Date().toISOString()
    });
};

// 404 handler for undefined routes
const notFoundHandler = (req, res) => {
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: `接口不存在: ${req.method} ${req.path}`
        },
        timestamp: new Date().toISOString()
    });
};

// Async handler wrapper to catch async errors
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

// Export errorHandler as default for backward compatibility (app.use(errorHandler))
// Also attach extra utilities as properties
errorHandler.AppError = AppError;
errorHandler.createError = createError;
errorHandler.notFoundHandler = notFoundHandler;
errorHandler.asyncHandler = asyncHandler;
errorHandler.ERROR_MESSAGES = ERROR_MESSAGES;
errorHandler.ERROR_STATUS = ERROR_STATUS;

module.exports = errorHandler;
