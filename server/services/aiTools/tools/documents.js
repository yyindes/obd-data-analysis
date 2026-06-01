/**
 * 文档/知识库工具
 * 包含文档搜索、统计、内容获取等功能
 */

const { query, queryOne } = require('../../../db');
const { cleanSummary, extractKeyMetrics, extractReportStructure } = require('../utils/metricsExtractor');

const documentTools = {
    // 搜索文档
    search_documents: {
        description: '搜索知识库文档，支持语义搜索和关键词搜索',
        parameters: ['keyword'],
        execute: async (params, userId) => {
            try {
                const searchQuery = params.keyword || '';
                let results = [];

                // 尝试 RAG 搜索
                try {
                    const { hybridSearch, getIndexStatus } = require('../../rag');
                    const status = await getIndexStatus();

                    if (status.indexed > 0) {
                        const ragResults = await hybridSearch(searchQuery, 5, userId);
                        if (ragResults && ragResults.length > 0) {
                            const docIds = [...new Set(ragResults.map(r => r.doc_id))];
                            const placeholders = docIds.map((_, i) => `$${i + 1}`).join(',');
                            const docs = await query(`
                    SELECT d.id, d.title, d.content, d.tags, c.name as category_name, u.username as author,
                           d.created_at, d.is_private, d.author_id, d.source_module, d.source_id
                    FROM documents d
                    LEFT JOIN categories c ON d.category_id = c.id
                    LEFT JOIN users u ON d.author_id = u.id
                    WHERE d.id IN (${placeholders})
                  `, docIds);

                            const docMap = new Map(docs.map(d => [d.id, d]));
                            results = ragResults
                                .filter(r => docMap.has(r.doc_id))
                                .map(r => {
                                    const doc = docMap.get(r.doc_id);
                                    return {
                                        id: doc.id,
                                        title: doc.title,
                                        summary: cleanSummary(r.chunk_text, 500),
                                        category: doc.category_name,
                                        author: doc.author,
                                        score: r.score
                                    };
                                });
                        }
                    }
                } catch (e) {
                    console.log('[search_documents] RAG搜索失败:', e.message);
                }

                // 回退到关键词搜索
                if (results.length === 0) {
                    const keyword = `%${searchQuery}%`;
                    const docs = await query(`
            SELECT d.id, d.title, d.content, d.tags, c.name as category_name, u.username as author,
                   d.created_at, d.is_private, d.author_id, d.source_module, d.source_id
            FROM documents d
            LEFT JOIN categories c ON d.category_id = c.id
            LEFT JOIN users u ON d.author_id = u.id
            WHERE (d.title ILIKE $1 OR d.content ILIKE $1 OR d.tags ILIKE $1)
              AND (
                d.is_private = 0 
                OR d.author_id = $2
                OR (SELECT position FROM users WHERE id = $2) IN ('部长', '副总经理', '总经理', '董事长')
                OR (
                    d.source_module = 'tasks' AND (
                        EXISTS (SELECT 1 FROM tasks t WHERE t.id = d.source_id AND (t.assignee_id = $2 OR t.creator_id = $2))
                        OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = d.source_id AND tc.collaborator_id = $2 AND tc.status = 'approved')
                    )
                )
                OR (
                    d.source_module = 'projects' AND (
                        EXISTS (SELECT 1 FROM projects p WHERE p.id = d.source_id AND (p.manager_id = $2 OR p.created_by = $2))
                        OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = d.source_id AND pm.user_id = $2)
                    )
                )
              )
            ORDER BY d.updated_at DESC
            LIMIT 5
          `, [keyword, userId]);

                    results = docs.map(d => ({
                        id: d.id,
                        title: d.title,
                        summary: cleanSummary(d.content, 500),
                        category: d.category_name,
                        author: d.author
                    }));
                }

                return {
                    success: true,
                    data: results,
                    message: results.length > 0 ? `找到 ${results.length} 篇相关文档` : '未找到相关文档'
                };
            } catch (error) {
                console.error('search_documents error:', error);
                return { success: false, message: '搜索文档时出错: ' + error.message };
            }
        }
    },

    // 获取文档内容
    get_document_content: {
        description: '获取指定文档的完整内容',
        parameters: ['doc_id', 'title'],
        execute: async (params, userId) => {
            try {
                let doc = null;

                if (params.doc_id) {
                    doc = await queryOne(`
            SELECT d.id, d.title, d.content, d.tags, c.name as category_name, d.created_at,
                   d.is_private, d.author_id, d.source_module, d.source_id
            FROM documents d
            LEFT JOIN categories c ON d.category_id = c.id
            WHERE d.id = $1
          `, [params.doc_id]);
                } else if (params.title) {
                    doc = await queryOne(`
            SELECT d.id, d.title, d.content, d.tags, c.name as category_name, d.created_at,
                   d.is_private, d.author_id, d.source_module, d.source_id
            FROM documents d
            LEFT JOIN categories c ON d.category_id = c.id
            WHERE d.title ILIKE $1
            ORDER BY d.created_at DESC
            LIMIT 1
          `, [`%${params.title}%`]);
                }

                if (!doc) {
                    return { success: false, message: '未找到该文档' };
                }

                // Security Check
                if (doc.is_private) {
                    const dbUser = await queryOne('SELECT position FROM users WHERE id = $1', [userId]);
                    const isExecutive = ['部长', '副总经理', '总经理', '董事长'].includes(dbUser?.position);
                    let hasAccess = (doc.author_id === userId) || isExecutive;

                    if (!hasAccess && doc.source_module === 'tasks' && doc.source_id) {
                        const task = await queryOne('SELECT assignee_id, creator_id FROM tasks WHERE id = $1', [doc.source_id]);
                        if (task?.assignee_id === userId || task?.creator_id === userId) hasAccess = true;

                        if (!hasAccess) {
                            const collab = await queryOne(
                                'SELECT 1 FROM task_collaborations WHERE task_id = $1 AND collaborator_id = $2 AND status = $3',
                                [doc.source_id, userId, 'approved']
                            );
                            if (collab) hasAccess = true;
                        }
                    }

                    if (!hasAccess && doc.source_module === 'projects' && doc.source_id) {
                        const project = await queryOne('SELECT manager_id, created_by FROM projects WHERE id = $1', [doc.source_id]);
                        if (project?.manager_id === userId || project?.created_by === userId) hasAccess = true;
                        if (!hasAccess) {
                            const member = await queryOne('SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2', [doc.source_id, userId]);
                            if (member) hasAccess = true;
                        }
                    }

                    if (!hasAccess) {
                        return { success: false, message: '您没有权限查看此私有成果文档' };
                    }
                }

                return {
                    success: true,
                    data: {
                        id: doc.id,
                        title: doc.title,
                        category: doc.category_name,
                        content: (doc.content || '').substring(0, 8000)
                    },
                    message: `已获取文档「${doc.title}」的内容`
                };
            } catch (error) {
                console.error('get_document_content error:', error);
                return { success: false, message: '获取文档内容时出错: ' + error.message };
            }
        }
    },

    // 获取文档统计
    get_documents_stats: {
        description: '统计知识库文档数量，包括周报期数、文档总数、分类统计等',
        parameters: ['type'],
        execute: async (params, userId) => {
            try {
                const securityClause = `
                    AND (
                        d.is_private = 0 
                        OR d.author_id = $1 
                        OR (SELECT position FROM users WHERE id = $1) IN ('部长', '副总经理', '总经理', '董事长')
                        OR (
                            d.source_module = 'tasks' AND (
                                EXISTS (SELECT 1 FROM tasks t WHERE t.id = d.source_id AND t.assignee_id = $1)
                                OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = d.source_id AND tc.collaborator_id = $1 AND tc.status = 'approved')
                            )
                        )
                    )
                `;

                // 获取总文档数
                const totalDocs = await queryOne(`SELECT COUNT(*) as count FROM documents d WHERE 1=1 ${securityClause}`, [userId]);

                // 按分类统计
                const byCategory = await query(`
          SELECT c.name as category, COUNT(d.id) as count
          FROM documents d
          LEFT JOIN categories c ON d.category_id = c.id
          WHERE 1=1 ${securityClause}
          GROUP BY c.name
          ORDER BY count DESC
        `, [userId]);

                // 统计周报期数
                const reports = await query(`
          SELECT title FROM documents d
          WHERE (title LIKE '%周报%' OR title LIKE '%第%期%')
          ${securityClause}
          ORDER BY created_at DESC
        `, [userId]);

                // 提取期数信息
                const periods = [];
                for (const r of reports) {
                    const match = r.title.match(/第(\d+)期/);
                    const totalMatch = r.title.match(/总第(\d+)期/);
                    if (match) {
                        periods.push({
                            period: parseInt(match[1]),
                            totalPeriod: totalMatch ? parseInt(totalMatch[1]) : null,
                            title: r.title
                        });
                    }
                }

                // 按报告类型分类
                const activityReports = periods.filter(p => /活动水平/.test(p.title));
                const pollutionReports = periods.filter(p => /污染防治|攻坚/.test(p.title));

                const stats = {
                    total_documents: parseInt(totalDocs?.count || 0),
                    by_category: byCategory,
                    weekly_reports: {
                        total: reports.length,
                        activity_reports: { count: activityReports.length },
                        pollution_reports: { count: pollutionReports.length }
                    }
                };

                let message = `知识库共有 ${stats.total_documents} 篇文档`;
                if (reports.length > 0) {
                    message += `，其中周报 ${reports.length} 篇`;
                }

                return {
                    success: true,
                    data: stats,
                    message: message
                };
            } catch (error) {
                console.error('get_documents_stats error:', error);
                return { success: false, message: '统计文档时出错: ' + error.message };
            }
        }
    },

    // 获取 Watcher 分析的智能洞察
    get_document_insights: {
        description: '获取文档的AI分析结果(关键指标/摘要/异常分)。用于快速回答趋势或统计问题，无需重新阅读全文。',
        parameters: ['doc_id', 'title_keyword', 'min_anomaly_score', 'limit'],
        execute: async (params, userId) => {
            try {
                const { doc_id, title_keyword, min_anomaly_score, limit = 5 } = params;
                let whereClause = 'WHERE 1=1';
                const args = [];

                if (doc_id) {
                    args.push(doc_id);
                    whereClause += ` AND di.doc_id = $${args.length}`;
                }

                if (title_keyword) {
                    args.push(`%${title_keyword}%`);
                    whereClause += ` AND d.title ILIKE $${args.length}`;
                }

                if (min_anomaly_score) {
                    args.push(min_anomaly_score);
                    whereClause += ` AND di.anomaly_score >= $${args.length}`;
                }

                const securityClause = `
                    AND (
                        d.is_private = 0 
                        OR d.author_id = $${args.length + 1}
                        OR (SELECT position FROM users WHERE id = $${args.length + 1}) IN ('部长', '副总经理', '总经理', '董事长')
                        OR (
                            d.source_module = 'tasks' AND (
                                EXISTS (SELECT 1 FROM tasks t WHERE t.id = d.source_id AND (t.assignee_id = $${args.length + 1} OR t.creator_id = $${args.length + 1}))
                                OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = d.source_id AND tc.collaborator_id = $${args.length + 1} AND tc.status = 'approved')
                            )
                        )
                        OR (
                            d.source_module = 'projects' AND (
                                EXISTS (SELECT 1 FROM projects p WHERE p.id = d.source_id AND (p.manager_id = $${args.length + 1} OR p.created_by = $${args.length + 1}))
                                OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = d.source_id AND pm.user_id = $${args.length + 1})
                            )
                        )
                    )
                `;

                const insights = await query(`
                    SELECT di.id, di.doc_id, di.analysis_json, di.summary, di.anomaly_score, di.metrics, di.key_findings, di.created_at,
                           d.title, d.created_at as doc_created_at
                    FROM document_insights di
                    JOIN documents d ON di.doc_id::text = d.id::text
                    ${whereClause}
                    ${securityClause}
                    ORDER BY d.created_at DESC LIMIT ${limit}
                `, [...args, userId]);

                if (insights.length === 0) {
                    return { success: false, message: '未找到相关的智能分析记录。可能文档尚未被 Watcher 巡检。' };
                }

                return {
                    success: true,
                    data: insights.map(i => ({
                        doc_id: i.doc_id,
                        title: i.title,
                        summary: i.summary,
                        score: i.anomaly_score,
                        metrics: i.metrics || i.analysis_json?.metrics || {},
                        key_findings: i.key_findings ? i.key_findings.split('\n') : (i.analysis_json?.key_findings || []),
                        date: i.doc_created_at
                    })),
                    message: `获取 ${insights.length} 条智能洞察数据`
                };
            } catch (error) {
                return { success: false, message: '查询洞察失败: ' + error.message };
            }
        }
    },

    // 获取最新周报
    get_latest_report: {
        description: '获取周报的完整内容。默认获取最新一期，也可以指定期数如period_number=27获取第27期',
        parameters: ['report_type', 'period_number'],
        execute: async (params, userId) => {
            try {
                const reportType = params.report_type || 'all';
                const periodNumber = params.period_number;

                // 如果指定了期数，直接按期数查询
                if (periodNumber) {
                    const doc = await queryOne(`
            SELECT d.id, d.title, d.content, d.is_private, d.author_id, d.source_module, d.source_id
            FROM documents d
            WHERE d.title ILIKE $1 AND d.content IS NOT NULL AND LENGTH(d.content) > 100
            ORDER BY d.created_at DESC 
            LIMIT 1
          `, [`%第${periodNumber}期%`]);

                    if (doc && doc.content) {
                        // Security Check
                        if (doc.is_private) {
                            const dbUser = await queryOne('SELECT position FROM users WHERE id = $1', [userId]);
                            const isExecutive = ['部长', '副总经理', '总经理', '董事长'].includes(dbUser?.position);
                            let hasAccess = (doc.author_id === userId) || isExecutive;

                            if (!hasAccess && doc.source_module === 'tasks' && doc.source_id) {
                                const task = await queryOne('SELECT assignee_id, creator_id FROM tasks WHERE id = $1', [doc.source_id]);
                                if (task?.assignee_id === userId || task?.creator_id === userId) hasAccess = true;
                                if (!hasAccess) {
                                    const collab = await queryOne(
                                        'SELECT 1 FROM task_collaborations WHERE task_id = $1 AND collaborator_id = $2 AND status = $3',
                                        [doc.source_id, userId, 'approved']
                                    );
                                    if (collab) hasAccess = true;
                                }
                            }

                            if (!hasAccess && doc.source_module === 'projects' && doc.source_id) {
                                const member = await queryOne('SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2', [doc.source_id, userId]);
                                if (member) hasAccess = true;
                            }

                            if (!hasAccess) {
                                return { success: false, message: '您没有权限查看此私有成果文档' };
                            }
                        }

                        const metrics = extractKeyMetrics(doc.content);
                        return {
                            success: true,
                            data: {
                                doc_id: doc.id,
                                title: doc.title,
                                period: metrics.period || periodNumber,
                                metrics: metrics
                            },
                            message: `成功获取第${periodNumber}期周报`
                        };
                    } else {
                        return { success: false, message: `未找到第${periodNumber}期周报` };
                    }
                }

                const securityClause = `
                    AND (
                        d.is_private = 0 
                        OR d.author_id = $1 
                        OR (SELECT position FROM users WHERE id = $1) IN ('部长', '副总经理', '总经理', '董事长')
                        OR (
                            d.source_module = 'tasks' AND (
                                EXISTS (SELECT 1 FROM tasks t WHERE t.id = d.source_id AND t.assignee_id = $1)
                                OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = d.source_id AND tc.collaborator_id = $1 AND tc.status = 'approved')
                            )
                        )
                    )
                `;

                // 未指定期数，获取最新一期
                let whereClause = "(d.title LIKE '%周报%' OR d.title LIKE '%第%期%')";
                if (reportType === 'activity') {
                    whereClause += " AND d.title LIKE '%活动水平%'";
                } else if (reportType === 'pollution') {
                    whereClause += " AND (d.title LIKE '%污染防治%' OR d.title LIKE '%攻坚%')";
                }

                const allReports = await query(`
          SELECT d.id, d.title, d.content, d.created_at
          FROM documents d
          WHERE ${whereClause} AND d.content IS NOT NULL AND d.content != ''
          ${securityClause}
        `, [userId]);

                if (!allReports || allReports.length === 0) {
                    return { success: false, message: '未找到相关周报' };
                }

                // 从标题中提取期数并排序
                const reportsWithPeriod = allReports.map(r => {
                    const periodMatch = r.title.match(/第(\d+)期/);
                    const totalMatch = r.title.match(/总第(\d+)期/);
                    return {
                        ...r,
                        periodNum: periodMatch ? parseInt(periodMatch[1]) : 0,
                        totalPeriodNum: totalMatch ? parseInt(totalMatch[1]) : 0
                    };
                });

                // 按期数降序排列
                reportsWithPeriod.sort((a, b) => {
                    if (b.totalPeriodNum !== a.totalPeriodNum) return b.totalPeriodNum - a.totalPeriodNum;
                    return b.periodNum - a.periodNum;
                });

                const latestReport = reportsWithPeriod[0];
                const metrics = extractKeyMetrics(latestReport.content || '');
                const structure = extractReportStructure(latestReport.content || '', latestReport.title);

                return {
                    success: true,
                    data: {
                        title: latestReport.title,
                        period: structure.period || latestReport.periodNum.toString(),
                        totalPeriod: structure.totalPeriod || latestReport.totalPeriodNum.toString(),
                        reportType: structure.reportType,
                        content: (latestReport.content || '').substring(0, 10000),
                        metrics: metrics
                    },
                    message: `已获取最新周报「${latestReport.title}」`
                };
            } catch (error) {
                console.error('get_latest_report error:', error);
                return { success: false, message: '获取最新周报时出错: ' + error.message };
            }
        }
    }
};

module.exports = documentTools;
