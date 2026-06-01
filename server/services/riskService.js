const { query, queryOne, run } = require('../db');

/**
 * RiskService - Predictive analysis for project and task risks
 */
class RiskService {
    /**
     * Calculate a predictive risk score for a project
     * RiskScore > 1.0 indicates overallocation or timeline pressure
     */
    async calculateProjectRisk(projectId) {
        try {
            const project = await queryOne('SELECT id, end_date FROM projects WHERE id = $1', [projectId]);
            if (!project || !project.end_date) return 0;

            const now = new Date();
            const endDate = new Date(project.end_date);
            const daysLeft = Math.max(1, Math.ceil((endDate - now) / (1000 * 60 * 60 * 24)));

            // Get total estimated hours remaining
            const stats = await queryOne(`
                SELECT SUM(estimated_hours) as total_hours, COUNT(*) as task_count
                FROM project_tasks 
                WHERE project_id = $1 AND status != 'completed'
            `, [projectId]);

            const totalHours = parseFloat(stats.total_hours || 0);

            // Assume 8h capacity per day per average person
            // For a project, we assume a "team capacity" based on members
            const memberCountResult = await queryOne('SELECT COUNT(*) as count FROM project_members WHERE project_id = $1', [projectId]);
            const teamSize = parseInt(memberCountResult.count || 1);

            const totalCapacity = daysLeft * teamSize * 8; // Total available man-hours
            const riskScore = totalCapacity > 0 ? (totalHours / totalCapacity) : 10;

            // Log high risk
            if (riskScore > 1.2) {
                console.warn(`⚠️ [RiskService] Project ${projectId} at HIGH RISK (Score: ${riskScore.toFixed(2)})`);
            }

            return {
                score: parseFloat(riskScore.toFixed(2)),
                daysLeft,
                totalHours,
                capacity: totalCapacity
            };
        } catch (error) {
            console.error('[RiskService] Risk calculation failed:', error);
            return null;
        }
    }

    /**
     * Calculate additional risk from project dependencies
     */
    async calculateDependencyRisk(projectId) {
        try {
            const project = await queryOne('SELECT dependencies FROM projects WHERE id = $1', [projectId]);
            const dependencies = project?.dependencies || [];
            if (dependencies.length === 0) return 0;

            let dependencyRisk = 0;
            for (const depId of dependencies) {
                const depRisk = await this.calculateProjectRisk(depId);
                if (depRisk && depRisk.score > 1.0) {
                    // Dependency is at risk, add proportional risk to current project
                    dependencyRisk += (depRisk.score - 1.0) * 0.5;
                }
            }
            return parseFloat(dependencyRisk.toFixed(2));
        } catch (error) {
            console.error('[RiskService] Dependency risk calculation failed:', error);
            return 0;
        }
    }

    /**
     * Identify users with high risk scores (bottlenecks)
     */
    async getResourceBottlenecks(departmentId) {
        try {
            const members = await query(`
                SELECT u.id, u.real_name, u.department_id,
                       SUM(t.estimated_hours) as total_hours
                FROM users u
                JOIN tasks t ON u.id = t.assignee_id
                WHERE t.status != 'completed' AND u.department_id = $1
                GROUP BY u.id, u.real_name, u.department_id
            `, [departmentId]);

            // Assume 40h/week capacity
            return members.map(m => ({
                userId: m.id,
                name: m.real_name,
                risk: parseFloat((m.total_hours / 40).toFixed(2)),
                isBottleneck: (m.total_hours / 40) > 1.2
            })).filter(m => m.isBottleneck);
        } catch (error) {
            console.error('[RiskService] Bottleneck detection failed:', error);
            return [];
        }
    }

}

module.exports = new RiskService();
