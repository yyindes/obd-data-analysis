const { queryOne, run } = require('../db');

/**
 * Service for Project Business Logic
 */
class ProjectService {

    /**
     * Recalculate and update project progress based on tasks.
     * @param {string} projectId 
     */
    async updateProjectProgress(projectId) {
        try {
            const stats = await queryOne(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
        FROM project_tasks WHERE project_id = $1
      `, [projectId]);

            const progress = stats.total > 0 ? Math.round((stats.completed / (stats.total || 1)) * 100) : 0;
            await run('UPDATE projects SET progress = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [progress, projectId]);

            console.log(`[ProjectService] Updated project ${projectId} progress to ${progress}%`);
            return progress;
        } catch (error) {
            console.error('[ProjectService] Update progress error:', error);
        }
    }

    /**
     * Evaluate if a milestone should be marked as completed based on its tasks.
     * @param {string} milestoneId 
     */
    async evaluateMilestoneStatus(milestoneId) {
        try {
            const milestone = await queryOne('SELECT id, project_id, status FROM project_milestones WHERE id = $1', [milestoneId]);
            if (!milestone || milestone.status === 'completed') return;

            const stats = await queryOne(`
                SELECT 
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
                FROM project_tasks WHERE milestone_id = $1
            `, [milestoneId]);

            if (stats.total > 0 && stats.total === stats.completed) {
                await run(`
                    UPDATE project_milestones 
                    SET status = 'completed', actual_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
                    WHERE id = $1
                `, [milestoneId]);

                console.log(`[ProjectService] Milestone ${milestoneId} automatically auto-completed.`);

                // Emit event for auto-completion
                const eventBus = require('./eventBus');
                eventBus.publish('MILESTONE_COMPLETED', {
                    projectId: milestone.project_id,
                    milestoneId,
                    milestone: { ...milestone, status: 'completed' },
                    autoCompleted: true
                });

                if (milestone.project_id) {
                    await this.updateProjectProgress(milestone.project_id);
                }
            }
        } catch (error) {
            console.error('[ProjectService] Evaluate milestone error:', error);
        }
    }
}

module.exports = new ProjectService();
