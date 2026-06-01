const { query, queryOne } = require('../db');

/**
 * Calculates current financial health of a project
 * Returns: { total_cost, budget_total, budget_used, burn_rate, margin }
 */
async function getProjectFinancialStats(projectId) {
    if (!projectId) return null;

    try {
        // 1. Get Project & Budget Info
        const project = await queryOne('SELECT id, budget, budget_id FROM projects WHERE id = $1', [projectId]);
        if (!project) return null;

        let budgetTotal = parseFloat(project.budget || 0);
        let budgetUsed = 0;

        // If linked to Department Budget (Phase 6), fetch that (optional, or just use project budget cap)
        // For "Project P&L", we usually care about the Project's own budget cap first. 
        // Let's stick to Project's local view for Burn Rate to avoid confusion with Dept budget.

        // 2. Calculate Labor Cost
        // Labor = Sum(Task Hours * Hourly Rate)
        // We need hourly rate. Let's assume a standard rate or fetch from user_profiles if available.
        // For simplicity/speed in this context, we use a fixed blended rate (e.g., 200/hr) or stored rate.
        // Let's check if we have rates. Phase 6 implementation used a simpler aggregation or assumed rate.
        // Let's re-use the Logic from projects.js route:
        /*
          // Logic from projects.js:
          const tasks = await query('SELECT estimated_hours, actual_hours, assignee_id FROM project_tasks WHERE project_id = $1', [id]);
          // ... fetch hourly_rate from users ...
        */

        // We will do a single query for Labor if possible, or 2 steps.
        const tasks = await query(`
            SELECT t.actual_hours, u.hourly_rate 
            FROM project_tasks t
            LEFT JOIN users u ON t.assignee_id = u.id
            WHERE t.project_id = $1
        `, [projectId]);

        let laborCost = 0;
        tasks.forEach(t => {
            const hours = parseFloat(t.actual_hours || 0);
            const rate = parseFloat(t.hourly_rate || 0) || 200; // Default 200 if not set
            laborCost += hours * rate;
        });

        // 3. Calculate Direct Expenses (from Finance module)
        // Expenses linked to project_id (Phase 6)
        const expenses = await query('SELECT amount FROM expenses WHERE project_id = $1 AND status = \'approved\'', [projectId]);
        const expenseCost = expenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);

        const totalCost = laborCost + expenseCost;

        // Burn Rate
        const burnRate = budgetTotal > 0 ? ((totalCost / budgetTotal) * 100).toFixed(1) : 0;

        return {
            total_cost: totalCost,
            budget_total: budgetTotal,
            burn_rate: parseFloat(burnRate),
            labor_cost: laborCost,
            expense_cost: expenseCost
        };
    } catch (e) {
        console.error('getProjectFinancialStats error:', e);
        return null;
    }
}

module.exports = {
    getProjectFinancialStats
};
