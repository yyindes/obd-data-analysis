/**
 * Tasks Module - Import/Export
 * Handles: GET /export, POST /import
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Setup upload for Excel files
const uploadDir = path.join(__dirname, '../../uploads/temp');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const excelUpload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => cb(null, uploadDir),
        filename: (req, file, cb) => cb(null, `import-${Date.now()}.xlsx`)
    }),
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (['.xlsx', '.xls', '.csv'].includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('只支持 Excel 或 CSV 文件'));
        }
    },
    limits: { fileSize: 10 * 1024 * 1024 }
});

// Export tasks to Excel
router.get('/export', authenticateToken, async (req, res) => {
    try {
        const { status, assignee, start_date, end_date } = req.query;

        let whereClause = 'WHERE 1=1';
        const params = [];

        if (status) {
            params.push(status);
            whereClause += ` AND t.status = $${params.length}`;
        }
        if (assignee) {
            params.push(assignee);
            whereClause += ` AND t.assignee_id = $${params.length}`;
        }
        if (start_date) {
            params.push(start_date);
            whereClause += ` AND t.created_at >= $${params.length}`;
        }
        if (end_date) {
            params.push(end_date + ' 23:59:59');
            whereClause += ` AND t.created_at <= $${params.length}`;
        }

        const tasks = await query(`
      SELECT 
        t.task_code as "任务编号",
        t.title as "任务标题",
        t.description as "任务描述",
        CASE t.status 
          WHEN 'pending' THEN '待开始'
          WHEN 'in_progress' THEN '进行中'
          WHEN 'completed' THEN '已完成'
          WHEN 'cancelled' THEN '已取消'
          ELSE t.status
        END as "状态",
        CASE t.priority
          WHEN 'urgent' THEN '紧急'
          WHEN 'high' THEN '高'
          WHEN 'medium' THEN '中'
          WHEN 'low' THEN '低'
          ELSE t.priority
        END as "优先级",
        a.real_name as "负责人",
        c.real_name as "创建者",
        t.progress as "进度%",
        t.work_hours as "工时",
        t.estimated_hours as "预估工时",
        TO_CHAR(t.due_date, 'YYYY-MM-DD') as "截止日期",
        TO_CHAR(t.created_at, 'YYYY-MM-DD HH24:MI') as "创建时间",
        TO_CHAR(t.completed_at, 'YYYY-MM-DD HH24:MI') as "完成时间"
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      LEFT JOIN users c ON t.creator_id = c.id
      ${whereClause}
      ORDER BY t.created_at DESC
    `, params);

        // Create workbook
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(tasks);

        // Set column widths
        ws['!cols'] = [
            { wch: 25 }, // 任务编号
            { wch: 40 }, // 任务标题
            { wch: 50 }, // 任务描述
            { wch: 10 }, // 状态
            { wch: 8 },  // 优先级
            { wch: 12 }, // 负责人
            { wch: 12 }, // 创建者
            { wch: 8 },  // 进度
            { wch: 8 },  // 工时
            { wch: 10 }, // 预估工时
            { wch: 12 }, // 截止日期
            { wch: 18 }, // 创建时间
            { wch: 18 }  // 完成时间
        ];

        XLSX.utils.book_append_sheet(wb, ws, '任务列表');

        // Generate buffer and send
        const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="tasks-export-${Date.now()}.xlsx"`);
        res.send(buffer);

    } catch (error) {
        console.error('Export tasks error:', error);
        res.status(500).json({ error: 'Failed to export tasks' });
    }
});

// Import tasks from Excel
router.post('/import', authenticateToken, excelUpload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: '请选择文件' });
        }

        const workbook = XLSX.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet);

        if (data.length === 0) {
            return res.status(400).json({ error: '文件为空' });
        }

        const results = { success: 0, failed: 0, errors: [] };

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            try {
                const title = row['任务标题'] || row['title'] || row['Title'];
                if (!title) {
                    results.errors.push(`行 ${i + 2}: 缺少任务标题`);
                    results.failed++;
                    continue;
                }

                // Map priority
                let priority = 'medium';
                const priorityStr = row['优先级'] || row['priority'] || '';
                if (priorityStr.includes('紧急') || priorityStr.toLowerCase() === 'urgent') priority = 'urgent';
                else if (priorityStr.includes('高') || priorityStr.toLowerCase() === 'high') priority = 'high';
                else if (priorityStr.includes('低') || priorityStr.toLowerCase() === 'low') priority = 'low';

                // Find assignee by name
                let assigneeId = null;
                const assigneeName = row['负责人'] || row['assignee'] || '';
                if (assigneeName) {
                    const user = await queryOne('SELECT id FROM users WHERE real_name = $1', [assigneeName]);
                    assigneeId = user?.id;
                }

                // Parse due date
                let dueDate = null;
                const dueDateStr = row['截止日期'] || row['due_date'] || '';
                if (dueDateStr) {
                    const parsed = new Date(dueDateStr);
                    if (!isNaN(parsed.getTime())) {
                        dueDate = parsed.toISOString().slice(0, 10);
                    }
                }

                const taskId = uuidv4();
                await run(`
          INSERT INTO tasks (id, title, description, assignee_id, creator_id, priority, due_date, status)
          VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
        `, [
                    taskId,
                    title,
                    row['任务描述'] || row['description'] || '',
                    assigneeId,
                    req.user.id,
                    priority,
                    dueDate
                ]);

                results.success++;

            } catch (err) {
                results.errors.push(`行 ${i + 2}: ${err.message}`);
                results.failed++;
            }
        }

        // Clean up uploaded file
        try {
            fs.unlinkSync(req.file.path);
        } catch (e) { }

        res.json({
            success: true,
            message: `导入完成: ${results.success} 成功, ${results.failed} 失败`,
            ...results
        });

    } catch (error) {
        console.error('Import tasks error:', error);
        res.status(500).json({ error: 'Failed to import tasks' });
    }
});

// Download import template
router.get('/import/template', authenticateToken, (req, res) => {
    const templateData = [
        {
            '任务标题': '示例任务1',
            '任务描述': '这是任务描述',
            '优先级': '中',
            '负责人': '张三',
            '截止日期': '2026-02-01'
        },
        {
            '任务标题': '示例任务2',
            '任务描述': '另一个任务',
            '优先级': '高',
            '负责人': '李四',
            '截止日期': '2026-02-15'
        }
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(templateData);
    XLSX.utils.book_append_sheet(wb, ws, '任务导入模板');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="task-import-template.xlsx"');
    res.send(buffer);
});

module.exports = router;
