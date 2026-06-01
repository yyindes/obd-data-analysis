const { client } = require('./clickhouse');
const cleanerAgent = require('./cleanerAgent');
const logger = require('./logger');
const redis = require('../db/redis');

/**
 * OBD Watcher Service
 * Monitors obd_raw_data for new entries and triggers cleanerAgent.
 */

const LOCK_KEY = 'lock:obd:cleaner';
const LOCK_TTL = 600; // 10 minutes lock
let checkTimer = null;
const INTERVAL = 5 * 60 * 1000; // 5 minutes

const STALL_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes inactivity timeout

const queue = require('./queue');

async function checkAndClean() {
    try {
        // 1. Distributed Lock Check (Redis) - Leader Selection
        const iRedis = redis.getRedis();
        if (iRedis) {
            const acquired = await iRedis.set(LOCK_KEY, 'locked', 'NX', 'EX', LOCK_TTL);
            if (!acquired) {
                // Not the leader, skip scanning
                return;
            }
        }

        console.log('🔍 [Leader] 正在扫描待清洗数据并分发任务...');

        // 2. Fetch all unique VINs
        const vins = await cleanerAgent.getAllVins();
        console.log(`🧠 [Leader] 发现 ${vins.length} 辆车的数据。开始并行分发...`);

        // 3. Dispatch jobs to BullMQ
        let dispatchedCount = 0;
        for (const vin of vins) {
            await queue.addOBDCleaningJob(vin);
            dispatchedCount++;
        }

        console.log(`✅ [Leader] 成功将 ${dispatchedCount} 个清洗任务推入分布式队列。`);

    } catch (error) {
        console.error('❌ [Leader] 巡检分发出错:', error);
    }
}

function startOBDWatcher() {
    if (checkTimer) return;

    console.log('👁️ [Cleaner Agent] 启动自动数据清洗服务...');

    // Initial check
    checkAndClean();

    // Set interval
    checkTimer = setInterval(checkAndClean, INTERVAL);
}

function stopOBDWatcher() {
    if (checkTimer) {
        clearInterval(checkTimer);
        checkTimer = null;
        console.log('🛑 [Cleaner Agent] 停止运行');
    }
}

module.exports = { startOBDWatcher, stopOBDWatcher };
