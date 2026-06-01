/**
 * 官网测试数据初始化脚本
 * 运行: node seed_website.js
 */

require('dotenv').config({ path: '../.env' });
const db = require('./db');
const { v4: uuidv4 } = require('uuid');

async function seedWebsiteData() {
    console.log('开始初始化官网测试数据...');

    try {
        // Initialize database connection first
        await db.initDatabase();
        console.log('数据库连接成功');

        // 1. 添加轮播图
        const banners = [
            {
                id: uuidv4(),
                title: '专注移动源污染防治',
                subtitle: '引领行业技术创新',
                image_url: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=1600',
                link: '/website/about',
                sort_order: 1,
                is_active: 1
            },
            {
                id: uuidv4(),
                title: '国家级检验检测中心',
                subtitle: '专业·权威·公正',
                image_url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=1600',
                link: '/website/testing',
                sort_order: 2,
                is_active: 1
            },
            {
                id: uuidv4(),
                title: '光化学烟雾箱实验室',
                subtitle: '西南地区首个大型大气环境模拟研究舱',
                image_url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=1600',
                link: '/website/innovation',
                sort_order: 3,
                is_active: 1
            }
        ];

        for (const banner of banners) {
            await db.run(
                `INSERT INTO website_banners (id, title, subtitle, image_url, link, sort_order, is_active) 
                 VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`,
                [banner.id, banner.title, banner.subtitle, banner.image_url, banner.link, banner.sort_order, banner.is_active]
            );
        }
        console.log(`✅ 添加了 ${banners.length} 条轮播图`);

        // 2. 添加新闻
        const newsItems = [
            {
                id: uuidv4(),
                title: '公司成功通过CMA/CNAS资质复评审',
                category: 'company',
                summary: '日前，公司顺利通过了中国合格评定国家认可委员会（CNAS）和计量认证（CMA）的复评审，继续保持双重资质认证。',
                content: '<p>日前，公司顺利通过了中国合格评定国家认可委员会（CNAS）和计量认证（CMA）的复评审，继续保持双重资质认证。</p><p>此次评审组对公司的质量管理体系、技术能力、设备设施等方面进行了全面审核，对公司的专业能力给予了高度评价。</p>',
                image_url: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800',
                is_published: 1,
                publish_date: new Date('2024-12-15')
            },
            {
                id: uuidv4(),
                title: '国六排放标准检测能力建设取得新突破',
                category: 'company',
                summary: '公司顺利完成国六排放标准全项检测能力建设，可为企业提供完整的排放检测服务。',
                content: '<p>公司顺利完成国六排放标准全项检测能力建设，可为企业提供完整的排放检测服务。</p>',
                image_url: 'https://images.unsplash.com/photo-1580983218765-f663bec07b37?w=800',
                is_published: 1,
                publish_date: new Date('2024-12-10')
            },
            {
                id: uuidv4(),
                title: '生态环境部发布最新机动车污染防治年报',
                category: 'industry',
                summary: '生态环境部日前发布《中国移动源环境管理年报（2024）》，公布了2023年全国机动车等移动源污染排放情况。',
                content: '<p>生态环境部日前发布《中国移动源环境管理年报（2024）》，公布了2023年全国机动车等移动源污染排放情况。</p>',
                image_url: 'https://images.unsplash.com/photo-1611273426858-450d8e3c9fce?w=800',
                is_published: 1,
                publish_date: new Date('2024-12-08')
            },
            {
                id: uuidv4(),
                title: '关于2024年度设备采购项目中标公告',
                category: 'notifications',
                summary: '现就2024年度检测设备采购项目中标结果进行公告。',
                content: '<p>现就2024年度检测设备采购项目中标结果进行公告。中标供应商：XX仪器有限公司，中标金额：XXX万元。</p>',
                image_url: null,
                is_published: 1,
                publish_date: new Date('2024-12-05')
            },
            {
                id: uuidv4(),
                title: '公司开展"学习贯彻党的二十大精神"主题党日活动',
                category: 'party',
                summary: '公司党支部组织全体党员开展了"深入学习贯彻党的二十大精神"主题党日活动。',
                content: '<p>公司党支部组织全体党员开展了"深入学习贯彻党的二十大精神"主题党日活动，切实增强党员的政治意识和责任担当。</p>',
                image_url: 'https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?w=800',
                is_published: 1,
                publish_date: new Date('2024-12-01')
            }
        ];

        for (const news of newsItems) {
            await db.run(
                `INSERT INTO website_news (id, title, category, summary, content, image_url, is_published, publish_date) 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (id) DO NOTHING`,
                [news.id, news.title, news.category, news.summary, news.content, news.image_url, news.is_published, news.publish_date]
            );
        }
        console.log(`✅ 添加了 ${newsItems.length} 条新闻`);

        // 3. 添加信息公示
        const disclosures = [
            // 项目招采
            {
                id: uuidv4(),
                title: '2024年度实验室设备升级采购项目招标公告',
                type: 'procurement',
                sub_type: '设备采购',
                status: '进行中',
                publish_date: new Date('2024-12-18'),
                content: '<p>本公司拟对实验室检测设备进行升级采购，现面向全国公开招标，欢迎符合条件的供应商参与投标。</p>'
            },
            {
                id: uuidv4(),
                title: '办公楼装修工程施工单位招选公告',
                type: 'procurement',
                sub_type: '工程招标',
                status: '进行中',
                publish_date: new Date('2024-12-15'),
                content: '<p>办公楼装修工程项目现公开招选施工单位。</p>'
            },
            // 员工招聘
            {
                id: uuidv4(),
                title: '2024年度科研人员招聘公告',
                type: 'recruitment',
                sub_type: '社会招聘',
                status: '进行中',
                publish_date: new Date('2024-12-10'),
                content: '<p>因业务发展需要，现公开招聘环境检测工程师3名、数据分析师2名。</p>'
            },
            {
                id: uuidv4(),
                title: '2025年应届毕业生招聘启事',
                type: 'recruitment',
                sub_type: '校园招聘',
                status: '进行中',
                publish_date: new Date('2024-12-01'),
                content: '<p>欢迎2025届优秀毕业生加入我们！</p>'
            },
            // 资产招租
            {
                id: uuidv4(),
                title: '厂区闲置仓库招租公告',
                type: 'lease',
                sub_type: '仓储招租',
                status: '进行中',
                publish_date: new Date('2024-12-12'),
                content: '<p>厂区闲置仓库现对外招租，面积约500平方米。</p>'
            },
            // 其他公示
            {
                id: uuidv4(),
                title: '2024年第三季度财务公示',
                type: 'other',
                sub_type: '财务公示',
                status: '已结束',
                publish_date: new Date('2024-10-15'),
                content: '<p>根据国有企业信息公开要求，现将2024年第三季度财务情况进行公示。</p>'
            },
            // 能力清单
            {
                id: uuidv4(),
                title: '公司检测能力清单（2024版）',
                type: 'capability',
                sub_type: '检测能力',
                status: '进行中',
                publish_date: new Date('2024-11-01'),
                content: '<p>本清单列出了公司目前具备的全部检测能力及资质范围。</p>'
            },
            // 需求清单
            {
                id: uuidv4(),
                title: '2025年度设备采购需求征集',
                type: 'demand',
                sub_type: '设备需求',
                status: '进行中',
                publish_date: new Date('2024-12-05'),
                content: '<p>现征集2025年度设备采购需求，欢迎各部门提交需求。</p>'
            }
        ];

        for (const disc of disclosures) {
            await db.run(
                `INSERT INTO website_disclosures (id, title, type, sub_type, status, publish_date, content, files) 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (id) DO NOTHING`,
                [disc.id, disc.title, disc.type, disc.sub_type, disc.status, disc.publish_date, disc.content, '[]']
            );
        }
        console.log(`✅ 添加了 ${disclosures.length} 条信息公示`);

        console.log('\n🎉 官网测试数据初始化完成！');

    } catch (error) {
        console.error('❌ 初始化失败:', error);
    } finally {
        process.exit(0);
    }
}

seedWebsiteData();
