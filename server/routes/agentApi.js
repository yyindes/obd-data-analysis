
const express = require('express');
const router = express.Router();
const { run, queryOne } = require('../db');
const { v4: uuidv4 } = require('uuid');
const rag = require('../services/rag');
const path = require('path');
const fs = require('fs');
const { callQwenVision, callGeminiVision } = require('../services/modelRouter');

// ==========================================
// Authentication Middleware
// ==========================================
// Only allows Moltbot Gateway to access this API
const authenticateAgent = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Missing agent token' });
    }

    if (token !== process.env.MOLTBOT_GATEWAY_TOKEN) {
        return res.status(403).json({ error: 'Invalid agent token' });
    }

    next();
};

router.use(authenticateAgent);

// ==========================================
// 1. Data Query Interface (Read-Only)
// ==========================================

/**
 * [Tool] List pending approvals
 * Moltbot calls this to answer: "Do I have any approvals?"
 */
router.get('/approvals/pending', async (req, res) => {
    try {
        const { userId } = req.query; // Optional filter

        // Simple View: Return essential fields for AI context
        const sql = `
            SELECT 
                r.id, r.workflow_id, w.name as workflow_name,
                r.current_step, u.real_name as applicant,
                r.created_at, r.data as current_form_data
            FROM workflow_requests r
            JOIN workflows w ON r.workflow_id = w.id
            JOIN users u ON r.user_id = u.id
            WHERE r.status = 'pending'
            ORDER BY r.created_at DESC
            LIMIT 20
        `;

        const result = await run(sql);
        res.json({ context: "Pending Approvals List", count: result.rows.length, items: result.rows });
    } catch (error) {
        console.error('[AgentAPI] Get Approvals Error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * [Tool] List tasks
 * Moltbot calls this to answer: "What are my tasks today?"
 */
router.get('/tasks', async (req, res) => {
    try {
        const { status = 'pending', limit = 10 } = req.query;

        const sql = `
            SELECT id, title, description, priority, due_date, status, assigned_to
            FROM tasks
            WHERE status = $1
            ORDER BY due_date ASC
            LIMIT $2
        `;

        const result = await run(sql, [status, limit]);
        res.json({ context: "User Tasks", items: result.rows });
    } catch (error) {
        console.error('[AgentAPI] Get Tasks Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// 2. Knowledge Interface (RAG)
// ==========================================

/**
 * [Tool] Search Documents
 * Moltbot calls this to answer: "How do I claim expenses?"
 */
router.get('/documents/search', async (req, res) => {
    try {
        const { query, limit = 5, user_id, category, date_range } = req.query;

        if (!query) return res.status(400).json({ error: 'Query is required' });

        const filters = { category, date_range };
        console.log(`[AgentAPI] RAG Search: "${query}" (User: ${user_id || 'system'}, Filters: ${JSON.stringify(filters)})`);

        // Use the RAG service to find relevant chunks
        // We pass user_id to respect document permissions (if RAG supports it)
        const results = await rag.searchDocuments(query, parseInt(limit), user_id, filters);

        if (!results.success) {
            console.warn('[AgentAPI] RAG Search failed or unavailable');
            return res.json({ context: "Knowledge Base", items: [] });
        }

        res.json({
            context: "Knowledge Base Search Results",
            items: results.data.map(item => ({
                title: item.title,
                content: item.chunk_text,
                category: item.category,
                relevance: item.score
            }))
        });
    } catch (error) {
        console.error('[AgentAPI] Document Search Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// 3. Action Interface (Write)
// ==========================================

/**
 * [Tool] Create a Task
 * Moltbot calls this to execute: "Create a task to buy milk"
 */
router.post('/tasks', async (req, res) => {
    try {
        const { title, description, priority = 'medium', due_date, assigned_to } = req.body;

        if (!title) return res.status(400).json({ error: 'Title is required' });

        const taskId = uuidv4();
        // Default to 'system' user if not specified, or parsed user
        // Ideally Moltbot sends the 'on_behalf_of' user ID
        const creatorId = req.body.request_user_id || '00000000-0000-0000-0000-000000000000'; // System

        const sql = `
            INSERT INTO tasks (
                id, title, description, priority, status, 
                due_date, created_by, assigned_to, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, 'pending', $5, $6, $7, NOW(), NOW())
            RETURNING id
        `;

        await run(sql, [taskId, title, description, priority, due_date || null, creatorId, assigned_to || null]);

        res.json({ success: true, task_id: taskId, message: `Task "${title}" created successfully.` });
    } catch (error) {
        console.error('[AgentAPI] Create Task Error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * [Tool] Submit/Approve Request
 * Moltbot calls this to execute: "Approve it"
 */
router.post('/approvals/:id/decide', async (req, res) => {
    try {
        const { id } = req.params;
        const { decision, comment, user_id } = req.body; // decision: 'approve' | 'reject'

        if (!['approve', 'reject'].includes(decision)) {
            return res.status(400).json({ error: 'Invalid decision' });
        }

        // Note: Real logic is complex (workflow engine). 
        // For Proof of Concept, we just update status if it's simple.
        // Ideally we should call `WorkflowService.processStep(...)`

        // This is a simplified Mock for the Fusion Demo
        const sql = `
            UPDATE workflow_requests 
            SET status = $1, updated_at = NOW() 
            WHERE id = $2
        `;
        const newStatus = decision === 'approve' ? 'approved' : 'rejected';
        await run(sql, [newStatus, id]);

        // Log the action
        await run(`
            INSERT INTO workflow_history (id, request_id, user_id, action, comment, created_at)
            VALUES ($1, $2, $3, $4, $5, NOW())
        `, [uuidv4(), id, user_id || 'system', decision, comment || 'Processed by Moltbot']);

        res.json({ success: true, message: `Request ${id} marked as ${newStatus}` });
    } catch (error) {
        console.error('[AgentAPI] Approval Action Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// 4. Vision Interface (Multimodal)
// ==========================================

/**
 * [Tool] Analyze Image
 * Moltbot calls this to "See" an uploaded image.
 */
router.post('/vision/analyze', async (req, res) => {
    try {
        const { file_id, query } = req.body;

        if (!file_id) return res.status(400).json({ error: 'file_id is required' });

        // Resolve file path (Files are in server/uploads)
        const uploadDir = path.join(__dirname, '..', 'uploads');
        // Sanitize file_id to prevent directory traversal
        const safeFilename = path.basename(file_id);
        const filePath = path.join(uploadDir, safeFilename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Image file not found' });
        }

        console.log(`[AgentAPI] Vision Analysis: ${safeFilename} ("${query || 'Describe'}")`);

        // Read file
        const imageBuffer = fs.readFileSync(filePath);

        // Call Vision LLM (Try Qwen first, fallback to Gemini?)
        // Using Qwen-VL as primary for this demo
        let description = '';
        try {
            console.log('[AgentAPI] Attempting Qwen-VL...');
            description = await callQwenVision(query || 'Describe this image in detail.', imageBuffer);
            console.log('[AgentAPI] Qwen-VL returned:', description?.slice(0, 100));
        } catch (e) {
            console.warn('[AgentAPI] Qwen Vision failed, trying Gemini...', e.message);
            // Fallback to Gemini if Qwen fails
            description = await callGeminiVision(query || 'Describe this image.', imageBuffer);
        }

        if (!description) {
            throw new Error('Vision Model returned empty response');
        }

        res.json({
            success: true,
            description: description,
            file_id: safeFilename
        });

    } catch (error) {
        console.error('[AgentAPI] Vision Analysis Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// 5. Upload Helper
// ==========================================

const multer = require('multer');
const uploadStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    }
});
const uploader = multer({ storage: uploadStorage });

router.post('/upload', uploader.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }
    // Return filename as file_id
    res.json({ success: true, file_id: req.file.filename, url: `/uploads/${req.file.filename}` });
});

module.exports = router;
