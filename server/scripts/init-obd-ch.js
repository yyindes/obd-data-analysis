const clickhouseService = require('../services/clickhouse');
const logger = require('../services/logger');

async function main() {
    try {
        console.log('Checking ClickHouse connection...');
        const isHealthy = await clickhouseService.ping();
        if (!isHealthy) {
            console.error('ClickHouse is not reachable. Is the container running?');
            process.exit(1);
        }

        console.log('ClickHouse is UP. Initializing schema...');
        await clickhouseService.initSchema();
        console.log('Schema initialization complete.');
        process.exit(0);
    } catch (error) {
        console.error('Initialization failed:', error);
        process.exit(1);
    }
}

main();
