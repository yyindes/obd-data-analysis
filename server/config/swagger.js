/**
 * Swagger API 文档配置
 */

const swaggerJsDoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'AI-OA 智能办公系统 API',
            version: '2.0.0',
            description: '成都机动车环保技术有限公司智能办公系统 API 文档',
            contact: {
                name: 'API Support',
                email: 'support@cdmep.com'
            }
        },
        servers: [
            {
                url: '/api',
                description: '开发服务器'
            }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'
                }
            },
            schemas: {
                Error: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' }
                    }
                },
                Pagination: {
                    type: 'object',
                    properties: {
                        page: { type: 'integer', default: 1 },
                        limit: { type: 'integer', default: 20 },
                        total: { type: 'integer' },
                        totalPages: { type: 'integer' }
                    }
                },
                User: {
                    type: 'object',
                    properties: {
                        id: { type: 'integer' },
                        username: { type: 'string' },
                        email: { type: 'string', format: 'email' },
                        real_name: { type: 'string' },
                        role: { type: 'string', enum: ['user', 'admin', 'superadmin'] },
                        department_id: { type: 'integer' },
                        position: { type: 'string' },
                        avatar: { type: 'string' },
                        created_at: { type: 'string', format: 'date-time' }
                    }
                },
                Document: {
                    type: 'object',
                    properties: {
                        id: { type: 'integer' },
                        title: { type: 'string' },
                        content: { type: 'string' },
                        category_id: { type: 'integer' },
                        creator_id: { type: 'integer' },
                        is_public: { type: 'boolean' },
                        views: { type: 'integer' },
                        created_at: { type: 'string', format: 'date-time' },
                        updated_at: { type: 'string', format: 'date-time' }
                    }
                },
                Task: {
                    type: 'object',
                    properties: {
                        id: { type: 'integer' },
                        title: { type: 'string' },
                        description: { type: 'string' },
                        status: { type: 'string', enum: ['pending', 'in_progress', 'completed', 'cancelled'] },
                        priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
                        progress: { type: 'integer', minimum: 0, maximum: 100 },
                        due_date: { type: 'string', format: 'date-time' },
                        assignee_id: { type: 'integer' },
                        creator_id: { type: 'integer' }
                    }
                },
                AIMessage: {
                    type: 'object',
                    properties: {
                        role: { type: 'string', enum: ['user', 'assistant', 'system'] },
                        content: { type: 'string' }
                    }
                }
            }
        },
        security: [{ bearerAuth: [] }],
        tags: [
            { name: 'Auth', description: '认证相关' },
            { name: 'Documents', description: '知识库/文档管理' },
            { name: 'Tasks', description: '任务管理' },
            { name: 'Schedules', description: '日程管理' },
            { name: 'Projects', description: '项目管理' },
            { name: 'AI', description: 'AI 助手' },
            { name: 'HR', description: '人事管理' },
            { name: 'Finance', description: '财务管理' },
            { name: 'Admin', description: '行政管理' },
            { name: 'Settings', description: '系统设置' }
        ]
    },
    apis: ['./routes/*.js'] // 扫描路由文件中的注释
};

const swaggerSpec = swaggerJsDoc(options);

/**
 * 设置 Swagger UI
 * @param {Express} app Express 应用
 */
function setupSwagger(app) {
    // Swagger UI
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
        customCss: '.swagger-ui .topbar { display: none }',
        customSiteTitle: 'AI-OA API 文档'
    }));

    // JSON 格式的 Swagger 规范
    app.get('/api-docs.json', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(swaggerSpec);
    });

    console.log('[Swagger] ✅ API 文档已启用: /api-docs');
}

module.exports = {
    setupSwagger,
    swaggerSpec
};
