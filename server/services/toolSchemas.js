/**
 * 工具 Schema 定义 - OpenAI Function Calling 格式
 * 用于 ReAct Agent 的工具调用
 * 
 * 完整版本：包含所有 45 个工具的 Schema
 */

// ============ 完整工具 Schema 列表 ============

const TOOL_SCHEMAS = [
    // ============ 记忆管理 (Phase 2) ============
    {
        name: 'save_memory',
        description: '【重要】保存关于用户的关键信息。当用户提到个人偏好、工作角色、重要事实时调用。例如："用户负责柴油车项目"、"用户喜欢看图表"。不要保存临时性信息。',
        parameters: {
            type: 'object',
            properties: {
                content: { type: 'string', description: '要记住的事实，使用陈述句' },
                category: { type: 'string', description: '类别: preference(偏好), fact(事实), summary(总结)', enum: ['preference', 'fact', 'summary'] }
            },
            required: ['content']
        }
    },
    {
        name: 'create_new_tool',
        description: '【高级】创建新工具。仅供 TOOL_BUILDER 使用。代码必须是完整的 CommonJS 模块导出格式，包含 name, description, parameters 和 execute 函数。',
        parameters: {
            type: 'object',
            properties: {
                name: { type: 'string', description: '工具名称 (英文, 下划线)' },
                description: { type: 'string', description: '工具用途描述' },
                code: { type: 'string', description: '完整的JS代码 (module.exports = { ... })' }
            },
            required: ['name', 'description', 'code']
        }
    },
    {
        name: 'read_file',
        description: '读取服务器上的源码文件（Debug用）。输入相对路径 (如 scripts/test.js)。',
        parameters: {
            type: 'object',
            properties: {
                filePath: { type: 'string', description: '文件路径' }
            },
            required: ['filePath']
        }
    },
    {
        name: 'patch_code',
        description: '应用代码补丁。原理是将文件中的 oldContent 替换为 newContent。请确保 oldContent 上下文足够独特且匹配准确。',
        parameters: {
            type: 'object',
            properties: {
                filePath: { type: 'string', description: '目标文件路径' },
                oldContent: { type: 'string', description: '要被替换的原代码块（精确匹配）' },
                newContent: { type: 'string', description: '新的代码块' }
            },
            required: ['filePath', 'oldContent', 'newContent']
        }
    },
    // ==================== 文档管理 ====================
    {
        name: 'search_documents',
        description: '搜索知识库文档。当用户需要查找资料时使用。\n【重要】搜索词必须包含完整上下文。例如用户问"那汽油车呢"时，必须搜索"汽油车排放标准"而不是"汽油车"。将"它"、"这个"、"去年"等指代词替换为具体的实体和年份。',
        parameters: {
            type: 'object',
            properties: {
                keyword: { type: 'string', description: '完整的搜索关键词，包含实体、年份、属性等上下文信息' }
            },
            required: ['keyword']
        }
    },
    {
        name: 'get_document_content',
        description: '获取指定文档的完整内容。需要先通过 search_documents 获取文档ID。',
        parameters: {
            type: 'object',
            properties: {
                doc_id: { type: 'string', description: '文档ID（UUID格式）' },
                title: { type: 'string', description: '文档标题（模糊匹配），与doc_id二选一' }
            },
            required: []
        }
    },
    {
        name: 'get_documents_stats',
        description: '统计知识库文档数量，包括周报期数、文档总数、分类统计等。',
        parameters: {
            type: 'object',
            properties: {
                type: { type: 'string', description: '可选，指定统计类型' }
            },
            required: []
        }
    },
    {
        name: 'get_latest_report',
        description: '获取最新一期周报的完整内容，包含机动车保有量、排放标准分布、新能源车占比等数据。',
        parameters: {
            type: 'object',
            properties: {
                report_type: {
                    type: 'string',
                    enum: ['activity', 'pollution', 'all'],
                    description: 'activity=活动水平分析周报, pollution=污染防治攻坚周报, all=所有类型'
                }
            },
            required: []
        }
    },

    // ==================== 日程管理 ====================
    {
        name: 'get_today_schedules',
        description: '获取当前用户今天的所有日程安排。',
        parameters: { type: 'object', properties: {}, required: [] }
    },
    {
        name: 'create_schedule',
        description: '创建新的日程安排。需要标题和开始时间。',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: '日程标题，如"项目评审会议"' },
                start_time: { type: 'string', description: '开始时间，ISO 8601格式，如"2024-12-17T15:00:00"' },
                end_time: { type: 'string', description: '结束时间，可选' },
                description: { type: 'string', description: '日程描述' },
                location: { type: 'string', description: '地点' },
                type: { type: 'string', enum: ['meeting', 'task', 'reminder', 'other'], description: '日程类型' }
            },
            required: ['title', 'start_time']
        }
    },
    {
        name: 'check_schedule_conflict',
        description: '检查指定时间段是否与现有日程冲突。',
        parameters: {
            type: 'object',
            properties: {
                start_time: { type: 'string', description: '开始时间' },
                end_time: { type: 'string', description: '结束时间' },
                exclude_id: { type: 'string', description: '排除的日程ID（编辑时用）' }
            },
            required: ['start_time', 'end_time']
        }
    },

    // ==================== 任务管理 ====================
    {
        name: 'get_my_tasks',
        description: '获取当前用户的任务列表，可按状态筛选。',
        parameters: {
            type: 'object',
            properties: {
                status: { type: 'string', enum: ['all', 'pending', 'in_progress', 'completed', 'cancelled'], description: '任务状态筛选' }
            },
            required: []
        }
    },
    {
        name: 'create_task',
        description: '创建新任务。',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: '任务标题' },
                description: { type: 'string', description: '任务描述' },
                priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'], description: '优先级' },
                due_date: { type: 'string', description: '截止日期，ISO 8601格式' }
            },
            required: ['title']
        }
    },
    {
        name: 'update_task_status',
        description: '更新任务的状态。',
        parameters: {
            type: 'object',
            properties: {
                task_id: { type: 'string', description: '任务ID' },
                status: { type: 'string', enum: ['pending', 'in_progress', 'completed', 'cancelled'], description: '新状态' }
            },
            required: ['task_id', 'status']
        }
    },
    {
        name: 'submit_task_result',
        description: '提交任务成果，等待验收。',
        parameters: {
            type: 'object',
            properties: {
                task_id: { type: 'string', description: '任务ID' },
                result: { type: 'string', description: '成果描述' }
            },
            required: ['task_id', 'result']
        }
    },
    {
        name: 'add_task_comment',
        description: '给任务添加评论。',
        parameters: {
            type: 'object',
            properties: {
                task_id: { type: 'string', description: '任务ID' },
                content: { type: 'string', description: '评论内容' }
            },
            required: ['task_id', 'content']
        }
    },
    {
        name: 'update_task_progress',
        description: '更新任务完成进度（0-100）。',
        parameters: {
            type: 'object',
            properties: {
                task_id: { type: 'string', description: '任务ID' },
                progress: { type: 'integer', description: '进度百分比，0-100' }
            },
            required: ['task_id', 'progress']
        }
    },
    {
        name: 'batch_update_tasks',
        description: '批量更新多个任务的状态。',
        parameters: {
            type: 'object',
            properties: {
                task_ids: { type: 'array', items: { type: 'string' }, description: '任务ID数组' },
                status: { type: 'string', enum: ['pending', 'in_progress', 'completed', 'cancelled'], description: '新状态' }
            },
            required: ['task_ids', 'status']
        }
    },

    // ==================== 员工管理 ====================
    {
        name: 'search_employees',
        description: '搜索员工信息，支持按姓名、用户名、部门、职位搜索。',
        parameters: {
            type: 'object',
            properties: {
                keyword: { type: 'string', description: '搜索关键词，如姓名、部门名' }
            },
            required: ['keyword']
        }
    },
    {
        name: 'get_department_employees',
        description: '获取指定部门的员工列表。',
        parameters: {
            type: 'object',
            properties: {
                department_id: { type: 'string', description: '部门ID' },
                department_name: { type: 'string', description: '部门名称（模糊匹配）' }
            },
            required: []
        }
    },

    // ==================== 设备管理 ====================
    {
        name: 'get_equipment_stats',
        description: '获取设备统计概览，包括总数、正常、借用中、维护中的设备数量。',
        parameters: { type: 'object', properties: {}, required: [] }
    },
    {
        name: 'search_equipment',
        description: '搜索设备，支持按名称、编码、型号、状态搜索。',
        parameters: {
            type: 'object',
            properties: {
                keyword: { type: 'string', description: '搜索关键词' },
                status: { type: 'string', enum: ['normal', 'borrowed', 'maintenance', 'scrapped'], description: '设备状态' },
                category_name: { type: 'string', description: '设备分类名称' }
            },
            required: []
        }
    },
    {
        name: 'get_my_borrowed_equipment',
        description: '获取当前用户借用中的设备列表。',
        parameters: { type: 'object', properties: {}, required: [] }
    },

    // ==================== 公告与概览 ====================
    {
        name: 'get_announcements',
        description: '获取最新公告通知。',
        parameters: {
            type: 'object',
            properties: {
                limit: { type: 'integer', description: '返回数量，默认5' }
            },
            required: []
        }
    },
    {
        name: 'get_work_summary',
        description: '获取工作概览，包括今日日程、待办任务、未读公告数量。',
        parameters: { type: 'object', properties: {}, required: [] }
    },

    // ==================== 审批流程 ====================
    {
        name: 'get_pending_approvals',
        description: '获取待我审批的工作流申请。',
        parameters: { type: 'object', properties: {}, required: [] }
    },
    {
        name: 'approve_workflow',
        description: '审批工作流申请（通过或拒绝）。',
        parameters: {
            type: 'object',
            properties: {
                request_id: { type: 'string', description: '申请ID' },
                action: { type: 'string', enum: ['approve', 'reject'], description: '审批动作' },
                comment: { type: 'string', description: '审批意见' }
            },
            required: ['request_id', 'action']
        }
    },
    {
        name: 'track_workflow',
        description: '跟踪工作流申请的审批进度。',
        parameters: {
            type: 'object',
            properties: {
                request_id: { type: 'string', description: '申请ID' }
            },
            required: ['request_id']
        }
    },

    // ==================== 报告导出 ====================
    {
        name: 'export_report',
        description: '导出报告（支持 Markdown/HTML/JSON 格式）。',
        parameters: {
            type: 'object',
            properties: {
                report_type: { type: 'string', enum: ['work_summary', 'task_report', 'project_report'], description: '报告类型' },
                format: { type: 'string', enum: ['markdown', 'html', 'json'], description: '导出格式' },
                date_range: { type: 'string', description: '日期范围，如"本周"、"本月"' },
                title: { type: 'string', description: '报告标题' }
            },
            required: ['report_type']
        }
    },

    // ==================== 数据分析 ====================
    {
        name: 'get_project_stats',
        description: '获取项目统计数据，包括进行中、已完成、延期项目数量及整体进度。',
        parameters: {
            type: 'object',
            properties: {
                status: { type: 'string', enum: ['all', 'active', 'completed', 'delayed'], description: '项目状态筛选' }
            },
            required: []
        }
    },
    {
        name: 'get_finance_summary',
        description: '获取财务概览数据，包括预算执行、费用报销、资产状况。',
        parameters: {
            type: 'object',
            properties: {
                year: { type: 'integer', description: '年份，默认当前年' }
            },
            required: []
        }
    },
    {
        name: 'get_hr_analytics',
        description: '获取人事分析数据，包括员工统计、考勤概况、招聘状态。',
        parameters: { type: 'object', properties: {}, required: [] }
    },
    {
        name: 'get_system_overview',
        description: '获取系统整体数据概览，包括用户、文档、项目、任务等各模块统计。',
        parameters: { type: 'object', properties: {}, required: [] }
    },
    {
        name: 'analyze_report_trends',
        description: '分析多期周报的趋势变化，支持指定关键词分析特定指标。',
        parameters: {
            type: 'object',
            properties: {
                report_type: { type: 'string', enum: ['activity', 'pollution', 'all'], description: '周报类型' },
                period_count: { type: 'integer', description: '分析期数，默认5期' },
                keyword: { type: 'string', description: '关注的指标关键词，如"新能源"、"机动车"' }
            },
            required: []
        }
    },

    // ==================== 高级 AI 功能 ====================
    {
        name: 'generate_weekly_report',
        description: '基于本周任务、日程、项目进度自动生成周报。',
        parameters: {
            type: 'object',
            properties: {
                week_offset: { type: 'integer', description: '周偏移量，0=本周，-1=上周' }
            },
            required: []
        }
    },
    {
        name: 'suggest_schedule',
        description: '分析用户日程，推荐合适的会议时间或提供日程优化建议。',
        parameters: {
            type: 'object',
            properties: {
                date: { type: 'string', description: '目标日期，默认今天' },
                duration_minutes: { type: 'integer', description: '需要的时长（分钟），默认60' }
            },
            required: []
        }
    },
    {
        name: 'decompose_task',
        description: '将复杂任务分解为可执行的子任务，并估算时间。',
        parameters: {
            type: 'object',
            properties: {
                task_description: { type: 'string', description: '任务描述' },
                complexity: { type: 'string', enum: ['simple', 'medium', 'complex'], description: '任务复杂度' }
            },
            required: ['task_description']
        }
    },
    {
        name: 'draft_email',
        description: '根据场景生成邮件草稿（会议邀请、工作汇报、请假申请等）。',
        parameters: {
            type: 'object',
            properties: {
                email_type: { type: 'string', enum: ['meeting_invite', 'work_report', 'leave_request', 'general'], description: '邮件类型' },
                recipient: { type: 'string', description: '收件人姓名或职位' },
                subject: { type: 'string', description: '邮件主题' },
                key_points: { type: 'string', description: '邮件要点，多个用逗号分隔' }
            },
            required: ['email_type']
        }
    },
    {
        name: 'get_work_suggestions',
        description: '基于当前工作状态提供智能建议（优先任务、效率提升、风险预警）。',
        parameters: { type: 'object', properties: {}, required: [] }
    },
    {
        name: 'add_watcher_rule',
        description: '【动态感知】添加新的监控规则。例如"当未完成任务超过10个时通知我"。',
        parameters: {
            type: 'object',
            properties: {
                name: { type: 'string', description: '规则名称' },
                description: { type: 'string', description: '规则描述' },
                condition: { type: 'string', description: 'JS条件表达式 (使用 context.tasks.pending 等变量)' },
                action_type: { type: 'string', enum: ['notification'], description: '触发动作类型' },
                action_payload: { type: 'object', description: '动作参数' }
            },
            required: ['name', 'condition']
        }
    },

    // ==================== 知识库高级分析 ====================
    {
        name: 'query_knowledge_data',
        description: '使用自然语言查询知识库数据，支持统计、筛选、排序等操作。',
        parameters: {
            type: 'object',
            properties: {
                query_intent: { type: 'string', description: '查询意图描述' },
                table: { type: 'string', enum: ['documents', 'categories'], description: '查询表' },
                conditions: { type: 'string', description: '筛选条件描述' },
                limit: { type: 'integer', description: '返回数量限制' }
            },
            required: ['query_intent']
        }
    },
    {
        name: 'summarize_documents',
        description: '对知识库文档生成智能摘要，支持批量处理。',
        parameters: {
            type: 'object',
            properties: {
                doc_ids: { type: 'array', items: { type: 'string' }, description: '文档ID数组' },
                category_id: { type: 'string', description: '按分类筛选' },
                keyword: { type: 'string', description: '按关键词筛选' },
                max_count: { type: 'integer', description: '最大处理数量' }
            },
            required: []
        }
    },
    {
        name: 'analyze_knowledge_relations',
        description: '分析文档之间的关联关系，找出相关主题和关键词。',
        parameters: {
            type: 'object',
            properties: {
                doc_id: { type: 'string', description: '起始文档ID' },
                keyword: { type: 'string', description: '关联关键词' }
            },
            required: []
        }
    },
    {
        name: 'extract_document_data',
        description: '从文档中提取结构化数据（数字、日期、百分比等）。',
        parameters: {
            type: 'object',
            properties: {
                doc_id: { type: 'string', description: '文档ID' },
                data_type: { type: 'string', enum: ['numbers', 'dates', 'percentages', 'all'], description: '提取数据类型' }
            },
            required: ['doc_id']
        }
    },
    {
        name: 'analyze_knowledge_stats',
        description: '对知识库进行全面统计分析，包括文档分布、时间趋势、分类占比等。',
        parameters: { type: 'object', properties: {}, required: [] }
    },

    // ==================== 周报深度分析 ====================
    {
        name: 'deep_analyze_report',
        description: '对周报进行深度分析，提取关键指标、核心发现、问题和建议。支持按期数或标题查询。',
        parameters: {
            type: 'object',
            properties: {
                doc_id: { type: 'string', description: '周报文档ID' },
                report_title: { type: 'string', description: '周报标题（模糊匹配）' },
                period_number: { type: 'integer', description: '周报期数，如27表示第27期' }
            },
            required: []
        }
    },
    {
        name: 'compare_report_metrics',
        description: '对比多期周报的关键指标变化，发现趋势。',
        parameters: {
            type: 'object',
            properties: {
                period_count: { type: 'integer', description: '对比期数，默认5期' },
                metric_name: { type: 'string', description: '指标名称，如"机动车保有量"、"新能源占比"' }
            },
            required: []
        }
    },
    {
        name: 'ask_report_question',
        description: '针对周报内容进行自然语言问答，支持数据查询、趋势解释等。',
        parameters: {
            type: 'object',
            properties: {
                question: { type: 'string', description: '要问的问题' },
                doc_id: { type: 'string', description: '周报文档ID（可选）' }
            },
            required: ['question']
        }
    },
    {
        name: 'generate_report_charts',
        description: '生成周报数据的可视化图表配置，支持机动车趋势、新能源占比、排放标准分布等图表。',
        parameters: {
            type: 'object',
            properties: {
                chart_type: { type: 'string', enum: ['all', 'vehicle', 'nev', 'emission'], description: '图表类型' },
                period_count: { type: 'integer', description: '分析期数，默认8期' }
            },
            required: []
        }
    },
    {
        name: 'detect_report_anomalies',
        description: '检测周报中的异常数据、突变指标和需要关注的问题。',
        parameters: {
            type: 'object',
            properties: {
                doc_id: { type: 'string', description: '周报文档ID' }
            },
            required: []
        }
    },
    {
        name: 'ask_report_question',
        description: '基于周报内容回答具体问题，支持数据查询、对比、解释等。',
        parameters: {
            type: 'object',
            properties: {
                question: { type: 'string', description: '问题内容' },
                doc_id: { type: 'string', description: '周报文档ID（可选，不指定则使用最新周报）' }
            },
            required: ['question']
        }
    },

    // ==================== OBD Data Analysis (AI4 Fusion) ====================
    {
        name: 'analyze_obd_data',
        description: '深度分析 OBD 车辆数据（速度、转速、扭矩、油耗、排放等）。支持按时间范围聚合统计和特定车辆查询。当用户询问"车队平均油耗"、"最高扭矩"或"排放情况"时使用。',
        parameters: {
            type: 'object',
            properties: {
                metric: {
                    type: 'string',
                    enum: ['speed', 'rpm', 'torque', 'fuel_rate', 'coolant', 'nox_in', 'nox_out', 'dpf_pressure', 'overview'],
                    description: '分析指标: overview(总览), torque(扭矩), fuel_rate(油耗率), nox_in/out(氮氧化物)'
                },
                aggregation: {
                    type: 'string',
                    enum: ['avg', 'max', 'min', 'trend', 'distribution'],
                    description: '统计方式: avg(平均), max(最大), trend(趋势), distribution(分布)'
                },
                time_range: {
                    type: 'string',
                    enum: ['24h', '7d', '30d', 'all'],
                    description: '时间范围'
                },
                vin: {
                    type: 'string',
                    description: '特定车辆VIN码（可选，如果不填则分析全车队）'
                }
            },
            required: ['metric']
        }
    },

    // ==================== 项目管理 (新增 6 个) ====================
    {
        name: 'get_project_list',
        description: '获取项目列表，支持按状态、搜索词筛选。',
        parameters: {
            type: 'object',
            properties: {
                status: { type: 'string', enum: ['all', 'planning', 'in_progress', 'completed', 'cancelled'], description: '项目状态' },
                search: { type: 'string', description: '搜索关键词' },
                limit: { type: 'integer', description: '返回数量' }
            },
            required: []
        }
    },
    {
        name: 'get_project_detail',
        description: '获取指定项目的详细信息，包括成员、任务统计、里程碑。',
        parameters: {
            type: 'object',
            properties: {
                project_id: { type: 'string', description: '项目ID' },
                project_name: { type: 'string', description: '项目名称（模糊匹配）' }
            },
            required: []
        }
    },
    {
        name: 'get_project_tasks',
        description: '获取指定项目的任务列表。',
        parameters: {
            type: 'object',
            properties: {
                project_id: { type: 'string', description: '项目ID' },
                status: { type: 'string', enum: ['all', 'pending', 'in_progress', 'completed'], description: '任务状态' }
            },
            required: ['project_id']
        }
    },
    {
        name: 'create_project_task',
        description: '在项目中创建新任务。',
        parameters: {
            type: 'object',
            properties: {
                project_id: { type: 'string', description: '项目ID' },
                name: { type: 'string', description: '任务名称' },
                description: { type: 'string', description: '任务描述' },
                assignee_id: { type: 'string', description: '负责人ID' },
                priority: { type: 'string', enum: ['low', 'medium', 'high'], description: '优先级' },
                start_date: { type: 'string', description: '开始日期' },
                end_date: { type: 'string', description: '截止日期' }
            },
            required: ['project_id', 'name']
        }
    },
    {
        name: 'get_project_milestones',
        description: '获取项目的里程碑列表。',
        parameters: {
            type: 'object',
            properties: {
                project_id: { type: 'string', description: '项目ID' }
            },
            required: ['project_id']
        }
    },
    {
        name: 'get_project_risks',
        description: '获取项目的风险列表。',
        parameters: {
            type: 'object',
            properties: {
                project_id: { type: 'string', description: '项目ID' }
            },
            required: ['project_id']
        }
    },

    // ==================== 人事HR (新增 4 个) ====================
    {
        name: 'get_employee_profile',
        description: '获取员工的详细档案信息。',
        parameters: {
            type: 'object',
            properties: {
                user_id: { type: 'string', description: '用户ID' },
                employee_name: { type: 'string', description: '员工姓名' }
            },
            required: []
        }
    },
    {
        name: 'get_attendance_summary',
        description: '获取考勤统计，支持按月份查询。',
        parameters: {
            type: 'object',
            properties: {
                user_id: { type: 'string', description: '用户ID，默认当前用户' },
                year: { type: 'integer', description: '年份' },
                month: { type: 'integer', description: '月份' }
            },
            required: []
        }
    },
    {
        name: 'get_performance_review',
        description: '获取绩效考核结果。',
        parameters: {
            type: 'object',
            properties: {
                user_id: { type: 'string', description: '用户ID' },
                year: { type: 'integer', description: '年份' },
                period: { type: 'string', description: '考核周期' }
            },
            required: []
        }
    },
    {
        name: 'get_leave_balance',
        description: '获取当前用户的假期余额（年假、调休等）。',
        parameters: { type: 'object', properties: {}, required: [] }
    },

    // ==================== 邮件 (新增 3 个) ====================
    {
        name: 'get_inbox_emails',
        description: '获取收件箱邮件列表。',
        parameters: {
            type: 'object',
            properties: {
                limit: { type: 'integer', description: '返回数量' },
                folder: { type: 'string', description: '邮件文件夹' }
            },
            required: []
        }
    },
    {
        name: 'send_email',
        description: '发送邮件（需要先配置邮箱）。',
        parameters: {
            type: 'object',
            properties: {
                to: { type: 'string', description: '收件人邮箱' },
                subject: { type: 'string', description: '邮件主题' },
                content: { type: 'string', description: '邮件内容' }
            },
            required: ['to', 'subject']
        }
    },
    {
        name: 'search_emails',
        description: '搜索邮件（按主题、发件人等）。',
        parameters: {
            type: 'object',
            properties: {
                keyword: { type: 'string', description: '搜索关键词' }
            },
            required: ['keyword']
        }
    },

    // ==================== 财务 (新增 3 个) ====================
    {
        name: 'get_budget_status',
        description: '获取预算执行情况。',
        parameters: {
            type: 'object',
            properties: {
                year: { type: 'integer', description: '年份' },
                department_id: { type: 'string', description: '部门ID' }
            },
            required: []
        }
    },
    {
        name: 'get_expense_records',
        description: '获取报销记录。',
        parameters: {
            type: 'object',
            properties: {
                status: { type: 'string', enum: ['all', 'pending', 'approved', 'rejected'], description: '报销状态' },
                limit: { type: 'integer', description: '返回数量' }
            },
            required: []
        }
    },
    {
        name: 'submit_expense',
        description: '提交报销申请。',
        parameters: {
            type: 'object',
            properties: {
                expense_type: { type: 'string', description: '报销类型' },
                amount: { type: 'number', description: '金额' },
                description: { type: 'string', description: '报销说明' }
            },
            required: ['expense_type', 'amount']
        }
    },

    // ==================== 日常生活 (新增) ====================
    {
        name: 'get_weather',
        description: '获取指定城市的天气信息。',
        parameters: {
            type: 'object',
            properties: {
                city: { type: 'string', description: '城市名称，如"北京"、"上海"' }
            },
            required: ['city']
        }
    },

    // ==================== 招聘 (新增 3 个) ====================
    {
        name: 'get_job_openings',
        description: '获取正在招聘的职位列表。',
        parameters: {
            type: 'object',
            properties: {
                department: { type: 'string', description: '部门' },
                status: { type: 'string', enum: ['all', 'open', 'closed'], description: '职位状态' }
            },
            required: []
        }
    },
    {
        name: 'get_candidates',
        description: '获取候选人/简历列表。',
        parameters: {
            type: 'object',
            properties: {
                position_id: { type: 'string', description: '职位ID' },
                status: { type: 'string', description: '候选人状态' }
            },
            required: []
        }
    },
    {
        name: 'get_interview_schedule',
        description: '获取面试安排。',
        parameters: {
            type: 'object',
            properties: {
                date: { type: 'string', description: '日期' },
                status: { type: 'string', description: '面试状态' }
            },
            required: []
        }
    },

    // ==================== 党建 (新增 3 个) ====================
    {
        name: 'get_party_members',
        description: '获取党员列表。',
        parameters: {
            type: 'object',
            properties: {
                branch: { type: 'string', description: '党支部' },
                member_type: { type: 'string', enum: ['formal', 'probationary'], description: '党员类型' }
            },
            required: []
        }
    },
    {
        name: 'get_party_dues',
        description: '获取党费缴纳记录。',
        parameters: {
            type: 'object',
            properties: {
                year: { type: 'integer', description: '年份' },
                user_id: { type: 'string', description: '用户ID' }
            },
            required: []
        }
    },
    {
        name: 'get_party_activities',
        description: '获取党建活动列表。',
        parameters: {
            type: 'object',
            properties: {
                type: { type: 'string', description: '活动类型' },
                limit: { type: 'integer', description: '返回数量' }
            },
            required: []
        }
    },

    // ==================== 深度融合工具 (新增 12 个) ====================
    {
        name: 'borrow_equipment',
        description: '申请借用设备。',
        parameters: {
            type: 'object',
            properties: {
                equipment_id: { type: 'string', description: '设备ID' },
                purpose: { type: 'string', description: '借用用途' },
                expected_return_date: { type: 'string', description: '预计归还日期' }
            },
            required: ['equipment_id']
        }
    },
    {
        name: 'return_equipment',
        description: '归还借用的设备。',
        parameters: {
            type: 'object',
            properties: {
                equipment_id: { type: 'string', description: '设备ID' },
                return_condition: { type: 'string', description: '归还状态' },
                remarks: { type: 'string', description: '备注' }
            },
            required: ['equipment_id']
        }
    },
    {
        name: 'update_schedule',
        description: '更新/修改日程安排。',
        parameters: {
            type: 'object',
            properties: {
                schedule_id: { type: 'string', description: '日程ID' },
                title: { type: 'string', description: '新标题' },
                start_time: { type: 'string', description: '新开始时间' },
                end_time: { type: 'string', description: '新结束时间' },
                description: { type: 'string', description: '描述' },
                location: { type: 'string', description: '地点' }
            },
            required: ['schedule_id']
        }
    },
    {
        name: 'delete_schedule',
        description: '删除日程安排。',
        parameters: {
            type: 'object',
            properties: {
                schedule_id: { type: 'string', description: '日程ID' }
            },
            required: ['schedule_id']
        }
    },
    {
        name: 'apply_leave',
        description: '提交请假申请。',
        parameters: {
            type: 'object',
            properties: {
                leave_type: { type: 'string', enum: ['年假', '事假', '病假', '调休'], description: '请假类型' },
                start_date: { type: 'string', description: '开始日期' },
                end_date: { type: 'string', description: '结束日期' },
                reason: { type: 'string', description: '请假事由' }
            },
            required: ['leave_type', 'start_date', 'end_date']
        }
    },
    {
        name: 'create_project',
        description: '创建新项目。',
        parameters: {
            type: 'object',
            properties: {
                name: { type: 'string', description: '项目名称' },
                description: { type: 'string', description: '项目描述' },
                start_date: { type: 'string', description: '开始日期' },
                end_date: { type: 'string', description: '结束日期' },
                priority: { type: 'string', enum: ['low', 'medium', 'high'], description: '优先级' },
                budget: { type: 'number', description: '预算' }
            },
            required: ['name']
        }
    },
    {
        name: 'update_project',
        description: '更新项目信息。',
        parameters: {
            type: 'object',
            properties: {
                project_id: { type: 'string', description: '项目ID' },
                name: { type: 'string', description: '新名称' },
                description: { type: 'string', description: '描述' },
                status: { type: 'string', enum: ['planning', 'in_progress', 'completed', 'cancelled'], description: '状态' },
                progress: { type: 'integer', description: '进度 0-100' },
                end_date: { type: 'string', description: '结束日期' }
            },
            required: ['project_id']
        }
    },
    {
        name: 'submit_workflow',
        description: '发起新的审批申请。',
        parameters: {
            type: 'object',
            properties: {
                workflow_type: { type: 'string', description: '审批类型 (leave/expense等)' },
                title: { type: 'string', description: '申请标题' },
                form_data: { type: 'object', description: '表单数据' }
            },
            required: ['workflow_type']
        }
    },
    {
        name: 'create_announcement',
        description: '发布新公告。',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: '公告标题' },
                content: { type: 'string', description: '公告内容' },
                type: { type: 'string', description: '公告类型' },
                priority: { type: 'string', enum: ['normal', 'important', 'urgent'], description: '优先级' },
                is_top: { type: 'boolean', description: '是否置顶' }
            },
            required: ['title', 'content']
        }
    },
    {
        name: 'delete_announcement',
        description: '删除公告。',
        parameters: {
            type: 'object',
            properties: {
                announcement_id: { type: 'string', description: '公告ID' }
            },
            required: ['announcement_id']
        }
    },
    {
        name: 'delete_task',
        description: '删除任务（仅创建者可删除）。',
        parameters: {
            type: 'object',
            properties: {
                task_id: { type: 'string', description: '任务ID' }
            },
            required: ['task_id']
        }
    },
    {
        name: 'favorite_document',
        description: '收藏/取消收藏文档。',
        parameters: {
            type: 'object',
            properties: {
                doc_id: { type: 'string', description: '文档ID' },
                action: { type: 'string', enum: ['add', 'remove'], description: '操作类型' }
            },
            required: ['doc_id']
        }
    },

    // ==================== 多智能体协同 (Phase 7) ====================
    {
        name: 'run_sql_query',
        description: '【数据分析师】执行只读 SQL 查询。仅限 SELECT 语句。严禁修改数据。',
        parameters: {
            type: 'object',
            properties: {
                sql: { type: 'string', description: 'SQL查询语句' },
                purpose: { type: 'string', description: '查询目的说明' }
            },
            required: ['sql']
        }
    },
    {
        name: 'grep_search',
        description: '【系统工程师】在代码库中搜索指定字符串。支持正则。',
        parameters: {
            type: 'object',
            properties: {
                pattern: { type: 'string', description: '搜索模式 (内容)' },
                path: { type: 'string', description: '搜索路径 (相对于 server/，可选)', default: '.' },
                include: { type: 'string', description: '文件过滤，如 *.js' }
            },
            required: ['pattern']
        }
    },
    {
        name: 'visualize_data',
        description: '【数据分析师】生成 ECharts 图表配置。',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: '图表标题' },
                type: { type: 'string', enum: ['bar', 'line', 'pie', 'scatter'], description: '图表类型' },
                data: { type: 'string', description: '图表数据 (JSON 字符串)' },
                xAxis: { type: 'string', description: 'X轴标签 (JSON 数组字符串)' }
            },
            required: ['title', 'type', 'data']
        }
    },
    {
        name: 'transfer_to_agent',
        description: '【协同】将当前任务流转给另一位专家 Agent 继续处理。',
        parameters: {
            type: 'object',
            properties: {
                target_agent: { type: 'string', enum: ['DATA_ANALYST', 'CONTENT_WRITER', 'SYSTEM_ENGINEER', 'GENERALIST'], description: '目标角色' },
                reason: { type: 'string', description: '转接原因' },
                context: { type: 'string', description: '传递给下一个 Agent 的上下文信息' }
            },
            required: ['target_agent', 'reason']
        }
    },

    // ============ HR_SPECIALIST 工具 ============
    {
        name: 'get_employee_profile',
        description: '获取员工档案信息，包括基本信息、入职时间、部门等。',
        parameters: {
            type: 'object',
            properties: {
                employee_id: { type: 'string', description: '员工ID' },
                name: { type: 'string', description: '员工姓名（模糊查询）' }
            },
            required: []
        }
    },
    {
        name: 'get_attendance_summary',
        description: '获取员工考勤统计，包括出勤天数、迟到、早退、请假等。',
        parameters: {
            type: 'object',
            properties: {
                employee_id: { type: 'string', description: '员工ID' },
                month: { type: 'string', description: '月份 (YYYY-MM 格式)' }
            },
            required: []
        }
    },
    {
        name: 'get_performance_review',
        description: '获取员工绩效评审信息。',
        parameters: {
            type: 'object',
            properties: {
                employee_id: { type: 'string', description: '员工ID' },
                year: { type: 'integer', description: '年份' }
            },
            required: []
        }
    },
    {
        name: 'get_leave_balance',
        description: '获取员工假期余额，包括年假、病假、事假等。',
        parameters: {
            type: 'object',
            properties: {
                employee_id: { type: 'string', description: '员工ID' }
            },
            required: []
        }
    },
    {
        name: 'get_job_openings',
        description: '获取当前开放的招聘职位列表。',
        parameters: {
            type: 'object',
            properties: {
                department: { type: 'string', description: '部门筛选' },
                status: { type: 'string', enum: ['open', 'closed', 'all'], description: '职位状态' }
            },
            required: []
        }
    },
    {
        name: 'get_candidates',
        description: '获取招聘候选人列表。',
        parameters: {
            type: 'object',
            properties: {
                job_id: { type: 'integer', description: '职位ID' },
                status: { type: 'string', enum: ['pending', 'interview', 'offered', 'rejected'], description: '候选人状态' }
            },
            required: []
        }
    },

    // ============ FINANCE_ADVISOR 工具 ============
    {
        name: 'get_budget_status',
        description: '获取预算执行状态，包括各部门预算使用情况。',
        parameters: {
            type: 'object',
            properties: {
                department: { type: 'string', description: '部门筛选' },
                year: { type: 'integer', description: '年份' }
            },
            required: []
        }
    },
    {
        name: 'get_expense_records',
        description: '获取报销记录列表。',
        parameters: {
            type: 'object',
            properties: {
                status: { type: 'string', enum: ['pending', 'approved', 'rejected', 'all'], description: '审批状态' },
                limit: { type: 'integer', description: '返回数量限制' }
            },
            required: []
        }
    },
    {
        name: 'submit_expense',
        description: '提交报销申请。',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: '报销标题' },
                amount: { type: 'number', description: '金额' },
                category: { type: 'string', description: '费用类别（差旅/办公/招待等）' },
                description: { type: 'string', description: '报销说明' }
            },
            required: ['title', 'amount']
        }
    },

    // ============ PARTY_SECRETARY 工具 ============
    {
        name: 'get_party_members',
        description: '获取党员信息列表。',
        parameters: {
            type: 'object',
            properties: {
                branch: { type: 'string', description: '支部名称' },
                status: { type: 'string', enum: ['active', 'probation', 'all'], description: '党员状态' }
            },
            required: []
        }
    },
    {
        name: 'get_party_activities',
        description: '获取党建活动列表。',
        parameters: {
            type: 'object',
            properties: {
                type: { type: 'string', description: '活动类型（组织生活/主题党日/学习教育等）' },
                status: { type: 'string', enum: ['upcoming', 'completed', 'all'], description: '活动状态' }
            },
            required: []
        }
    },
    {
        name: 'get_party_dues',
        description: '获取党费缴纳情况。',
        parameters: {
            type: 'object',
            properties: {
                member_id: { type: 'string', description: '党员ID' },
                year: { type: 'integer', description: '年份' }
            },
            required: []
        }
    }
];

// ============ 辅助函数 ============

/**
 * 获取工具 Schema 列表
 * @param {string[]} toolNames - 可选，指定工具名称列表
 * @returns {Array} 工具 Schema 数组
 */
function getSchemas(toolNames = null) {
    if (!toolNames) return TOOL_SCHEMAS;
    return TOOL_SCHEMAS.filter(s => toolNames.includes(s.name));
}

/**
 * 获取工具名称列表
 */
function getToolNames() {
    return TOOL_SCHEMAS.map(s => s.name);
}

/**
 * 根据名称获取单个工具 Schema
 */
function getSchema(toolName) {
    return TOOL_SCHEMAS.find(s => s.name === toolName);
}

/**
 * 格式化为 Ollama 兼容格式
 */
function formatForOllama() {
    return TOOL_SCHEMAS.map(tool => ({
        type: 'function',
        function: {
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters
        }
    }));
}

/**
 * 生成工具描述文本（用于 System Prompt）
 */
function generateToolDescription() {
    let desc = '## 可用工具\n\n';
    for (const tool of TOOL_SCHEMAS) {
        desc += `### ${tool.name}\n`;
        desc += `${tool.description}\n`;
        if (tool.parameters.properties && Object.keys(tool.parameters.properties).length > 0) {
            desc += '参数:\n';
            for (const [key, value] of Object.entries(tool.parameters.properties)) {
                const required = tool.parameters.required?.includes(key) ? '(必填)' : '(可选)';
                desc += `- ${key} ${required}: ${value.description || ''}\n`;
            }
        }
        desc += '\n';
    }
    return desc;
}

/**
 * 获取工具统计信息
 */
function getToolStats() {
    const categories = {};
    for (const tool of TOOL_SCHEMAS) {
        const prefix = tool.name.split('_')[0];
        categories[prefix] = (categories[prefix] || 0) + 1;
    }
    return {
        total: TOOL_SCHEMAS.length,
        categories
    };
}

module.exports = {
    TOOL_SCHEMAS,
    getSchemas,
    getToolNames,
    getSchema,
    formatForOllama,
    generateToolDescription,
    getToolStats
};
