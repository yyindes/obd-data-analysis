const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const cache = require('../utils/cache');

/**
 * Website Content Management Service
 * 
 * Centralizes all business logic for the website module ("Mini-CMS").
 * Handles data integrity, logging, and caching strategies.
 */
class WebsiteService {

    // --- Helper: Cache Management ---
    getCached(key) {
        return cache.get(key);
    }

    setCache(key, data) {
        cache.set(key, data);
    }

    invalidateCache(pattern) {
        cache.invalidatePattern(pattern);
    }

    // --- Helper: Logging ---
    async logAction({ module, action, targetId, targetTitle, oldValue, newValue, changes, user }) {
        try {
            const id = uuidv4();
            await db.query(
                `INSERT INTO website_logs 
                 (id, module, action, target_id, target_title, old_value, new_value, changes, user_id, user_name, ip_address, user_agent)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
                [
                    id, module, action, targetId, targetTitle,
                    oldValue ? JSON.stringify(oldValue) : null,
                    newValue ? JSON.stringify(newValue) : null,
                    changes,
                    user?.id,
                    user?.real_name || user?.username || 'Unknown',
                    user?.ip,
                    user?.agent
                ]
            );
        } catch (error) {
            console.error('[WebsiteService] Log failed:', error);
        }
    }

    // ================= Banners =================

    async getActiveBanners() {
        const cacheKey = 'banners_public';
        const cached = this.getCached(cacheKey);
        if (cached) return cached;

        const banners = await db.query(
            'SELECT * FROM website_banners WHERE is_active = 1 ORDER BY sort_order ASC, created_at DESC'
        );
        this.setCache(cacheKey, banners);
        return banners;
    }

    async getAdminBanners() {
        return await db.query('SELECT * FROM website_banners ORDER BY sort_order ASC, created_at DESC');
    }

    async createBanner(data, user) {
        const { title, subtitle, image_url, link, sort_order, is_active } = data;
        const id = uuidv4();
        const result = await db.queryOne(
            `INSERT INTO website_banners (id, title, subtitle, image_url, link, sort_order, is_active)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [id, title, subtitle, image_url, link, sort_order || 0, is_active !== undefined ? is_active : 1]
        );

        this.invalidateCache('banners');
        await this.logAction({
            module: 'banner', action: 'create', targetId: id, targetTitle: title || '轮播图',
            newValue: data, changes: '创建新轮播图', user
        });
        return result;
    }

    async updateBanner(id, data, user) {
        const { title, subtitle, image_url, link, sort_order, is_active } = data;
        const result = await db.queryOne(
            `UPDATE website_banners 
             SET title=$1, subtitle=$2, image_url=$3, link=$4, sort_order=$5, is_active=$6
             WHERE id=$7 RETURNING *`,
            [title, subtitle, image_url, link, sort_order, is_active, id]
        );

        this.invalidateCache('banners');
        await this.logAction({
            module: 'banner', action: 'update', targetId: id, targetTitle: title || '轮播图',
            changes: '更新轮播图内容', user
        });
        return result;
    }

    async deleteBanner(id, user) {
        await db.query('DELETE FROM website_banners WHERE id = $1', [id]);
        this.invalidateCache('banners');
        await this.logAction({
            module: 'banner', action: 'delete', targetId: id, changes: '删除轮播图', user
        });
    }

    async sortBanners(orders, user) {
        for (const item of orders) {
            await db.query(
                'UPDATE website_banners SET sort_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                [item.sort_order, item.id]
            );
        }
        this.invalidateCache('banners');
        await this.logAction({ module: 'banner', action: 'sort', changes: `排序更新 (${orders.length})`, user });
    }

    // ================= News =================

    async getNewsPublic({ category, page = 1, limit = 10, search }) {
        const cacheKey = `news_public_${category}_${page}_${limit}_${search}`;
        const cached = this.getCached(cacheKey);
        if (cached) return cached;

        const offset = (page - 1) * limit;
        let whereClause = 'WHERE is_published = 1';
        let params = [];

        if (category && category !== 'all') {
            whereClause += ` AND category = $${params.length + 1}`;
            params.push(category);
        }
        if (search) {
            whereClause += ` AND (title LIKE $${params.length + 1} OR summary LIKE $${params.length + 2})`;
            params.push(`%${search}%`, `%${search}%`);
        }

        const countResult = await db.queryOne(`SELECT COUNT(*) as total FROM website_news ${whereClause}`, params);
        const total = parseInt(countResult.total);

        const data = await db.query(
            `SELECT id, title, category, summary, image_url, publish_date, views, created_at 
             FROM website_news ${whereClause} 
             ORDER BY publish_date DESC, created_at DESC 
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, limit, offset]
        );

        const result = { data, total, page: parseInt(page), totalPages: Math.ceil(total / limit) };
        this.setCache(cacheKey, result);
        return result;
    }

    async getNewsDetail(id) {
        await db.query('UPDATE website_news SET views = views + 1 WHERE id = $1', [id]);

        const article = await db.queryOne('SELECT * FROM website_news WHERE id = $1', [id]);
        if (!article) return null;

        const related = await db.query(
            `SELECT id, title, publish_date FROM website_news 
             WHERE is_published = 1 AND id != $1 
             ORDER BY publish_date DESC LIMIT 5`,
            [id]
        );

        return { ...article, related };
    }

    async getAdminNews({ category, page = 1, limit = 20, search }) {
        const offset = (page - 1) * limit;
        let whereClause = '1=1';
        let params = [];

        if (category && category !== 'all') {
            whereClause += ` AND category = $${params.length + 1}`;
            params.push(category);
        }
        if (search) {
            whereClause += ` AND (title LIKE $${params.length + 1} OR summary LIKE $${params.length + 2})`;
            params.push(`%${search}%`, `%${search}%`);
        }

        const countResult = await db.queryOne(`SELECT COUNT(*) as total FROM website_news WHERE ${whereClause}`, params);
        const total = parseInt(countResult.total);

        const data = await db.query(
            `SELECT * FROM website_news WHERE ${whereClause} ORDER BY publish_date DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        return { data, total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / limit) };
    }

    async createNews(data, user) {
        const { title, category, summary, content, image_url, is_published, publish_date } = data;
        const id = uuidv4();
        const result = await db.queryOne(
            `INSERT INTO website_news (id, title, category, summary, content, image_url, is_published, publish_date)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
            [id, title, category, summary, content, image_url, is_published, publish_date || new Date()]
        );
        this.invalidateCache('news_public');
        await this.logAction({
            module: 'news', action: 'create', targetId: id, targetTitle: title,
            changes: `创建新闻 [${category}]`, user
        });
        return result;
    }

    async updateNews(id, data, user) {
        const { title, category, summary, content, image_url, is_published, publish_date } = data;
        const result = await db.queryOne(
            `UPDATE website_news 
             SET title=$1, category=$2, summary=$3, content=$4, image_url=$5, is_published=$6, publish_date=$7, updated_at=CURRENT_TIMESTAMP
             WHERE id=$8 RETURNING *`,
            [title, category, summary, content, image_url, is_published, publish_date, id]
        );
        this.invalidateCache('news_public');
        await this.logAction({
            module: 'news', action: 'update', targetId: id, targetTitle: title,
            changes: '更新新闻内容', user
        });
        return result;
    }

    async batchUpdateNewsStatus(ids, isPublished, user) {
        const placeholders = ids.map((_, i) => `$${i + 2}`).join(',');
        await db.query(
            `UPDATE website_news SET is_published = $1, updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`,
            [isPublished ? 1 : 0, ...ids]
        );
        this.invalidateCache('news_public');
        await this.logAction({
            module: 'news', action: isPublished ? 'publish' : 'unpublish',
            targetTitle: `批量更新 ${ids.length} 条`,
            changes: `状态更新为: ${isPublished ? '已发布' : '草稿'}`, user
        });
        return ids.length;
    }

    async batchDeleteNews(ids, user) {
        const placeholders = ids.map((_, i) => `$${i + 1}`).join(',');
        await db.query(`DELETE FROM website_news WHERE id IN (${placeholders})`, ids);
        this.invalidateCache('news_public');
        await this.logAction({
            module: 'news', action: 'batch_delete', targetTitle: `批量删除 ${ids.length} 条`,
            changes: '批量删除新闻', user
        });
        return ids.length;
    }

    // ================= Disclosures =================

    async getDisclosuresPublic({ type, sub_type, search, page = 1, limit = 20, project_id }) {
        const cacheKey = `disclosures_${type}_${sub_type}_${page}_${search}_${project_id}`;
        const cached = this.getCached(cacheKey);
        if (cached) return cached;

        const offset = (page - 1) * limit;
        let whereClause = '1=1';
        let params = [];

        if (type && type !== 'all') {
            whereClause += ` AND type = $${params.length + 1}`;
            params.push(type);
        }
        if (sub_type && sub_type !== '全部') {
            whereClause += ` AND sub_type = $${params.length + 1}`;
            params.push(sub_type);
        }
        if (search) {
            whereClause += ` AND title LIKE $${params.length + 1}`;
            params.push(`%${search}%`);
        }

        // 支持 project_id 过滤
        if (project_id !== undefined) {
            if (project_id === 'null' || project_id === null || project_id === '') {
                // 查询未关联项目的信息
                whereClause += ` AND project_id IS NULL`;
            } else {
                // 查询特定项目的信息
                whereClause += ` AND project_id = $${params.length + 1}`;
                params.push(project_id);
            }
        }

        const countResult = await db.queryOne(`SELECT COUNT(*) as total FROM website_disclosures WHERE ${whereClause}`, params);
        const total = parseInt(countResult?.total || 0);

        const data = await db.query(
            `SELECT * FROM website_disclosures WHERE ${whereClause} ORDER BY publish_date DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        const result = { data, total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / limit) };
        this.setCache(cacheKey, result);
        return result;
    }

    async createDisclosure(data, user) {
        const { title, type, sub_type, status, publish_date, content, files, project_id } = data;
        const id = uuidv4();
        const result = await db.queryOne(
            `INSERT INTO website_disclosures (id, title, type, sub_type, status, publish_date, content, files, project_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
            [id, title, type, sub_type, status, publish_date || new Date(), content, files ? JSON.stringify(files) : '[]', project_id || null]
        );

        if (project_id) await this.updateProjectFlowStatus(project_id, type);
        this.invalidateCache('disclosures');

        await this.logAction({
            module: 'disclosure', action: 'create', targetId: id, targetTitle: title,
            changes: `创建公示 [${type}-${sub_type}]`, user
        });
        return result;
    }

    async updateDisclosure(id, data, user) {
        const { title, type, sub_type, status, publish_date, content, files, project_id } = data;
        const result = await db.queryOne(
            `UPDATE website_disclosures 
             SET title=$1, type=$2, sub_type=$3, status=$4, publish_date=$5, content=$6, files=$7, project_id=$8, updated_at=CURRENT_TIMESTAMP
             WHERE id=$9 RETURNING *`,
            [title, type, sub_type, status, publish_date, content, files ? JSON.stringify(files) : '[]', project_id || null, id]
        );

        if (project_id) await this.updateProjectFlowStatus(project_id, type);
        this.invalidateCache('disclosures');

        await this.logAction({
            module: 'disclosure', action: 'update', targetId: id, targetTitle: title,
            changes: '更新公示内容', user
        });
        return result;
    }

    async batchUpdateDisclosureStatus(ids, status, user) {
        const placeholders = ids.map((_, i) => `$${i + 2}`).join(',');
        await db.query(
            `UPDATE website_disclosures SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`,
            [status, ...ids]
        );
        this.invalidateCache('disclosures');
        await this.logAction({
            module: 'disclosure', action: 'batch_update',
            targetTitle: `批量更新 ${ids.length} 条`, changes: `状态更新为: ${status}`, user
        });
    }

    // --- Helper: Auto Update Project Process Status ---
    async updateProjectFlowStatus(projectId, type) {
        const typeSubCategories = {
            'procurement': ['交易公告', '变更公告', '流标或终止公告', '评标结果公示', '中标结果公布'],
            'recruitment': ['招聘公告', '资格审核名单', '笔试成绩', '面试成绩', '拟聘人员名单'],
            'lease': ['交易公告', '变更公告', '结果公告'],
            'other': ['企业重大事项', '社会责任', '其他'],
            'capability': ['检测能力', '科研能力', '服务能力'],
            'demand': ['技术需求', '人才需求', '设备需求']
        };

        if (!projectId) return;
        const steps = typeSubCategories[type];
        if (!steps) return;

        const items = await db.query('SELECT id, sub_type, status FROM website_disclosures WHERE project_id = $1', [projectId]);

        let maxIndex = -1;
        items.forEach(item => {
            const idx = steps.indexOf(item.sub_type);
            if (idx > maxIndex) maxIndex = idx;
        });

        if (maxIndex === -1) return;

        const activeStatuses = ['进行中', '报名中', '招租中', '询价中', '热招', '征集中'];
        const toUpdateIds = items
            .filter(item => {
                const idx = steps.indexOf(item.sub_type);
                return idx !== -1 && idx < maxIndex && activeStatuses.includes(item.status);
            })
            .map(i => i.id);

        if (toUpdateIds.length > 0) {
            const placeholders = toUpdateIds.map((_, i) => `$${i + 1}`).join(',');
            await db.query(
                `UPDATE website_disclosures SET status = '已结束', updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`,
                toUpdateIds
            );
            console.log(`[AutoUpdate] Set ${toUpdateIds.length} items to ended for project ${projectId}`);
        }
    }

    // ================= Pages =================

    // Content Type Handling: Phase 3 Ready
    async getPage(slug) {
        // Cache pages for 60s
        const cacheKey = `page_${slug}`;
        const cached = this.getCached(cacheKey);
        if (cached) return cached;

        const page = await db.queryOne('SELECT * FROM website_pages WHERE slug = $1', [slug]);
        if (!page) return null;

        // Auto deserialization if content_type is json (Future Proofing)
        if (page.content_type === 'json' && typeof page.content === 'string') {
            try {
                page.content = JSON.parse(page.content);
            } catch (e) {
                console.warn(`[WebsiteService] JSON parse failed for page ${slug}`);
            }
        }

        this.setCache(cacheKey, page);
        return page;
    }

    async savePage(slug, { title, content, content_type }, user) {
        // Upsert
        let contentToSave = content;
        if (content_type === 'json' || Array.isArray(content) || (typeof content === 'object' && content !== null)) {
            contentToSave = JSON.stringify(content);
        }

        // Check if content_type column exists (Safety check)
        // In Phase 3 DB migration, we'll assume it exists. For now, strict HTML string.

        const result = await db.queryOne(
            `INSERT INTO website_pages (slug, title, content, updated_at) 
             VALUES ($1, $2, $3, CURRENT_TIMESTAMP) 
             ON CONFLICT (slug) DO UPDATE 
             SET title = EXCLUDED.title, content = EXCLUDED.content, updated_at = CURRENT_TIMESTAMP 
             RETURNING *`,
            [slug, title, contentToSave]
        );

        this.invalidateCache(`page_${slug}`);
        await this.logAction({
            module: 'page', action: 'update', targetId: slug, targetTitle: title,
            changes: `更新页面内容`, user
        });
        return result;
    }
    async getDisclosureDetail(id) {
        const item = await db.queryOne('SELECT * FROM website_disclosures WHERE id = $1', [id]);
        if (!item) return null;

        if (item.project_id) {
            const projectRelated = await db.query(
                `SELECT id, title, type, sub_type, status, publish_date 
                 FROM website_disclosures 
                 WHERE project_id = $1 AND id != $2
                 ORDER BY publish_date ASC`,
                [item.project_id, item.id]
            );
            item.project_related = projectRelated;
        }
        return item;
    }

    async batchDeleteDisclosures(ids, user) {
        const placeholders = ids.map((_, i) => `$${i + 1}`).join(',');
        await db.query(`DELETE FROM website_disclosures WHERE id IN (${placeholders})`, ids);
        this.invalidateCache('disclosures');
        await this.logAction({
            module: 'disclosure', action: 'batch_delete', targetTitle: `批量删除 ${ids.length} 条`,
            changes: '批量删除公示', user
        });
    }

    // ================= Messages =================

    async submitMessage(data) {
        const { name, phone, company, content } = data;
        if (!name || !phone) throw new Error('Name and phone required');
        // Default status: 'pending' for moderation
        await db.query(
            `INSERT INTO website_messages (name, phone, company, content, status, created_at) VALUES ($1, $2, $3, $4, 'pending', CURRENT_TIMESTAMP)`,
            [name, phone, company, content]
        );
    }

    async getMessages() {
        return await db.query('SELECT * FROM website_messages ORDER BY created_at DESC');
    }

    async updateMessageStatus(id, status, user) {
        await db.query('UPDATE website_messages SET status = $1 WHERE id = $2', [status, id]);
        await this.logAction({ module: 'message', action: 'update_status', targetId: id, changes: `状态: ${status}`, user });
    }

    async deleteMessage(id, user) {
        await db.query('DELETE FROM website_messages WHERE id = $1', [id]);
        await this.logAction({ module: 'message', action: 'delete', targetId: id, changes: '删除留言', user });
    }

    // ================= Projects =================

    async getProjects({ type }) {
        let query = 'SELECT * FROM website_projects ORDER BY created_at DESC';
        let params = [];
        if (type) {
            query = 'SELECT * FROM website_projects WHERE type = $1 ORDER BY created_at DESC';
            params.push(type);
        }
        return await db.query(query, params);
    }

    async createProject(data, user) {
        const { name, description, type } = data;
        const id = uuidv4();
        const result = await db.queryOne(
            `INSERT INTO website_projects (id, name, description, type, created_at)
             VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP) RETURNING *`,
            [id, name, description || null, type || 'procurement']
        );

        await this.logAction({
            module: 'project', action: 'create', targetId: id, targetTitle: name,
            changes: `创建项目 [${type || 'procurement'}]`, user
        });
        return result;
    }

    async updateProject(id, data, user) {
        const { name, description, type } = data;
        const result = await db.queryOne(
            `UPDATE website_projects 
             SET name = $1, description = $2, type = $3, updated_at = CURRENT_TIMESTAMP
             WHERE id = $4 RETURNING *`,
            [name, description, type, id]
        );

        await this.logAction({
            module: 'project', action: 'update', targetId: id, targetTitle: name,
            changes: '更新项目信息', user
        });
        return result;
    }

    async deleteProject(id, user) {
        // 先获取项目信息
        const project = await db.queryOne('SELECT name FROM website_projects WHERE id = $1', [id]);

        // 删除项目
        await db.query('DELETE FROM website_projects WHERE id = $1', [id]);

        await this.logAction({
            module: 'project', action: 'delete', targetId: id, targetTitle: project?.name,
            changes: '删除项目', user
        });
    }

    // ================= 简历投递 (Job Applications) =================

    /**
     * 提交简历申请（公众端）
     */
    async submitJobApplication({ disclosureId, name, phone, email, expectedSalary, introduction, resumeUrl, resumeFilename }) {
        // 验证招聘信息是否存在且允许在线投递
        const disclosure = await db.queryOne(
            `SELECT id, title, type, allow_online_apply FROM website_disclosures WHERE id = $1`,
            [disclosureId]
        );

        if (!disclosure) {
            throw new Error('DISCLOSURE_NOT_FOUND');
        }

        if (disclosure.type !== 'recruitment') {
            throw new Error('DISCLOSURE_NOT_FOUND');
        }

        if (disclosure.allow_online_apply === false) {
            throw new Error('ONLINE_APPLY_DISABLED');
        }

        const id = uuidv4();
        const result = await db.queryOne(
            `INSERT INTO job_applications 
             (id, disclosure_id, name, phone, email, expected_salary, introduction, resume_url, resume_filename, status, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', CURRENT_TIMESTAMP) 
             RETURNING *`,
            [id, disclosureId, name, phone, email || null, expectedSalary || null, introduction || null, resumeUrl || null, resumeFilename || null]
        );

        // 投递计数由数据库触发器自动更新

        console.log(`[JobApplication] New application: ${name} -> ${disclosure.title}`);
        return result;
    }

    /**
     * 获取简历申请列表（HR端）
     */
    async getJobApplications({ disclosureId, status, page = 1, limit = 20, search, projectId }) {
        const offset = (page - 1) * limit;
        let whereClause = '1=1';
        let params = [];

        if (disclosureId) {
            whereClause += ` AND ja.disclosure_id = $${params.length + 1}`;
            params.push(disclosureId);
        }
        if (projectId) {
            whereClause += ` AND wd.project_id = $${params.length + 1}`;
            params.push(projectId);
        }
        if (status && status !== 'all') {
            whereClause += ` AND ja.status = $${params.length + 1}`;
            params.push(status);
        }
        if (search) {
            whereClause += ` AND (ja.name LIKE $${params.length + 1} OR ja.phone LIKE $${params.length + 2})`;
            params.push(`%${search}%`, `%${search}%`);
        }

        const countResult = await db.queryOne(
            `SELECT COUNT(*) as total FROM job_applications ja WHERE ${whereClause}`,
            params
        );
        const total = parseInt(countResult?.total || 0);

        const data = await db.query(
            `SELECT ja.*, wd.title as job_title, wd.project_id, wd.job_meta
             FROM job_applications ja
             LEFT JOIN website_disclosures wd ON ja.disclosure_id = wd.id
             WHERE ${whereClause}
             ORDER BY ja.created_at DESC
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        return { data, total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / limit) };
    }

    /**
     * 获取简历申请统计（HR端）
     */
    async getJobApplicationsStats() {
        const stats = await db.queryOne(`
            SELECT 
                COUNT(*) as total,
                COUNT(*) FILTER (WHERE status = 'pending') as pending,
                COUNT(*) FILTER (WHERE status = 'screening') as screening,
                COUNT(*) FILTER (WHERE status = 'interview') as interview,
                COUNT(*) FILTER (WHERE status = 'offer') as offer,
                COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
                COUNT(*) FILTER (WHERE status = 'hired') as hired
            FROM job_applications
        `);
        return stats;
    }

    /**
     * 更新简历状态（HR端）
     */
    async updateJobApplicationStatus(id, status, notes, user) {
        const result = await db.queryOne(
            `UPDATE job_applications 
             SET status = $1, hr_notes = COALESCE($2, hr_notes), updated_at = CURRENT_TIMESTAMP 
             WHERE id = $3 RETURNING *`,
            [status, notes, id]
        );

        await this.logAction({
            module: 'job_application', action: 'update_status', targetId: id,
            targetTitle: result?.name || '候选人',
            changes: `状态更新为: ${status}`, user
        });

        return result;
    }

    /**
     * 安排面试（HR端）
     */
    async scheduleInterview(id, { interviewTime, interviewLocation, interviewerId }, user) {
        const result = await db.queryOne(
            `UPDATE job_applications 
             SET interview_time = $1, interview_location = $2, interviewer_id = $3, 
                 status = 'interview', updated_at = CURRENT_TIMESTAMP 
             WHERE id = $4 RETURNING *`,
            [interviewTime, interviewLocation, interviewerId, id]
        );

        await this.logAction({
            module: 'job_application', action: 'schedule_interview', targetId: id,
            targetTitle: result?.name || '候选人',
            changes: `安排面试: ${interviewTime}`, user
        });

        return result;
    }

    /**
     * 获取单个简历详情
     */
    async getJobApplicationDetail(id) {
        const app = await db.queryOne(
            `SELECT ja.*, wd.title as job_title, wd.job_meta,
                    u.real_name as interviewer_name
             FROM job_applications ja
             LEFT JOIN website_disclosures wd ON ja.disclosure_id = wd.id
             LEFT JOIN users u ON ja.interviewer_id = u.id
             WHERE ja.id = $1`,
            [id]
        );
        return app;
    }
}

module.exports = new WebsiteService();
