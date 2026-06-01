/**
 * 关键词匹配规则
 * 用于快速匹配用户输入到对应工具
 */

// 关键词匹配规则
const KEYWORD_TOOL_MAPPING = [
    // 周报深度分析（新增最高优先级）
    { pattern: /深度分析.*周报|周报.*深度分析|详细分析.*报告/, tool: 'deep_analyze_report', params: {} },
    { pattern: /对比.*周报|周报.*对比|指标.*对比|多期.*对比/, tool: 'compare_report_metrics', params: {} },
    { pattern: /异常.*检测|检测.*异常|周报.*问题|问题.*检测/, tool: 'detect_report_anomalies', params: {} },
    { pattern: /周报.*问.*|问.*周报|报告.*里.*说/, tool: 'ask_report_question', params: {} },
    // 知识库分析（新增高优先级）
    { pattern: /查询.*数据|数据.*查询|统计.*文档/, tool: 'query_knowledge_data', params: { query_intent: 'stats' } },
    { pattern: /文档摘要|摘要.*文档|总结.*文档/, tool: 'summarize_documents', params: {} },
    { pattern: /相关.*文档|文档.*关联|关联分析/, tool: 'analyze_knowledge_relations', params: {} },
    { pattern: /提取.*数据|数据.*提取|抽取/, tool: 'extract_document_data', params: {} },
    { pattern: /知识库.*统计|知识库.*分析|文档.*分布/, tool: 'analyze_knowledge_stats', params: {} },
    // 高级AI功能（新增）
    { pattern: /生成周报|写周报|周报|工作总结/, tool: 'generate_weekly_report', params: {} },
    { pattern: /日程建议|推荐.*时间|什么时候.*空|安排.*会议.*时间/, tool: 'suggest_schedule', params: {} },
    { pattern: /分解任务|拆分任务|任务.*拆解/, tool: 'decompose_task', params: {} },
    { pattern: /写邮件|邮件.*草稿|起草.*邮件/, tool: 'draft_email', params: { email_type: 'general' } },
    { pattern: /工作建议|今天.*做什么|优先.*处理|工作.*提醒/, tool: 'get_work_suggestions', params: {} },
    // 数据分析类（新增优先级高）
    { pattern: /项目统计|项目数据|项目概况|多少.*项目|进行中.*项目/, tool: 'get_project_stats', params: {} },
    { pattern: /财务.*概览|财务.*统计|预算.*执行|财务.*数据|预算.*情况/, tool: 'get_finance_summary', params: {} },
    { pattern: /人事.*分析|员工.*统计|考勤.*数据|人力.*资源|有多少.*员工/, tool: 'get_hr_analytics', params: {} },
    { pattern: /系统.*概览|数据.*概览|整体.*统计|系统.*数据/, tool: 'get_system_overview', params: {} },
    // 趋势分析类问题（最高优先级，需要多期数据对比）
    { pattern: /(变化趋势|趋势分析|环比|同比|增长情况|历年变化|多期对比|对比分析)/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '' } },
    { pattern: /机动车.*((变化|增长|下降|趋势|演变|环比|同比))/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '机动车' } },
    { pattern: /新能源.*((变化|增长|下降|趋势|演变|环比|同比))/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '新能源' } },
    { pattern: /柴油车.*((变化|增长|下降|趋势|演变|环比|同比))/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '柴油车' } },
    { pattern: /排放标准.*((变化|增长|下降|趋势|演变|环比|同比))/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '排放标准' } },
    { pattern: /(分析|对比).*((周报|报告|数据))/, tool: 'analyze_report_trends', params: { period_count: 5 } },
    // 数据查询类问题（次高优先级，查所有类型周报的最新期）
    { pattern: /机动车保有量|汽车保有量|车辆保有量/, tool: 'get_latest_report', params: { report_type: 'all' } },
    { pattern: /排放标准|国[ⅠⅡⅢⅣⅤⅥⅦiｉv]|国[一二三四五六]|国[1-6]/, tool: 'get_latest_report', params: { report_type: 'all' } },
    { pattern: /新能源.*(多少|数量|占比|保有)/, tool: 'get_latest_report', params: { report_type: 'all' } },
    { pattern: /柴油车.*(多少|数量|占比|保有)/, tool: 'get_latest_report', params: { report_type: 'all' } },
    { pattern: /过检|路检|超标.*(多少|数量|比例)/, tool: 'get_latest_report', params: { report_type: 'all' } },
    { pattern: /污染防治.*数据|攻坚.*数据/, tool: 'get_latest_report', params: { report_type: 'pollution' } },
    { pattern: /活动水平.*数据/, tool: 'get_latest_report', params: { report_type: 'activity' } },
    { pattern: /最新.*([周报|数据|情况])/, tool: 'get_latest_report', params: { report_type: 'all' } },
    // 统计类问题
    { pattern: /(一共|所有|全部).*(多少|几).*(周报|期|文档|报告)/, tool: 'get_documents_stats', params: { type: 'weekly_report' } },
    { pattern: /(多少|几).*(周报|期|文档|报告)/, tool: 'get_documents_stats', params: { type: 'weekly_report' } },
    { pattern: /知识库.*(多少|切片|统计)/, tool: 'get_documents_stats', params: {} },
    // 日程任务类
    { pattern: /今天.*日程|今日.*安排|今天.*会议/, tool: 'get_today_schedules', params: {} },
    { pattern: /我的任务|任务列表|查看任务|所有任务|任务清单/, tool: 'get_my_tasks', params: { status: 'all' } },
    { pattern: /待办|待办事项|待完成/, tool: 'get_my_tasks', params: { status: 'pending' } },
    { pattern: /进行中.*任务|正在.*任务/, tool: 'get_my_tasks', params: { status: 'in_progress' } },
    { pattern: /已完成.*任务|完成.*任务/, tool: 'get_my_tasks', params: { status: 'completed' } },
    { pattern: /设备统计|设备数量|有多少设备/, tool: 'get_equipment_stats', params: {} },
    { pattern: /工作概览|工作总结|今日工作/, tool: 'get_work_summary', params: {} },
    { pattern: /最新公告|公告通知|有什么公告/, tool: 'get_announcements', params: { limit: 5 } },
    { pattern: /我借的设备|借用.*设备|借了.*什么/, tool: 'get_my_borrowed_equipment', params: {} },
    { pattern: /(分析|对比).*(周报|报告)/, tool: 'analyze_report_trends', params: { period_count: 5 } },
    { pattern: /部门.*员工|员工.*列表/, tool: 'get_department_employees', params: {} },
    { pattern: /日程冲突|时间冲突|会议冲突/, tool: 'check_schedule_conflict', params: {} },
    { pattern: /待审批|待我审批|审批列表/, tool: 'get_pending_approvals', params: {} },
    { pattern: /我的申请|申请进度|工作流进度/, tool: 'track_workflow', params: {} },
    { pattern: /导出报告|生成报告/, tool: 'export_report', params: { report_type: 'work_summary', format: 'markdown' } },
    // 新增高频场景
    { pattern: /创建日程|添加日程|安排.*会议/, tool: 'create_schedule', params: {} },
    { pattern: /创建任务|添加任务|新建任务/, tool: 'create_task', params: {} },
    { pattern: /查找员工|搜索员工|找.*员工/, tool: 'search_employees', params: {} },
    { pattern: /搜索.*知识库|知识库.*搜索|查找.*文档/, tool: 'search_documents', params: {} },
    { pattern: /明天.*日程|明日.*安排/, tool: 'get_today_schedules', params: { offset: 1 } },
    { pattern: /本周.*任务|这周.*工作/, tool: 'get_my_tasks', params: { status: 'all' } },
    { pattern: /帮我|帮忙|能不能/, tool: null, params: {} }, // 通用请求不触发工具，让AI理解
];

// 关键词匹配
const matchKeywordTool = (message) => {
    for (const rule of KEYWORD_TOOL_MAPPING) {
        if (rule.pattern.test(message)) {
            return { tool: rule.tool, params: rule.params };
        }
    }
    return null;
};

module.exports = {
    KEYWORD_TOOL_MAPPING,
    matchKeywordTool
};
