const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');

// ==================== 职位管理 ====================

// 获取职位列表
router.get('/jobs', authenticateToken, async (req, res) => {
    try {
        const { status, department, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        let whereClause = '1=1';
        const params = [];

        if (status) {
            whereClause += ` AND status = $${params.length + 1}`;
            params.push(status);
        }
        if (department) {
            whereClause += ` AND department = $${params.length + 1}`;
            params.push(department);
        }

        const sql = `
      SELECT * FROM job_positions
      WHERE ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

        const jobs = await query(sql, [...params, parseInt(limit), offset]);

        res.json({ success: true, data: jobs });
    } catch (error) {
        console.error('Get jobs error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 创建职位
router.post('/jobs', authenticateToken, async (req, res) => {
    try {
        const { title, department, location, type, salary_min, salary_max, description, requirements } = req.body;

        if (!title || !department) {
            return res.status(400).json({ success: false, message: '职位名称和部门必填' });
        }

        const id = uuidv4();
        const sql = `
      INSERT INTO job_positions (id, title, department, location, type, salary_min, salary_max, description, requirements, status, created_by, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'open', $10, NOW())
    `;

        await run(sql, [id, title, department, location || '成都', type || 'full_time', salary_min, salary_max, description, requirements, req.user.id]);

        res.json({ success: true, message: '职位发布成功', data: { id } });
    } catch (error) {
        console.error('Create job error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 更新职位状态
router.put('/jobs/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { status, title, department, salary_min, salary_max, description } = req.body;

        const updates = [];
        const params = [];

        if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
        if (title) { updates.push(`title = $${params.length + 1}`); params.push(title); }
        if (department) { updates.push(`department = $${params.length + 1}`); params.push(department); }
        if (salary_min !== undefined) { updates.push(`salary_min = $${params.length + 1}`); params.push(salary_min); }
        if (salary_max !== undefined) { updates.push(`salary_max = $${params.length + 1}`); params.push(salary_max); }
        if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }

        updates.push(`updated_at = NOW()`);
        params.push(id);

        const sql = `UPDATE job_positions SET ${updates.join(', ')} WHERE id = $${params.length}`;

        await run(sql, params);

        res.json({ success: true, message: '职位更新成功' });
    } catch (error) {
        console.error('Update job error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 删除职位
router.delete('/jobs/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        const sql = `DELETE FROM job_positions WHERE id = $1`;
        await run(sql, [id]);

        res.json({ success: true, message: '职位已删除' });
    } catch (error) {
        console.error('Delete job error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// ==================== 候选人管理 ====================

// 获取候选人列表
router.get('/candidates', authenticateToken, async (req, res) => {
    try {
        const { position_id, status, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        let whereClause = '1=1';
        const params = [];

        if (position_id) {
            whereClause += ` AND c.position_id = $${params.length + 1}`;
            params.push(position_id);
        }
        if (status) {
            whereClause += ` AND c.status = $${params.length + 1}`;
            params.push(status);
        }

        const sql = `
      SELECT c.*, p.title as job_title
      FROM job_candidates c
      LEFT JOIN job_positions p ON c.position_id = p.id
      WHERE ${whereClause}
      ORDER BY c.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

        const candidates = await query(sql, [...params, parseInt(limit), offset]);

        res.json({ success: true, data: candidates });
    } catch (error) {
        console.error('Get candidates error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 添加候选人
router.post('/candidates', authenticateToken, async (req, res) => {
    try {
        const { position_id, name, phone, email, resume_url, notes } = req.body;

        if (!position_id || !name) {
            return res.status(400).json({ success: false, message: '职位和姓名必填' });
        }

        const id = uuidv4();
        const sql = `
      INSERT INTO job_candidates (id, position_id, name, phone, email, resume_url, notes, status, created_by, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'screening', $8, NOW())
    `;

        await run(sql, [id, position_id, name, phone, email, resume_url, notes, req.user.id]);

        // 更新职位申请人数
        const updateSql = `UPDATE job_positions SET applicants_count = applicants_count + 1 WHERE id = $1`;
        await run(updateSql, [position_id]);

        res.json({ success: true, message: '候选人已添加', data: { id } });
    } catch (error) {
        console.error('Create candidate error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 更新候选人状态
router.put('/candidates/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { status, interview_time, notes } = req.body;

        const updates = [];
        const params = [];

        if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
        if (interview_time !== undefined) { updates.push(`interview_time = $${params.length + 1}`); params.push(interview_time); }
        if (notes !== undefined) { updates.push(`notes = $${params.length + 1}`); params.push(notes); }

        updates.push(`updated_at = NOW()`);
        params.push(id);

        const sql = `UPDATE job_candidates SET ${updates.join(', ')} WHERE id = $${params.length}`;

        await run(sql, params);

        res.json({ success: true, message: '候选人状态已更新' });
    } catch (error) {
        console.error('Update candidate error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// ==================== AI分析 ====================

// AI招聘分析
router.get('/ai/analysis', authenticateToken, async (req, res) => {
    try {
        const jobStats = await queryOne(`
        SELECT 
          COUNT(*) as total_jobs,
          SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_jobs,
          SUM(applicants_count) as total_applicants
        FROM job_positions
      `);

        const candidateStats = await queryOne(`
        SELECT 
          COUNT(*) as total_candidates,
          SUM(CASE WHEN status = 'screening' THEN 1 ELSE 0 END) as screening_count,
          SUM(CASE WHEN status = 'interview' THEN 1 ELSE 0 END) as interview_count,
          SUM(CASE WHEN status = 'offer' THEN 1 ELSE 0 END) as offer_count
        FROM job_candidates
      `);

        const analysis = {
            summary: {
                total_jobs: jobStats?.total_jobs || 0,
                open_jobs: jobStats?.open_jobs || 0,
                total_applicants: jobStats?.total_applicants || 0,
                total_candidates: candidateStats?.total_candidates || 0,
                screening_count: candidateStats?.screening_count || 0,
                interview_count: candidateStats?.interview_count || 0,
                offer_count: candidateStats?.offer_count || 0
            },
            insights: [
                {
                    type: 'info',
                    title: '招聘概况',
                    content: `当前有${jobStats?.open_jobs || 0}个在招职位，共收到${jobStats?.total_applicants || 0}份简历`
                },
                {
                    type: (candidateStats?.screening_count || 0) > 10 ? 'warning' : 'success',
                    title: '筛选进度',
                    content: `待筛选简历${candidateStats?.screening_count || 0}份，建议及时处理`
                },
                {
                    type: 'success',
                    title: '转化率',
                    content: `面试通过率：${candidateStats?.total_candidates > 0 ? ((candidateStats?.offer_count || 0) / candidateStats.total_candidates * 100).toFixed(1) : 0}%`
                }
            ]
        };

        res.json({ success: true, data: analysis });
    } catch (error) {
        console.error('Recruitment AI analysis error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
