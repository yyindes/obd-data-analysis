const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');

class FinanceService {

    /**
     * Create a new asset record
     * Called by: 
     * 1. Admin (Legacy/Manual)
     * 2. Workflow Listener (Upon Approval)
     */
    async createAsset(data, operatorId) {
        // data matches form_data from workflow or body from API
        const {
            name, category, brand, model,
            purchase_date, purchase_price,
            department_id, keeper_id, location,
            asset_code
        } = data;

        const id = uuidv4();
        // Generate asset code if not provided
        const finalCode = asset_code || `AST-${Date.now().toString().slice(-6)}`;

        await run(`
            INSERT INTO assets (
                id, asset_code, name, category, brand, model, 
                purchase_date, purchase_price, current_value, 
                department_id, keeper_id, location, 
                status, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'in_use', NOW())
        `, [
            id, finalCode, name, category, brand, model,
            purchase_date || new Date(),
            purchase_price || 0,
            purchase_price || 0, // Initial value = price
            department_id, keeper_id, location
        ]);

        return id;
    }

    /**
     * Create Expense Record (Reimbursement)
     */
    async createExpense(data, applicantId) {
        const {
            amount, category, description,
            evidence_files, project_id,
            merchant_name, expense_date
        } = data;

        const id = uuidv4();

        await run(`
            INSERT INTO expenses (
                id, applicant_id, type, amount, status, 
                description, evidence, project_id, 
                merchant, expense_date,
                created_at, updated_at
            ) VALUES ($1, $2, $3, $4, 'approved', $5, $6, $7, $8, $9, NOW(), NOW())
        `, [
            id,
            applicantId,
            category || 'general',
            amount,
            description,
            JSON.stringify(evidence_files || []),
            project_id || null,
            merchant_name,
            expense_date || new Date()
        ]);

        // Auto-deduct from budget (Simple Implementation)
        // Find budget for this year/department
        const user = await queryOne('SELECT department_id FROM users WHERE id = $1', [applicantId]);
        if (user && user.department_id) {
            await this.deductBudget(user.department_id, amount);
        }

        return id;
    }

    /**
     * Deduct used amount from budget
     */
    async deductBudget(departmentId, amount) {
        const year = new Date().getFullYear();
        await run(`
            UPDATE budgets 
            SET used_amount = used_amount + $1, updated_at = NOW()
            WHERE department_id = $2 AND year = $3 AND status = 'approved'
        `, [amount, departmentId, year]);
    }
}

module.exports = new FinanceService();
