/**
 * Tasks Module - Entry Point
 * Aggregates all task-related routes from sub-modules
 * 
 * Original monolithic file: 1795 lines
 * Refactored into modular structure for maintainability
 * v2: Added dependencies, recurring, watchers, mentions, import/export
 */

const express = require('express');
const router = express.Router();

// Import sub-modules
const coreRoutes = require('./core');
const statsRoutes = require('./stats');
const commentsRoutes = require('./comments');
const attachmentsRoutes = require('./attachments');
const progressRoutes = require('./progress');
const collaborationRoutes = require('./collaboration');
const subtasksRoutes = require('./subtasks');
const tagsRoutes = require('./tags');
const templatesRoutes = require('./templates');
const workflowRoutes = require('./workflow');
const dependenciesRoutes = require('./dependencies');
const recurringRoutes = require('./recurring');
const watchersRoutes = require('./watchers');
const mentionsRoutes = require('./mentions');
const importexportRoutes = require('./importexport');

// ==================== Route Priority ====================
// IMPORTANT: Order matters! More specific routes must come before generic /:id routes

// Static routes (must come first)
router.use('/', statsRoutes);           // GET /stats, GET /stats/work-hours
router.use('/', tagsRoutes);            // GET /tags, POST /tags
router.use('/', templatesRoutes);       // GET /templates/list, POST /templates
router.use('/', collaborationRoutes);   // GET /collaborations/pending
router.use('/', attachmentsRoutes);     // GET /attachments/:attachId/download
router.use('/', dependenciesRoutes);    // GET /gantt/dependencies
router.use('/', recurringRoutes);       // GET /recurring/templates, GET /recurring/presets
router.use('/', watchersRoutes);        // GET /watched/list
router.use('/', mentionsRoutes);        // GET /mentions/unread, POST /mentions/read
router.use('/', importexportRoutes);    // GET /export, POST /import, GET /import/template

// Core CRUD routes
router.use('/', coreRoutes);            // GET /, POST /, GET /unified, GET /:id, PUT /:id, DELETE /:id, PATCH /:id/status

// Nested routes (uses /:id prefix)
router.use('/', subtasksRoutes);        // GET /:id/subtasks, POST /:id/subtasks
router.use('/', commentsRoutes);        // GET /:id/comments, POST /:id/comments, GET /:id/logs
router.use('/', progressRoutes);        // PUT /:id/progress, POST /:id/submit, POST /:id/review
router.use('/', tagsRoutes);            // POST /:id/tags, DELETE /:id/tags/:tagId
router.use('/', collaborationRoutes);   // GET /:id/collaborators, POST /:id/collaborators
router.use('/', workflowRoutes);        // GET /:id/workflows
router.use('/', dependenciesRoutes);    // GET /:id/dependencies, POST /:id/dependencies
router.use('/', recurringRoutes);       // POST /:id/recurrence, DELETE /:id/recurrence
router.use('/', watchersRoutes);        // GET /:id/watchers, POST /:id/watch, DELETE /:id/unwatch
router.use('/', mentionsRoutes);        // GET /:id/mentions, POST /:id/mentions

module.exports = router;
