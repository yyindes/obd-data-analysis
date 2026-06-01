require('dotenv').config({ path: '../.env' });
const db = require('./db');
const { v4: uuidv4 } = require('uuid');

async function seedWebsiteDataV2() {
    console.log('🔄 开始初始化官网测试数据 (V2) ...');

    try {
        await db.initDatabase();
        console.log('✅ 数据库连接成功');

        // Clean up existing data to avoid duplicates/confusion
        console.log('🧹 清理现有官网测试数据...');
        await db.query('DELETE FROM website_banners');
        await db.query('DELETE FROM website_news');
        await db.query('DELETE FROM website_disclosures');

        // 1. Add Banners
        console.log('🖼️ 添加轮播图...');
        const banners = [
            {
                title: '专注移动源污染防治',
                subtitle: '引领行业技术创新',
                image_url: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=1600',
                link: '/website/about',
                sort_order: 1
            },
            {
                title: '国家级检验检测中心',
                subtitle: '专业·权威·公正',
                image_url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=1600',
                link: '/website/testing',
                sort_order: 2
            },
            {
                title: '绿色低碳发展先行者',
                subtitle: '助力实现碳达峰碳中和目标',
                image_url: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=1600',
                link: '/website/innovation',
                sort_order: 3
            },
            {
                title: '党建引领由于发展',
                subtitle: '不忘初心 牢记使命',
                image_url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=1600',
                link: '/website/party',
                sort_order: 4
            },
            {
                title: '人才兴企 创新驱动',
                subtitle: '打造高素质专业化人才队伍',
                image_url: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1600',
                link: '/website/recruitment',
                sort_order: 5
            }
        ];

        for (const b of banners) {
            await db.queryOne(
                'INSERT INTO website_banners (id, title, subtitle, image_url, link, sort_order, is_active) VALUES ($1, $2, $3, $4, $5, $6, 1) RETURNING *',
                [uuidv4(), b.title, b.subtitle, b.image_url, b.link, b.sort_order]
            );
        }
        console.log(`✅ 添加了 ${banners.length} 条轮播图`);

        // 2. Add News
        console.log('📰 添加新闻资讯...');
        const newsItems = [
            { title: '公司召开2025年度工作部署会', category: 'company', date: '2024-12-19' },
            { title: '我司成功中标成都市机动车尾气遥感监测项目', category: 'company', date: '2024-12-15' },
            { title: '深入学习贯彻党的二十大精神，推动企业高质量发展', category: 'company', date: '2024-12-10' },
            { title: '轻型车测试中心顺利通过CNAS复评审', category: 'company', date: '2024-12-05' },
            { title: '公司开展“安全生产月”系列活动', category: 'company', date: '2024-12-01' },

            { title: '国家发改委：大力发展绿色低碳产业', category: 'industry', date: '2024-12-18' },
            { title: '生态环境部发布《中国移动源环境管理年报（2024）》', category: 'industry', date: '2024-12-12' },
            { title: '新能源汽车动力电池回收利用管理办法将出台', category: 'industry', date: '2024-12-08' },
            { title: '2024年中国汽车工程学会年会在京召开', category: 'industry', date: '2024-12-04' },
            { title: '全球碳市场机制取得新进展', category: 'industry', date: '2024-11-30' },

            { title: '关于2025年春节放假安排的通知', category: 'notifications', date: '2024-12-20' },
            { title: '关于开展2024年度员工满意度调查的通知', category: 'notifications', date: '2024-12-16' },
            { title: '办公区域冬季用电安全提示', category: 'notifications', date: '2024-12-14' },
            { title: '关于启用新版OA办公系统的通知', category: 'notifications', date: '2024-12-01' }
        ];

        for (const n of newsItems) {
            await db.queryOne(
                'INSERT INTO website_news (id, title, category, summary, content, image_url, is_published, publish_date) VALUES ($1, $2, $3, $4, $5, $6, 1, $7) RETURNING *',
                [
                    uuidv4(),
                    n.title,
                    n.category,
                    `${n.title} - 这里是新闻摘要内容。展示了新闻的主要信息，吸引用户点击阅读详情...`,
                    `<p>这里是${n.title}的详细内容。</p><p>正文内容...</p>`,
                    `https://images.unsplash.com/photo-${Math.floor(Math.random() * 1000000)}?w=600`,
                    new Date(n.date)
                ]
            );
        }
        console.log(`✅ 添加了 ${newsItems.length} 条新闻`);

        // 3. Add Disclosures
        console.log('📢 添加信息公示...');
        const disclosures = [
            { title: '2025年度实验设备采购项目招标公告', type: 'procurement', sub_type: '交易公告' },
            { title: '办公楼装修工程施工中标结果公示', type: 'procurement', sub_type: '中标结果公布' },
            { title: 'IT基础设施升级改造项目询价公告', type: 'procurement', sub_type: '交易公告' },
            { title: '检验检测业务系统采购项目流标公告', type: 'procurement', sub_type: '流标或终止公告' },
            { title: '车辆维修保养服务定点采购项目变更公告', type: 'procurement', sub_type: '变更公告' },

            { title: '2025年春季校园招聘公告', type: 'recruitment', sub_type: '招聘公告' },
            { title: '2024年社会招聘拟聘人员名单公示', type: 'recruitment', sub_type: '拟聘人员名单' },
            { title: '技术研发岗面试成绩公示', type: 'recruitment', sub_type: '面试成绩' },
            { title: '行政管理岗笔试成绩查询', type: 'recruitment', sub_type: '笔试成绩' },

            { title: '闲置办公设备公开拍卖公告', type: 'lease', sub_type: '交易公告' },
            { title: '临街商铺招租竞价结果公示', type: 'lease', sub_type: '结果公告' },
            { title: '检测设备租赁服务招商公告', type: 'lease', sub_type: '交易公告' },

            { title: '2024年度企业社会责任报告', type: 'other', sub_type: '社会责任' },
            { title: '关于变更公司注册资本的公告', type: 'other', sub_type: '企业重大事项' },
            { title: '2024年度环保信用评价结果', type: 'other', sub_type: '其他' }
        ];

        for (const d of disclosures) {
            await db.queryOne(
                'INSERT INTO website_disclosures (id, title, type, sub_type, status, content, publish_date) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
                [
                    uuidv4(),
                    d.title,
                    d.type,
                    d.sub_type,
                    '公示中',
                    `<p>这里是${d.title}的详细内容。</p><p>公示期：2024年12月20日至2024年12月27日。</p>`,
                    new Date()
                ]
            );
        }
        console.log(`✅ 添加了 ${disclosures.length} 条信息公示`);

        console.log('🎉 官网深度检查数据初始化完成！');
        process.exit(0);
    } catch (err) {
        console.error('❌ 初始化失败:', err);
        process.exit(1);
    }
}

seedWebsiteDataV2();
