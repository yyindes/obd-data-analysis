const cleanerAgent = require('../services/cleanerAgent');

(async () => {
    console.log('--- Manually Triggering Cleaner Agent ---');
    try {
        await cleanerAgent.run();
        console.log('--- Cleaning Completed ---');
    } catch (err) {
        console.error('Cleaning Failed:', err);
        process.exit(1);
    }
    process.exit(0);
})();
