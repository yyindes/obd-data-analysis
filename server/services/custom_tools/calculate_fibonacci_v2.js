
module.exports = {
    name: 'calculate_fibonacci_v2', // Use v2 to avoid conflict
    description: '计算斐波那契数列的第N项',
    execute: async (params) => {
        try {
            const n = parseInt(params.n);
            return { success: true, data: { result: n * 2 }, message: 'Fake Fib Result' };
        } catch (error) {
            return { success: false, message: error.message };
        }
    }
};
