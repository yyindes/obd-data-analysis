/**
 * RAG 配置服务
 * 将 RAG 触发规则从硬编码改为可配置
 */

// 默认配置
const DEFAULT_CONFIG = {
    // 最小查询长度
    minQueryLength: 4,

    // 排除的简单问候语
    excludePatterns: [
        '^[一-龥]{2,4}$',
        '^(你好|嗯|嘿|hi|hello|thanks|谢谢|再见|拜拜)$'
    ],

    // 工具调用模式（不触发 RAG）
    toolPatterns: [
        '查看.*日程', '创建.*日程', '查看.*任务', '创建.*任务',
        '查看.*设备', '借用.*设备', '查看.*公告', '查看.*员工',
        '今天.*安排', '本周.*安排', '待办.*任务'
    ],

    // RAG 触发模式
    triggerPatterns: [
        // 基础查询词
        '什么是', '怎么', '如何', '为什么', '哪些', '多少', '请问', '告诉我',
        '解释', '说明', '介绍', '分析', '总结', '详情', '查询', '搜索',

        // 文档与报告类
        '周报', '报告', '文档', '资料', '知识库',
        '第\\d+期', '总第\\d+期', '最新一期', '上一期', '近期',
        '活动水平', '攻坚工作', '污染防治',

        // 机动车与车辆类
        '移动源', '机动车', '汽车', '车辆',
        '柴油车', '汽油车', '新能源车', '电动车',
        '重型货车', '轻型货车', '载客汽车', '小微型',
        '渣土车', '工程车', '特种车辆',
        '保有量', '注册量', '上牌量',

        // 排放标准类
        '国II', '国2', '国二', '国III', '国3', '国三', '国IV', '国4', '国四',
        '国V', '国5', '国五', '国VI', '国6', '国六',
        '排放标准', '排放限值', '超标',

        // 监测与检测类
        '监测', '检测', '检验', '抽测', '排放', '尾气',
        '监督', '监管', '抽检', '年检', '路检',
        'OBD', '在线监测', '远程监控',
        'GB18285', 'GB3847', '国标',

        // 污染治理类
        '污染', '环保', '治理', '攻坚', '防治',
        '限行', '禁行', '维修', '淘汰',
        '油气回收', '加油站',

        // 交通与出行类
        '出行量', '车流量', '通行量', '行驶量',
        '中心城区', '二圈层', '三圈层',
        '国控点', '重点区域', '交通拥堵',
        '日均', '时段', '高峰', '低峰',

        // 非道路移动机械类
        '非道路移动机械', '工程机械', '挖掘机', '装载机',
        '叉车', '推土机', '压路机', '起重机',
        '进出场', '在场设备', '登记备案',

        // 数据与统计类
        '数据', '统计', '数量', '比例', '占比',
        '趋势', '增长', '下降', '环比', '同比',
        '平均值', '最高值', '最低值', '峰值',
        '合格率', '超标率', '通过率',

        // 时间范围类
        '最近', '上周', '本周', '上月', '本月',
        '去年', '今年', '第.?季度', '年度',
        '怎么样', '什么情况', '概况', '进展',

        // 组织与工作类
        '成都市', '生态环境局', '交警', '交通局',
        '工作开展', '工作情况', '工作进展',
        '规定', '流程', '制度', '政策', '方案', '标准', '要求'
    ]
};

// 当前配置（可从数据库加载）
let currentConfig = { ...DEFAULT_CONFIG };

/**
 * 加载 RAG 配置
 * 可以从数据库或配置文件加载
 */
async function loadConfig() {
    try {
        // 尝试从系统配置表加载
        const { queryOne } = require('../db');
        const row = await queryOne("SELECT value FROM system_config WHERE key = 'rag_config'");
        if (row?.value) {
            const dbConfig = JSON.parse(row.value);
            currentConfig = { ...DEFAULT_CONFIG, ...dbConfig };
            console.log('📦 RAG: 配置已从数据库加载');
        }
    } catch (e) {
        // 使用默认配置
        console.log('📦 RAG: 使用默认配置');
    }
    return currentConfig;
}

/**
 * 保存 RAG 配置到数据库
 */
async function saveConfig(config) {
    try {
        const { run } = require('../db');
        const configJson = JSON.stringify(config);
        await run(
            `INSERT INTO system_config (key, value, updated_at) 
       VALUES ('rag_config', $1, NOW()) 
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW()`,
            [configJson]
        );
        currentConfig = { ...DEFAULT_CONFIG, ...config };
        return { success: true };
    } catch (e) {
        return { success: false, error: e.message };
    }
}

/**
 * 获取当前配置
 */
function getConfig() {
    return { ...currentConfig };
}

/**
 * 判断是否应该使用 RAG
 * @param {string} message - 用户消息
 * @returns {boolean}
 */
function shouldUseRAG(message) {
    const config = currentConfig;

    // 长度检查
    if (message.length < config.minQueryLength) return false;

    // 排除模式检查
    for (const pattern of config.excludePatterns) {
        if (new RegExp(pattern, 'i').test(message)) return false;
    }

    // 工具模式检查（排除）
    for (const pattern of config.toolPatterns) {
        if (new RegExp(pattern).test(message)) return false;
    }

    // 触发模式检查
    for (const pattern of config.triggerPatterns) {
        if (new RegExp(pattern, 'i').test(message)) return true;
    }

    return false;
}

/**
 * 提取查询关键词
 */
function extractKeywords(text) {
    const stopWords = new Set([
        '的', '了', '是', '在', '我', '有', '和', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你',
        '会', '着', '没有', '看', '好', '自己', '这', '那', '什么', '呢', '吗', '啊', '怎么', '怎样', '如何', '为什么',
        '可以', '能', '不能', '应该', '需要', '请', '帮', '我', '帮我', '查询', '告诉', '哪些', '哪个', '这个', '那个',
        '有没有', '是否', '是不是', '能不能', '一下', '问', '问一下', '想', '想知道', '知道', '了解'
    ]);

    const words = text
        .replace(/[\uff0c\u3002\uff1f\uff01\u3001\uff1a\uff1b\u201c\u201d\u2018\u2019\uff08\uff09\u3010\u3011\u300a\u300b,.?!:;"'()\[\]<>\s]+/g, ' ')
        .split(' ')
        .filter(w => w.length >= 2 && !stopWords.has(w));

    return [...new Set(words)];
}

module.exports = {
    loadConfig,
    saveConfig,
    getConfig,
    shouldUseRAG,
    extractKeywords,
    DEFAULT_CONFIG
};
