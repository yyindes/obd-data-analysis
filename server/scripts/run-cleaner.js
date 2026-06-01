const cleanerAgent = require('../services/cleanerAgent');
const logger = require('../services/logger');

async function main() {
    try {
        await cleanerAgent.run();
        process.exit(0);
    } catch (error) {
        console.error('Fatal Error:', error);
        process.exit(1);
    }
}

main();
