/**
 * Recurring Task Scheduler Service
 * Generates task instances from recurring templates on schedule
 * 
 * Uses iCal RRULE format for recurrence patterns
 */

const cron = require('node-cron');
const { v4: uuidv4 } = require('uuid');

// Lazy-load database to avoid accessing before initialization
let db = null;
const getDb = () => {
    if (!db) db = require('../db');
    return db;
};

class RecurringTaskScheduler {
    constructor() {
        this.isRunning = false;
    }

    /**
     * Start the scheduler - runs every day at 6:00 AM
     */
    start() {
        if (this.isRunning) return;

        console.log('📆 [RecurringTaskScheduler] Starting scheduler...');

        // Run daily at 6:00 AM
        cron.schedule('0 6 * * *', () => {
            this.generateDueTasks();
        }, {
            timezone: 'Asia/Shanghai'
        });

        // Also run on startup
        setTimeout(() => this.generateDueTasks(), 5000);

        this.isRunning = true;
        console.log('✅ [RecurringTaskScheduler] Scheduler started');
    }

    /**
     * Generate task instances for all recurring templates that are due
     */
    async generateDueTasks() {
        console.log('[RecurringTaskScheduler] Checking for due recurring tasks...');

        try {
            // Get all active recurring templates
            const { query } = getDb();
            const templates = await query(`
        SELECT * FROM tasks 
        WHERE is_recurring_template = true 
          AND recurrence_rule IS NOT NULL
          AND (recurrence_end IS NULL OR recurrence_end >= CURRENT_DATE)
      `);

            console.log(`[RecurringTaskScheduler] Found ${templates.length} active recurring templates`);

            for (const template of templates) {
                await this.processTemplate(template);
            }

        } catch (error) {
            console.error('[RecurringTaskScheduler] Error generating tasks:', error);
        }
    }

    /**
     * Process a single recurring template
     */
    async processTemplate(template) {
        try {
            const rule = template.recurrence_rule;
            const shouldGenerate = this.shouldGenerateToday(rule, template.last_generated_at);

            if (!shouldGenerate) {
                return;
            }

            console.log(`[RecurringTaskScheduler] Generating instance for template: ${template.title}`);

            // Create new task instance
            const taskId = uuidv4();
            const today = new Date().toISOString().slice(0, 10);
            const dueDate = template.due_date
                ? this.calculateNextDueDate(template.due_date, template.recurrence_rule)
                : null;

            const { run } = getDb();
            await run(`
        INSERT INTO tasks (
          id, title, description, assignee_id, creator_id, 
          priority, due_date, parent_recurring_id, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
      `, [
                taskId,
                `${template.title} (${today})`,
                template.description,
                template.assignee_id,
                template.creator_id,
                template.priority,
                dueDate,
                template.id
            ]);

            // Update last_generated_at
            await run(`
        UPDATE tasks SET last_generated_at = CURRENT_TIMESTAMP WHERE id = $1
      `, [template.id]);

            // Notify assignee
            if (template.assignee_id) {
                await run(`
          INSERT INTO notifications (id, user_id, type, title, content, data, created_at)
          VALUES ($1, $2, 'task_assigned', $3, $4, $5, CURRENT_TIMESTAMP)
        `, [
                    uuidv4(),
                    template.assignee_id,
                    '📋 周期任务',
                    `您有一个周期任务需要处理: ${template.title}`,
                    JSON.stringify({ task_id: taskId, link: `/tasks/${taskId}` })
                ]);
            }

            console.log(`[RecurringTaskScheduler] Created task instance: ${taskId}`);

        } catch (error) {
            console.error(`[RecurringTaskScheduler] Error processing template ${template.id}:`, error);
        }
    }

    /**
     * Determine if a task should be generated today based on RRULE
     */
    shouldGenerateToday(rule, lastGenerated) {
        const today = new Date();
        const todayStr = today.toISOString().slice(0, 10);

        // Simple rule parsing (expand as needed)
        if (lastGenerated) {
            const lastDate = new Date(lastGenerated);
            const lastDateStr = lastDate.toISOString().slice(0, 10);

            // Already generated today
            if (lastDateStr === todayStr) {
                return false;
            }
        }

        // Parse RRULE
        if (rule.includes('FREQ=DAILY')) {
            return true;
        }

        if (rule.includes('FREQ=WEEKLY')) {
            const dayMap = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
            const todayDay = today.getDay();

            if (rule.includes('BYDAY=')) {
                const match = rule.match(/BYDAY=([A-Z,]+)/);
                if (match) {
                    const days = match[1].split(',');
                    const todayCode = Object.keys(dayMap).find(k => dayMap[k] === todayDay);
                    return days.includes(todayCode);
                }
            }

            // Simple weekly - check if it's the start day
            return todayDay === 1; // Monday
        }

        if (rule.includes('FREQ=MONTHLY')) {
            const todayDate = today.getDate();
            // Generate on the 1st of each month
            return todayDate === 1;
        }

        if (rule.includes('FREQ=YEARLY')) {
            const todayDate = today.getDate();
            const todayMonth = today.getMonth();
            // Generate on Jan 1st
            return todayDate === 1 && todayMonth === 0;
        }

        return false;
    }

    /**
     * Calculate next due date based on recurrence
     */
    calculateNextDueDate(originalDueDate, rule) {
        const base = new Date();

        if (rule.includes('FREQ=DAILY')) {
            return base.toISOString().slice(0, 10);
        }

        if (rule.includes('FREQ=WEEKLY')) {
            const nextWeek = new Date(base);
            nextWeek.setDate(base.getDate() + 7);
            return nextWeek.toISOString().slice(0, 10);
        }

        if (rule.includes('FREQ=MONTHLY')) {
            const nextMonth = new Date(base);
            nextMonth.setMonth(base.getMonth() + 1);
            return nextMonth.toISOString().slice(0, 10);
        }

        return null;
    }
}

module.exports = new RecurringTaskScheduler();
