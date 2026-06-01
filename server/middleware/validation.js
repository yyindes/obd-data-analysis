/**
 * Input Validation Middleware
 * 使用 Joi 进行请求数据验证
 */

const Joi = require('joi');

/**
 * 验证中间件工厂
 * @param {Joi.Schema} schema Joi 验证模式
 * @param {string} property 要验证的属性 ('body', 'query', 'params')
 */
function validate(schema, property = 'body') {
    return (req, res, next) => {
        const { error, value } = schema.validate(req[property], {
            abortEarly: false,
            stripUnknown: true
        });

        if (error) {
            const errors = error.details.map(detail => ({
                field: detail.path.join('.'),
                message: detail.message
            }));

            return res.status(400).json({
                error: '请求参数验证失败',
                details: errors
            });
        }

        // 替换为验证后的值（已清理）
        req[property] = value;
        next();
    };
}

// ============================================
// 通用验证规则
// ============================================

const rules = {
    // ID 验证
    id: Joi.alternatives().try(
        Joi.number().integer().positive(),
        Joi.string().uuid()
    ),

    // 分页
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),

    // 排序
    sort: Joi.string().max(50),
    order: Joi.string().valid('asc', 'desc').default('desc'),

    // 搜索
    search: Joi.string().max(200).allow(''),
    keyword: Joi.string().max(100).allow(''),

    // 日期
    date: Joi.date().iso(),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso(),

    // 文本
    title: Joi.string().min(1).max(200),
    content: Joi.string().max(100000),
    description: Joi.string().max(5000),

    // 邮箱和手机
    email: Joi.string().email(),
    phone: Joi.string().pattern(/^1[3-9]\d{9}$/),

    // 密码
    password: Joi.string().min(6).max(100),

    // 状态
    status: Joi.string().max(50)
};

// ============================================
// 预定义 Schemas
// ============================================

const schemas = {
    // 认证
    login: Joi.object({
        username: Joi.string().required(),
        password: Joi.string().required()
    }),

    register: Joi.object({
        username: Joi.string().min(3).max(50).required(),
        email: rules.email.required(),
        password: rules.password.required(),
        real_name: Joi.string().max(50),
        phone: rules.phone,
        department_id: Joi.number().integer(),
        position: Joi.string().max(100)
    }),

    // 分页查询
    pagination: Joi.object({
        page: rules.page,
        limit: rules.limit,
        sort: rules.sort,
        order: rules.order,
        search: rules.search
    }),

    // 文档
    createDocument: Joi.object({
        title: rules.title.required(),
        content: rules.content,
        category_id: Joi.number().integer(),
        is_public: Joi.boolean().default(false),
        tags: Joi.array().items(Joi.string().max(50))
    }),

    updateDocument: Joi.object({
        title: rules.title,
        content: rules.content,
        category_id: Joi.number().integer(),
        is_public: Joi.boolean(),
        tags: Joi.array().items(Joi.string().max(50))
    }),

    // 任务
    createTask: Joi.object({
        title: rules.title.required(),
        description: rules.description,
        priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium'),
        due_date: rules.date,
        assignee_id: Joi.number().integer(),
        project_id: Joi.number().integer()
    }),

    updateTask: Joi.object({
        title: rules.title,
        description: rules.description,
        status: Joi.string().valid('pending', 'in_progress', 'completed', 'cancelled'),
        priority: Joi.string().valid('low', 'medium', 'high', 'urgent'),
        progress: Joi.number().integer().min(0).max(100),
        due_date: rules.date
    }),

    // 日程
    createSchedule: Joi.object({
        title: rules.title.required(),
        start_time: rules.date.required(),
        end_time: rules.date.required(),
        location: Joi.string().max(200),
        description: rules.description,
        is_all_day: Joi.boolean().default(false),
        reminder: Joi.number().integer()
    }),

    // AI 聊天
    aiChat: Joi.object({
        message: Joi.string().min(1).max(10000).required(),
        history: Joi.array().items(Joi.object({
            role: Joi.string().valid('user', 'assistant', 'system'),
            content: Joi.string()
        })),
        conversationId: Joi.string().uuid(),
        model: Joi.string().max(50),
        mode: Joi.string().max(50),
        userLocation: Joi.string().max(100)
    }),

    // 邮件
    sendEmail: Joi.object({
        to: Joi.alternatives().try(
            rules.email,
            Joi.array().items(rules.email)
        ).required(),
        subject: Joi.string().min(1).max(200).required(),
        body: Joi.string().max(100000).required(),
        cc: Joi.array().items(rules.email),
        bcc: Joi.array().items(rules.email)
    }),

    // 项目
    createProject: Joi.object({
        name: Joi.string().min(1).max(200).required(),
        description: rules.description,
        start_date: rules.date,
        end_date: rules.date,
        status: Joi.string().valid('planning', 'in_progress', 'completed', 'on_hold'),
        manager_id: Joi.number().integer()
    }),

    // ID 参数
    idParam: Joi.object({
        id: rules.id.required()
    })
};

// ============================================
// 便捷验证函数
// ============================================

const validateBody = (schema) => validate(schema, 'body');
const validateQuery = (schema) => validate(schema, 'query');
const validateParams = (schema) => validate(schema, 'params');

module.exports = {
    validate,
    validateBody,
    validateQuery,
    validateParams,
    schemas,
    rules,
    Joi
};
