
// const { run } = require('../db'); // Test without DB dependency for simplicity

module.exports = {
    name: 'calculate_fibonacci', // 必须与 create_new_tool 的 name 参数一致
    description: '计算斐波那契数列的第N项',
    parameters: {
        type: 'object',
        properties: {
            n: { type: 'number', description: '要计算的项数' }
        },
        required: ['n']
    },
    execute: async (params, userId) => {
        try {
            const n = parseInt(params.n);
            if (isNaN(n) || n < 0) return { success: false, message: 'Invalid N' };
            
            let a = 0, b = 1;
            if (n === 0) return { success: true, data: { result: a } };
            
            for (let i = 2; i <= n; i++) {
                const temp = a + b;
                a = b;
                b = temp;
            }
            return { success: true, data: { result: b }, message: 'Calculated successfully' };
        } catch (error) {
            return { success: false, message: error.message };
        }
    }
};
