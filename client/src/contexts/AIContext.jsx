/**
 * AI Context Provider - 全局AI上下文管理
 * 提供页面上下文感知能力，让AI助手了解用户当前工作场景
 */

import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// 页面上下文类型定义
const PAGE_CONTEXTS = {
    '/': { module: '工作台', description: '个人工作门户，查看待办任务、日程和公告' },
    '/documents': { module: '知识中心', description: '文档管理和知识库搜索' },
    '/tasks': { module: '任务管理', description: '个人任务和待办事项，支持AI智能分解和优先级建议' },
    '/projects': { module: '项目管理', description: '项目列表和进度跟踪，支持AI风险预警' },
    '/schedules': { module: '日程管理', description: '日程安排和会议，支持AI智能排期' },
    '/announcements': { module: '公告通知', description: '公司公告和通知，支持AI生成和摘要' },
    '/workflow': { module: '审批中心', description: '工作流和审批申请，支持AI审批建议' },
    '/email': { module: '企业邮箱', description: '邮件收发，支持AI写邮件' },
    '/contacts': { module: '通讯录', description: '员工联系方式和组织关系' },
    '/organization': { module: '组织架构', description: '部门和员工管理' },
    '/equipment': { module: '设备管理', description: '设备登记、借用和维护' },
    '/contracts': { module: '合同管理', description: '合同创建和管理，支持AI风险识别' },
    '/hr/employees': { module: '员工档案', description: '员工信息管理，支持AI人才分析' },
    '/hr/attendance': { module: '考勤管理', description: '考勤记录和统计，支持AI异常检测' },
    '/hr/performance': { module: '绩效考核', description: '绩效评估，支持AI报告生成' },
    '/hr/training': { module: '培训管理', description: '培训课程和报名，支持AI学习推荐' },
    '/hr/recruitment': { module: '招聘管理', description: '招聘流程，支持AI简历筛选' },
    '/finance/budget': { module: '预算管理', description: '预算编制和执行，支持AI预警' },
    '/finance/expense': { module: '费用报销', description: '报销申请和审批，支持AI票据识别' },
    '/finance/assets': { module: '固定资产', description: '资产登记和盘点' },
    '/finance/reports': { module: '财务报表', description: '财务数据分析，支持AI解读' },
    '/admin/meetings': { module: '会议管理', description: '会议室预约，支持AI智能排会' },
    '/admin/vehicles': { module: '车辆管理', description: '用车申请，支持AI调度优化' },
    '/admin/supplies': { module: '办公用品', description: '物品领用，支持AI采购预测' },
    '/admin/seals': { module: '印章管理', description: '用印申请' },
    '/admin/visitors': { module: '访客管理', description: '访客登记' },
    '/admin/energy': { module: '能源管理', description: '能耗统计，支持AI节能建议' },
    '/party/members': { module: '党员管理', description: '党员信息' },
    '/party/activities': { module: '组织活动', description: '党建活动，支持AI活动策划' },
    '/party/learning': { module: '学习园地', description: '学习资料，支持AI学习推荐' },
    '/party/development': { module: '发展党员', description: '入党流程' },
    '/party/news': { module: '党建动态', description: '党建新闻' },
    '/data/cockpit': { module: '数据驾驶舱', description: '数据可视化，支持AI洞察分析' },
    '/data/dashboard': { module: '经营驾驶舱', description: '经营数据概览' },
    '/data/reports': { module: '智能报表', description: '报表生成，支持自然语言查询' },
    '/data/trends': { module: '趋势分析', description: '数据趋势，支持AI预测' },
    '/settings/users': { module: '用户管理', description: '用户账号管理' },
    '/settings/roles': { module: '角色权限', description: '权限管理' },
    '/settings/logs': { module: '系统日志', description: '操作日志' },
    '/settings/config': { module: '系统配置', description: '系统设置' },
    '/settings/ai': { module: 'AI配置', description: 'AI模型和参数配置' },
    '/settings/ai-stats': { module: 'AI统计', description: 'AI使用统计' },
    '/ai-assistant': { module: 'AI助手', description: '智能对话助手，提供全方位AI能力' }
};

// 快捷指令配置 - 场景化AI能力
const QUICK_ACTIONS = {
    '/': [
        { label: '🤖 智能工作建议', prompt: '分析我的待办任务，给出优先级建议和时间安排', icon: 'bot' },
        { label: '📊 今日工作概览', prompt: '帮我总结今天的工作安排，包括待办任务、日程和未读公告', icon: 'chart' },
        { label: '📝 生成工作周报', prompt: '根据本周完成的任务和日程，帮我生成工作周报', icon: 'file' },
        { label: '⏰ 到期任务提醒', prompt: '有哪些任务即将到期？帮我设置提醒', icon: 'clock' },
    ],
    '/tasks': [
        { label: '🎯 智能任务分解', prompt: '帮我把这个任务分解成可执行的子任务', icon: 'target' },
        { label: '📊 优先级建议', prompt: '分析我的所有待办任务，根据重要性和紧急程度排序并给出建议', icon: 'chart' },
        { label: '📝 生成任务周报', prompt: '根据本周完成的任务生成工作周报', icon: 'file' },
        { label: '⚠️ 延期风险预警', prompt: '哪些任务存在延期风险？给出处理建议', icon: 'alert' },
        { label: '🔄 批量更新任务', prompt: '帮我批量更新任务状态', icon: 'refresh' },
    ],
    '/projects': [
        { label: '📈 项目进度分析', prompt: '分析当前项目的整体进度情况，识别风险点', icon: 'trending-up' },
        { label: '⚠️ 风险预警', prompt: '有哪些项目存在延期或资源风险？给出预警建议', icon: 'alert' },
        { label: '👥 资源调配建议', prompt: '根据项目进度，给出团队资源调配建议', icon: 'users' },
        { label: '📊 里程碑检查', prompt: '检查各项目关键里程碑完成情况', icon: 'flag' },
    ],
    '/schedules': [
        { label: '📅 智能排期', prompt: '根据我的空闲时间，帮我安排明天的日程', icon: 'calendar' },
        { label: '⚠️ 冲突检测', prompt: '检查本周日程是否有时间冲突', icon: 'alert' },
        { label: '✍️ 会议纪要生成', prompt: '帮我根据会议主题生成会议纪要模板', icon: 'edit' },
        { label: '🎯 最佳会议时间', prompt: '找出本周最适合安排会议的时间段', icon: 'clock' },
    ],
    '/workflow': [
        { label: '📋 待审批汇总', prompt: '汇总我的所有待审批申请，按优先级排序', icon: 'list' },
        { label: '🤖 审批建议', prompt: '根据申请内容给出审批建议', icon: 'bot' },
        { label: '⚠️ 异常申请检测', prompt: '检查是否有异常的审批申请需要注意', icon: 'alert' },
        { label: '📊 审批效率分析', prompt: '分析近期审批效率和瓶颈', icon: 'chart' },
    ],
    '/announcements': [
        { label: '📢 AI生成公告', prompt: '帮我起草一份关于{主题}的公告', icon: 'megaphone' },
        { label: '📝 公告摘要', prompt: '总结最近一周的重要公告内容', icon: 'file' },
        { label: '🔍 公告检索', prompt: '搜索关于{关键词}的历史公告', icon: 'search' },
    ],
    '/email': [
        { label: '✍️ 智能写邮件', prompt: '帮我写一封关于{主题}的工作邮件', icon: 'edit' },
        { label: '📧 会议邀请', prompt: '生成一封会议邀请邮件', icon: 'calendar' },
        { label: '📝 工作汇报', prompt: '帮我起草一份工作汇报邮件', icon: 'file' },
        { label: '🙏 请假申请', prompt: '帮我写一封请假申请邮件', icon: 'clock' },
    ],
    '/documents': [
        { label: '🔍 智能搜索', prompt: '搜索知识库中关于{关键词}的文档', icon: 'search' },
        { label: '📑 最新周报', prompt: '查看最新一期的周报内容并总结关键信息', icon: 'file' },
        { label: '📊 文档分析', prompt: '分析知识库文档的分类和使用情况', icon: 'chart' },
        { label: '📝 文档摘要', prompt: '帮我总结这篇文档的要点', icon: 'file' },
    ],
    '/hr/employees': [
        { label: '👤 员工画像', prompt: '分析{员工姓名}的技能特点和发展建议', icon: 'user' },
        { label: '🔍 智能搜索', prompt: '搜索具有{技能/特征}的员工', icon: 'search' },
        { label: '📊 团队分析', prompt: '分析部门团队结构和人才分布', icon: 'chart' },
    ],
    '/hr/attendance': [
        { label: '📊 考勤分析', prompt: '分析本月考勤数据，找出异常情况', icon: 'chart' },
        { label: '⚠️ 异常提醒', prompt: '有哪些员工考勤异常需要关注？', icon: 'alert' },
        { label: '📈 趋势报告', prompt: '生成考勤趋势分析报告', icon: 'trending-up' },
    ],
    '/hr/performance': [
        { label: '📝 绩效报告生成', prompt: '帮我生成{员工}的绩效评估报告', icon: 'file' },
        { label: '🎯 评分建议', prompt: '根据工作表现给出绩效评分建议', icon: 'target' },
        { label: '📊 绩效对比', prompt: '对比分析团队成员绩效表现', icon: 'chart' },
    ],
    '/hr/training': [
        { label: '📚 学习路径推荐', prompt: '根据{职位/技能}推荐学习路径', icon: 'book' },
        { label: '📊 培训效果分析', prompt: '分析近期培训的效果和反馈', icon: 'chart' },
        { label: '📋 培训计划生成', prompt: '帮我制定一份培训计划', icon: 'list' },
    ],
    '/hr/recruitment': [
        { label: '📝 简历筛选建议', prompt: '根据职位要求筛选合适的简历', icon: 'file' },
        { label: '❓ 面试问题生成', prompt: '为{职位}生成面试问题', icon: 'help' },
        { label: '📊 招聘分析', prompt: '分析当前招聘进度和渠道效果', icon: 'chart' },
    ],
    '/contacts': [
        { label: '🔍 智能搜索', prompt: '搜索{姓名/部门/职位}的联系方式', icon: 'search' },
        { label: '🗺️ 组织关系', prompt: '查看{人员}的组织关系和汇报链', icon: 'map' },
    ],
    '/finance/expense': [
        { label: '🧾 票据识别', prompt: '帮我识别这张发票的信息', icon: 'receipt' },
        { label: '⚠️ 异常检测', prompt: '检查报销申请是否存在异常', icon: 'alert' },
        { label: '📊 费用分析', prompt: '分析本月费用支出情况和趋势', icon: 'chart' },
        { label: '💡 审批建议', prompt: '根据报销政策给出审批建议', icon: 'lightbulb' },
    ],
    '/finance/budget': [
        { label: '⚠️ 预算预警', prompt: '哪些部门预算使用超标？给出预警', icon: 'alert' },
        { label: '📊 执行分析', prompt: '分析各部门预算执行情况', icon: 'chart' },
        { label: '💡 优化建议', prompt: '给出预算优化和调整建议', icon: 'lightbulb' },
    ],
    '/finance/reports': [
        { label: '🤖 AI解读报表', prompt: '解读当前财务报表数据，提炼关键信息', icon: 'bot' },
        { label: '⚠️ 异常指标预警', prompt: '检查财务数据是否有异常指标需要关注', icon: 'alert' },
        { label: '📈 趋势预测', prompt: '基于历史数据预测下期财务趋势', icon: 'trending-up' },
    ],
    '/contracts': [
        { label: '⚠️ 风险识别', prompt: '识别合同中的风险条款', icon: 'alert' },
        { label: '📋 关键条款提取', prompt: '提取合同的关键条款和要点', icon: 'list' },
        { label: '📊 合同分析', prompt: '分析合同执行情况和到期提醒', icon: 'chart' },
    ],
    '/finance/assets': [
        { label: '📊 折旧计算', prompt: '计算资产折旧情况', icon: 'calculator' },
        { label: '⚠️ 盘点异常', prompt: '检查资产盘点是否有异常', icon: 'alert' },
    ],
    '/admin/meetings': [
        { label: '📅 智能排会', prompt: '根据参会人空闲时间推荐最佳会议时间', icon: 'calendar' },
        { label: '✍️ 会议纪要', prompt: '帮我生成会议纪要模板', icon: 'edit' },
        { label: '👥 参会人建议', prompt: '根据会议主题推荐需要参加的人员', icon: 'users' },
    ],
    '/admin/supplies': [
        { label: '📊 采购预测', prompt: '根据历史用量预测下月办公用品需求', icon: 'chart' },
        { label: '⚠️ 库存预警', prompt: '哪些办公用品库存不足需要采购？', icon: 'alert' },
    ],
    '/admin/vehicles': [
        { label: '🚗 调度优化', prompt: '优化今日车辆调度安排', icon: 'car' },
        { label: '🗺️ 路线建议', prompt: '规划最优用车路线', icon: 'map' },
    ],
    '/admin/energy': [
        { label: '📊 能耗分析', prompt: '分析本月能耗数据，找出异常', icon: 'chart' },
        { label: '💡 节能建议', prompt: '给出能源节约建议', icon: 'lightbulb' },
    ],
    '/equipment': [
        { label: '📊 设备统计', prompt: '查看设备统计信息和使用率', icon: 'chart' },
        { label: '🔍 设备搜索', prompt: '搜索{名称/类型}的设备', icon: 'search' },
        { label: '📋 我的借用', prompt: '查看我借用的设备列表', icon: 'list' },
        { label: '🔧 维护提醒', prompt: '哪些设备需要进行维护保养？', icon: 'tool' },
    ],
    '/data/cockpit': [
        { label: '🤖 数据洞察', prompt: '解读当前驾驶舱数据，发现关键洞察', icon: 'bot' },
        { label: '⚠️ 异常预警', prompt: '检测数据异常和风险点', icon: 'alert' },
        { label: '💡 决策建议', prompt: '基于数据给出决策建议', icon: 'lightbulb' },
    ],
    '/data/reports': [
        { label: '🗣️ 自然语言查询', prompt: '帮我查询{数据需求}的报表', icon: 'message' },
        { label: '📊 自动生成报表', prompt: '根据{需求}自动生成分析报表', icon: 'chart' },
    ],
    '/data/trends': [
        { label: '📈 趋势预测', prompt: '预测未来{指标}的变化趋势', icon: 'trending-up' },
        { label: '🔍 拐点识别', prompt: '识别数据趋势的关键拐点', icon: 'search' },
    ],
    '/party/news': [
        { label: '📝 情况摘要', prompt: '总结近期党建工作动态', icon: 'file' },
    ],
    '/party/activities': [
        { label: '📋 活动策划', prompt: '帮我策划一次党建活动', icon: 'list' },
    ],
    '/party/learning': [
        { label: '📚 学习推荐', prompt: '推荐本周党建学习内容', icon: 'book' },
    ],
    '/ai-assistant': [
        { label: '💡 使用帮助', prompt: '介绍你能帮我做什么', icon: 'help' },
        { label: '📊 系统数据查询', prompt: '查看系统整体数据概况', icon: 'chart' },
        { label: '🔧 AI工具列表', prompt: '告诉我你有哪些可用的工具', icon: 'tool' },
    ],
};

// AI Context
const AIContext = createContext(null);

export const useAI = () => {
    const context = useContext(AIContext);
    if (!context) {
        throw new Error('useAI must be used within AIProvider');
    }
    return context;
};

export const AIProvider = ({ children }) => {
    const location = useLocation();

    // 当前页面上下文
    const [pageContext, setPageContext] = useState({
        path: '/',
        module: '工作台',
        description: '',
        selectedItems: [],
        filters: {},
        customData: null
    });

    // 悬浮面板状态
    const [isFloatingOpen, setIsFloatingOpen] = useState(false);
    const [floatingMinimized, setFloatingMinimized] = useState(false);

    // 悬浮面板的聊天记录（在精简版和完整版之间共享）
    const [floatingMessages, setFloatingMessages] = useState([]);

    // 预填充的消息
    const [prefillMessage, setPrefillMessage] = useState('');

    // 根据路由自动更新页面上下文
    useEffect(() => {
        const path = location.pathname;
        const contextInfo = PAGE_CONTEXTS[path] ||
            Object.entries(PAGE_CONTEXTS).find(([key]) => path.startsWith(key))?.[1] ||
            { module: '未知页面', description: '' };

        setPageContext(prev => ({
            ...prev,
            path,
            module: contextInfo.module,
            description: contextInfo.description
        }));
    }, [location.pathname]);

    // 获取当前页面的快捷指令
    const getQuickActions = useCallback(() => {
        const path = location.pathname;
        return QUICK_ACTIONS[path] ||
            Object.entries(QUICK_ACTIONS).find(([key]) => path.startsWith(key))?.[1] ||
            QUICK_ACTIONS['/'];
    }, [location.pathname]);

    // 更新选中项（用于批量操作上下文）
    const setSelectedItems = useCallback((items) => {
        setPageContext(prev => ({ ...prev, selectedItems: items }));
    }, []);

    // 更新筛选条件（用于搜索上下文）
    const setFilters = useCallback((filters) => {
        setPageContext(prev => ({ ...prev, filters }));
    }, []);

    // 设置自定义上下文数据
    const setCustomData = useCallback((data) => {
        setPageContext(prev => ({ ...prev, customData: data }));
    }, []);

    // 打开AI助手并预填充消息
    const openWithMessage = useCallback((message) => {
        setPrefillMessage(message);
        setIsFloatingOpen(true);
        setFloatingMinimized(false);
    }, []);

    // 生成系统上下文提示
    const getSystemContext = useCallback(() => {
        const { module, description, selectedItems, filters, customData } = pageContext;

        let context = `用户当前在「${module}」页面`;
        if (description) {
            context += `（${description}）`;
        }

        if (selectedItems.length > 0) {
            context += `，已选择 ${selectedItems.length} 个项目`;
        }

        if (Object.keys(filters).length > 0) {
            context += `，当前筛选条件：${JSON.stringify(filters)}`;
        }

        if (customData) {
            context += `，附加信息：${JSON.stringify(customData)}`;
        }

        return context;
    }, [pageContext]);

    const value = {
        // 状态
        pageContext,
        isFloatingOpen,
        floatingMinimized,
        prefillMessage,
        floatingMessages,

        // 方法
        setSelectedItems,
        setFilters,
        setCustomData,
        getQuickActions,
        getSystemContext,
        openWithMessage,

        // 悬浮面板控制
        setIsFloatingOpen,
        setFloatingMinimized,
        setFloatingMessages,
        clearPrefillMessage: () => setPrefillMessage(''),
        clearFloatingMessages: () => setFloatingMessages([])
    };

    return (
        <AIContext.Provider value={value}>
            {children}
        </AIContext.Provider>
    );
};

export default AIContext;
