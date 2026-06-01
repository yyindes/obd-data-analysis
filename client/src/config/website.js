/**
 * Website Global Configuration
 * 官网全站配置中心
 */

// 1. 新闻资讯分类
export const NEWS_CATEGORIES = [
    { id: 'company', label: '公司要闻' },
    { id: 'industry', label: '行业动态' },
    { id: 'notifications', label: '通知公告' },
    { id: 'party', label: '党建动态' },
    { id: 'testing', label: '检验检测' },
    { id: 'innovation', label: '科技创新' }
];

// 2. 信息公示类型
export const DISCLOSURE_TYPES = [
    { id: 'procurement', label: '项目招采', iconKey: 'Briefcase' }, // IconKey for mapping
    { id: 'recruitment', label: '员工招聘', iconKey: 'Users' },
    { id: 'lease', label: '资产招租', iconKey: 'Building' },
    { id: 'other', label: '其他公示', iconKey: 'ClipboardList' },
    { id: 'capability', label: '能力清单', iconKey: 'Award' },
    { id: 'demand', label: '需求清单', iconKey: 'Target' }
];

// 3. 信息公示子类型 (Nodes)
export const DISCLOSURE_SUBTYPES = {
    'procurement': ['交易公告', '变更公告', '流标或终止公告', '评标结果公示', '中标结果公布'],
    'recruitment': ['招聘公告', '资格审核名单', '笔试成绩', '面试成绩', '拟聘人员名单'],
    'lease': ['交易公告', '变更公告', '结果公告'],
    'other': ['企业重大事项', '社会责任', '其他'],
    'capability': ['检测能力', '科研能力', '服务能力'],
    'demand': ['技术需求', '人才需求', '设备需求']
};

// 4. 信息公示状态
export const DISCLOSURE_STATUSES = [
    '进行中',
    '筹备中',
    '已结束',
    '已公示',
    '待发布',
    '询价中',
    '招租中',
    '热招'
];
