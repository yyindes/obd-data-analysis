/**
 * 官网页面数据初始化脚本 (V3)
 * 解决 404 错误并提供默认内容
 */

require('dotenv').config({ path: '../.env' });
const db = require('./db');

// Handle environment variables if DATABASE_URL is missing
if (!process.env.DATABASE_URL) {
    const dbHost = process.env.DB_HOST || 'localhost';
    const dbPort = process.env.DB_PORT || 5432;
    const dbUser = process.env.DB_USER || 'postgres';
    const dbPass = process.env.DB_PASSWORD || 'admin';
    const dbName = process.env.DB_NAME || 'oa_database';
    process.env.DATABASE_URL = `postgresql://${dbUser}:${dbPass}@${dbHost}:${dbPort}/${dbName}`;
}

async function seedPages() {
    console.log('🔄 开始初始化 website_pages 数据...');

    try {
        await db.initDatabase();
        console.log('✅ 数据库连接成功');

        const pages = [
            // 1. 全局配置
            {
                slug: 'site-config',
                title: '站点全局配置',
                content: JSON.stringify({
                    name: "成都机动车环保技术有限公司",
                    nameEn: "Chengdu Vehicle Environmental Protection Technology Co., Ltd.",
                    shortNameEn: "CDEPT",
                    description: "依托国家级重点实验室，我们致力于移动源污染防治技术研究、检验检测服务及环境大数据分析，为建设美丽中国贡献科技力量。",
                    contact: {
                        address: "四川省成都市龙泉驿区成龙大道二段2088号",
                        phone: "028-63067119",
                        email: "contact@cdept.com"
                    },
                    copyright: "© 2024 成都机动车环保技术有限公司 版权所有",
                    icp: "蜀ICP备2021008888号-1",
                    police: "川公网安备 51011202000123号"
                })
            },
            {
                slug: 'seo-config',
                title: 'SEO 全局配置',
                content: JSON.stringify({
                    default: {
                        title: "成都机动车环保技术有限公司-官网",
                        description: "成都机动车环保技术有限公司，专注于机动车排放检测、移动源污染防治与科研攻关。",
                        keywords: "机动车环保, 排放检测, 移动源污染, 成都环保, 尾气治理"
                    },
                    home: {
                        title: "首页",
                        description: "成都机动车环保技术有限公司官网首页，展示最新动态、核心业务与科研成果。",
                        keywords: "首页, 动态, 业务, 检测"
                    },
                    about: {
                        title: "关于我们",
                        description: "了解成都机动车环保技术有限公司的发展历程、组织架构、荣誉奖项等信息。",
                        keywords: "关于我们, 历程, 架构, 荣誉"
                    }
                })
            },

            // 2. 关于我们模块
            {
                slug: 'about-intro',
                title: '公司简介',
                content: `
                    <div class="prose prose-lg text-slate-600 max-w-none">
                        <p>成都机动车环保技术有限公司成立于2020年3月31日，是成都市属全资国有企业，由成都市生态环境局委托管理。</p>
                        <p>作为成都市打造国家级移动源污染防治平台的重要载体，公司致力于提供专业的机动车排放检测、治理技术研究及大数据分析服务。</p>
                        <p>我们依托生态环境部机动车污染控制与模拟重点实验室（成都基地），拥有国内领先的检测设备和科研团队。</p>
                    </div>
                `
            },
            {
                slug: 'about-timeline',
                title: '发展历程',
                content: JSON.stringify([
                    { year: '2020', title: '公司成立', desc: '成都机动车环保技术有限公司正式成立，开启发展新征程。' },
                    { year: '2021', title: '平台建设', desc: '成都市机动车污染防治技术平台项目正式启动。' },
                    { year: '2022', title: '实验室投运', desc: '生态环境部重点实验室成都基地正式投入运行。' },
                    { year: '2023', title: '资质认定', desc: '顺利取得 CMA 资质认定和 CNAS 实验室认可。' },
                    { year: '2024', title: '全面发展', desc: '业务范围覆盖全国，科研成果转化取得突破。' }
                ])
            },
            {
                slug: 'about-structure',
                title: '组织架构',
                content: JSON.stringify([
                    { title: '综合管理部', icon: 'Users', items: ['行政办', '人力资源', '财务部'] },
                    { title: '业务运营中心', icon: 'Target', highlight: true, items: ['轻型车部', '重型车部', '业务部'] },
                    { title: '技术质量部', icon: 'CheckCircle', items: ['技术部', '质保部', '安环部'] }
                ])
            },
            {
                slug: 'about-partners',
                title: '合作伙伴',
                content: JSON.stringify([
                    { name: '中国汽车工程研究院', logo: '' },
                    { name: '中汽研汽车检验中心', logo: '' },
                    { name: '清华大学环境学院', logo: '' }
                ])
            },
            {
                slug: 'about-honor',
                title: '公司荣誉',
                content: JSON.stringify([
                    { icon: 'Award', title: '国家级高新技术企业', desc: '表彰在环保技术研发领域的突出贡献', year: '2024' },
                    { icon: 'CheckCircle', title: '四川省诚信企业', desc: '坚持诚信经营，服务社会发展', year: '2023' }
                ])
            },
            {
                slug: 'about-contact',
                title: '联系我们',
                content: JSON.stringify({
                    address: "四川省成都市龙泉驿区成龙大道二段2088号",
                    phone: "028-63067119",
                    email: "contact@cdept.com",
                    mapUrl: "https://ditu.amap.com/"
                })
            },
            {
                slug: 'about-video',
                title: '视频专区',
                content: JSON.stringify([
                    { title: '公司形象宣传片', url: '', date: '2024-01-01', views: 1200 },
                    { title: '实验室环境展示', url: '', date: '2023-12-15', views: 800 }
                ])
            },

            // 3. 科技创新 & 检验检测
            {
                slug: 'testing-scope',
                title: '检验检测范围',
                content: JSON.stringify(['轻型汽油车排放测试', '重型柴油车排放测试', '非道路移动机械检测'])
            },
            {
                slug: 'innovation-platform',
                title: '科研平台',
                content: '<h3>国家级垂直科研平台</h3><p>依托重点实验室，开展前瞻性环保技术研究。</p>'
            },
            {
                slug: 'cooperation-intro',
                title: '招商合作介绍',
                content: '<h2>诚邀合作伙伴</h2><p>期待在机动车检测设备、环保技术转化等领域与您共赢。</p>'
            },

            // 4. 首页增强配置
            {
                slug: 'home-services',
                title: '首页核心业务配置',
                content: JSON.stringify([
                    {
                        icon: 'Microscope',
                        title: '轻型车测试中心',
                        desc: '具备国六及以下排放标准的轻型车全项检测能力',
                        link: '/website/testing#light',
                        color: 'from-blue-600 to-cyan-500',
                        image: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800',
                    },
                    {
                        icon: 'FlaskConical',
                        title: '重型车测试中心',
                        desc: '拥有国内领先的重型发动机与整车排放测试平台',
                        link: '/website/testing#heavy',
                        color: 'from-emerald-600 to-teal-500',
                        image: 'https://images.unsplash.com/photo-1580983218765-f663bec07b37?w=800',
                    },
                    {
                        icon: 'Building2',
                        title: '光化学烟雾箱',
                        desc: '西南地区首个大型大气环境模拟研究舱',
                        link: '/website/innovation#platform',
                        color: 'from-cyan-600 to-blue-500',
                        image: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800',
                    }
                ])
            },
            {
                slug: 'home-stats',
                title: '首页统计数据配置',
                content: JSON.stringify([
                    { label: '总投资额', value: '17亿', unit: '+' },
                    { label: '占地面积', value: '131', unit: '亩' },
                    { label: '专业技术人员', value: '200', unit: '+' },
                    { label: '资质认证', value: '50', unit: '项+' }
                ])
            },

            // 5. 页面头部配置 (Page Headers)
            {
                slug: 'page-header-about',
                title: '关于我们 - 页面头部配置',
                content: JSON.stringify({
                    title: "关于我们",
                    subtitle: "作为成都市属国有企业，我们依托国家级重点实验室，致力于提供专业的移动源污染防治技术支持与服务。",
                    backgroundImage: "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600"
                })
            },
            {
                slug: 'page-header-news',
                title: '新闻中心 - 页面头部配置',
                content: JSON.stringify({
                    title: "新闻中心",
                    subtitle: "了解公司最新动态、行业资讯以及通知公告。",
                    backgroundImage: "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1600"
                })
            },
            {
                slug: 'page-header-party',
                title: '党建引领 - 页面头部配置',
                content: JSON.stringify({
                    title: "党建引领",
                    subtitle: "坚持党建引领，推动企业高质量发展。",
                    backgroundImage: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1600"
                })
            },
            {
                slug: 'page-header-testing',
                title: '检验检测 - 页面头部配置',
                content: JSON.stringify({
                    title: "检验检测",
                    subtitle: "提供全面、专业、高效的机动车排放检测服务。",
                    backgroundImage: "https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=1600"
                })
            },
            {
                slug: 'page-header-innovation',
                title: '科技创新 - 页面头部配置',
                content: JSON.stringify({
                    title: "科技创新",
                    subtitle: "依托重点实验室开展前瞻性环保技术研究。",
                    backgroundImage: "https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=1600"
                })
            },
            {
                slug: 'page-header-disclosure',
                title: '信息公示 - 页面头部配置',
                content: JSON.stringify({
                    title: "信息公示",
                    subtitle: "依法合规进行国有企业重要信息披露。",
                    backgroundImage: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1600"
                })
            },
            {
                slug: 'page-header-cooperation',
                title: '招商合作 - 页面头部配置',
                content: JSON.stringify({
                    title: "招商合作",
                    subtitle: "诚邀合作伙伴，共创美好未来。",
                    backgroundImage: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1600"
                })
            },

            // 6. 其它模块增强配置
            {
                slug: 'testing-equipment',
                title: '先进设备展示',
                content: JSON.stringify([
                    { name: '轻型车测功机', desc: '48英寸双轴大直径滚筒，支持高精度动态测试' },
                    { name: '超低排放分析系统', desc: '支持国六/欧六b及加州超低排放标准监测' },
                    { name: '重型转毂试验平台', desc: '国内领先的重型整车、发动机全项排放测试能力' },
                    { name: '颗粒物计数器(PN)', desc: '高分辨率颗粒物粒径分布及数量在线分析仪' },
                    { name: '光化学模拟仓', desc: '研究大气复合污染及光化学反应的关键实验装置' },
                    { name: 'PEMS移动测试平台', desc: '应对RDE道路实际行驶排放测试要求的便携式系统' }
                ])
            },
            {
                slug: 'testing-standard',
                title: '资质与标准配置',
                content: JSON.stringify({
                    qualifications: [
                        { icon: 'Award', title: 'CNAS认可实验室', desc: '由中国合格评定国家认可委员会通过评审' },
                        { icon: 'Shield', title: 'CMA资质认定', desc: '具备向社会出具公正性检测报告的法定能力' },
                        { icon: 'Gauge', title: '环保部认证', desc: '国家环保总局授权的排放检测定点单位' },
                        { icon: 'Zap', title: '高新技术企业', desc: '致力于环保检测技术研发的国家高新企业' }
                    ],
                    standardsList: [
                        'GB 18352.6-2016 轻型汽车污染物排放限值',
                        'GB 17691-2018 重型柴油车污染物排放限值',
                        'GB 18285-2018 汽油车污染物排放限值',
                        'JJF 1221-2009 汽车排气分析仪校准规范',
                        'CMA/CNAS 实验室通用管理规范'
                    ]
                })
            },
            {
                slug: 'innovation-achievement',
                title: '科技成果概况',
                content: '<h3>主要科研成果</h3><p>公司累计承担国家及省部级课题20余项，获得多项行业科技进步奖，并在核心期刊发表高水平论文50余篇。</p>'
            },
            {
                slug: 'innovation-team',
                title: '科研团队介绍',
                content: '<p>拥有一支由资深行业专家、博士及硕士组成的专业科研团队。技术人员占比超过80%，涵盖了环境工程、动力工程、测试技术等多个专业领域。</p>'
            }
        ];

        console.log(`📦 准备写入 ${pages.length} 个页面配置...`);

        for (const page of pages) {
            await db.query(`
                INSERT INTO website_pages (slug, title, content, updated_at)
                VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
                ON CONFLICT (slug) DO UPDATE
                SET title = EXCLUDED.title, content = EXCLUDED.content, updated_at = CURRENT_TIMESTAMP
            `, [page.slug, page.title, page.content]);
            console.log(`✅ 已更新/插入: ${page.slug}`);
        }

        console.log('🎉 官网页面数据初始化完成！');
        process.exit(0);
    } catch (err) {
        console.error('❌ 初始化失败:', err);
        process.exit(1);
    }
}

seedPages();
