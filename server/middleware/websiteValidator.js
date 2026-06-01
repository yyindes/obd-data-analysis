/**
 * 企业级输入验证中间件
 * 使用Joi进行请求参数验证
 */

/**
 * 官网模块验证规则
 */
const websiteValidators = {
    // 轮播图验证
    banner: {
        create: (data) => {
            const errors = [];
            if (!data.image_url) errors.push('图片URL不能为空');
            if (data.title && data.title.length > 100) errors.push('标题不能超过100字符');
            if (data.subtitle && data.subtitle.length > 200) errors.push('副标题不能超过200字符');
            if (data.sort_order !== undefined && (isNaN(data.sort_order) || data.sort_order < 0)) {
                errors.push('排序值必须为非负整数');
            }
            return errors.length > 0 ? { valid: false, errors } : { valid: true };
        },
        update: (data) => websiteValidators.banner.create(data)
    },

    // 新闻验证
    news: {
        create: (data) => {
            const errors = [];
            if (!data.title) errors.push('标题不能为空');
            if (data.title && data.title.length > 200) errors.push('标题不能超过200字符');
            if (!data.category) errors.push('分类不能为空');
            const validCategories = ['company', 'industry', 'notifications', 'party', 'testing', 'innovation', 'integrity', 'activities', 'learning'];
            if (data.category && !validCategories.includes(data.category)) {
                errors.push(`无效的分类: ${data.category}`);
            }
            if (data.summary && data.summary.length > 500) errors.push('摘要不能超过500字符');
            return errors.length > 0 ? { valid: false, errors } : { valid: true };
        },
        update: (data) => {
            // 更新时字段可选
            const errors = [];
            if (data.title !== undefined && !data.title) errors.push('标题不能为空');
            if (data.title && data.title.length > 200) errors.push('标题不能超过200字符');
            return errors.length > 0 ? { valid: false, errors } : { valid: true };
        }
    },

    // 公示验证
    disclosure: {
        create: (data) => {
            const errors = [];
            if (!data.title) errors.push('标题不能为空');
            if (data.title && data.title.length > 300) errors.push('标题不能超过300字符');
            if (!data.type) errors.push('类型不能为空');
            const validTypes = ['procurement', 'recruitment', 'lease', 'other'];
            if (data.type && !validTypes.includes(data.type)) {
                errors.push(`无效的类型: ${data.type}`);
            }
            return errors.length > 0 ? { valid: false, errors } : { valid: true };
        },
        update: (data) => websiteValidators.disclosure.create(data)
    },

    // 批量操作验证
    batchDelete: (data) => {
        const errors = [];
        if (!data.ids || !Array.isArray(data.ids)) errors.push('ids必须是数组');
        if (data.ids && data.ids.length === 0) errors.push('ids不能为空');
        if (data.ids && data.ids.length > 100) errors.push('单次批量删除不能超过100条');
        return errors.length > 0 ? { valid: false, errors } : { valid: true };
    },

    // 分页参数验证
    pagination: (query) => {
        const page = parseInt(query.page) || 1;
        const limit = parseInt(query.limit) || 20;

        return {
            page: Math.max(1, page),
            limit: Math.min(100, Math.max(1, limit)) // 限制1-100
        };
    }
};

/**
 * 验证中间件工厂
 */
function validateRequest(module, action) {
    return (req, res, next) => {
        const validator = websiteValidators[module]?.[action];
        if (!validator) {
            return next(); // 没有验证器则跳过
        }

        const data = action === 'pagination' ? req.query : req.body;
        const result = validator(data);

        if (result.valid === false) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: result.errors
            });
        }

        // 对于分页，注入处理后的参数
        if (action === 'pagination') {
            req.pagination = result;
        }

        next();
    };
}

/**
 * XSS清理 (简易版)
 */
function sanitizeHtml(input) {
    if (typeof input !== 'string') return input;
    // 移除script标签
    return input.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/on\w+\s*=/gi, 'data-disabled=');
}

/**
 * 清理请求体中的HTML
 */
function sanitizeRequestBody(req, res, next) {
    if (req.body) {
        const fieldsToSanitize = ['title', 'subtitle', 'summary'];
        fieldsToSanitize.forEach(field => {
            if (req.body[field]) {
                req.body[field] = sanitizeHtml(req.body[field]);
            }
        });
    }
    next();
}

/**
 * 统一响应格式封装
 */
function wrapResponse(res) {
    const originalJson = res.json.bind(res);

    res.success = (data, message = 'Success') => {
        return originalJson({
            success: true,
            data,
            message
        });
    };

    res.error = (message, statusCode = 400, details = null) => {
        res.status(statusCode);
        return originalJson({
            success: false,
            error: message,
            details
        });
    };

    return res;
}

function responseWrapper(req, res, next) {
    wrapResponse(res);
    next();
}

module.exports = {
    websiteValidators,
    validateRequest,
    sanitizeHtml,
    sanitizeRequestBody,
    responseWrapper,
    wrapResponse
};
