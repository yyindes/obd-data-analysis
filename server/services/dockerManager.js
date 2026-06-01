const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

/**
 * Docker Container Manager
 * Handles the "Time-Division Multiplexing" of GPU resources.
 */
const DockerManager = {
    /**
     * Switch to Vision Mode
     * 1. Pause/Stop Ollama (Chat/Coder)
     * 2. Start Qwen-VL (Vision)
     */
    async switchToVision() {
        console.log('🔄 [GPU Swap] Switching to VISION mode...');
        try {
            // 1. Stop Ollama to free VRAM (9GB -> 0GB)
            console.log('   - Stopping ollama...');
            await execPromise('docker stop oa-ollama');

            // 2. Start VL Container
            console.log('   - Starting qwen-vl-server...');
            await execPromise('docker start qwen-vl-server');

            // 3. Wait for VL Health (Simple delay for now, typically 10s)
            console.log('   - Waiting for VL warm-up (15s)...');
            await new Promise(r => setTimeout(r, 15000));

            console.log('✅ [GPU Swap] Vision mode READY.');
            return true;
        } catch (e) {
            console.error('❌ [GPU Swap] Failed to switch to Vision:', e.message);
            // Attempt rollback
            await this.switchToChat();
            throw e;
        }
    },

    /**
     * Switch to Chat Mode (Robust)
     * 1. Stop Qwen-VL (Force if necessary)
     * 2. Start Ollama (Always attempt)
     */
    async switchToChat() {
        console.log('🔄 [GPU Swap] Switching to CHAT mode...');
        try {
            // 1. Stop VL (16GB -> 0GB)
            console.log('   - Stopping qwen-vl-server...');
            try {
                await execPromise('docker stop -t 10 qwen-vl-server');
            } catch (stopError) {
                console.warn('   ⚠️ Failed to stop gracefully, forcing kill...', stopError.message);
                await execPromise('docker rm -f qwen-vl-server').catch(e => console.error('   Ignored remove error:', e.message));
            }

            // 2. Start Ollama
            console.log('   - Starting oa-ollama...');
            await execPromise('docker start oa-ollama');

            // [v5.2] Post-TDM Warmup - 切换后立即预热模型
            const modelWarmup = require('./modelWarmup');
            // 异步预热，不阻塞 switchToChat 返回
            modelWarmup.waitForOllama(3000, 30000, 2000).then(ready => {
                if (ready) {
                    modelWarmup.warmupModel({ silent: false }).catch(e =>
                        console.warn('⚠️ [Post-TDM Warmup] Deferred:', e.message)
                    );
                }
            });

            console.log('✅ [GPU Swap] Chat mode RESTORED.');
            return true;
        } catch (e) {
            console.error('❌ [CRITICAL GPU Swap] Failed to restore Chat:', e.message);
            // Last resort: try to start Ollama anyway
            execPromise('docker start oa-ollama').catch(err => console.error('   FATAL: Could not fallback start ollama:', err.message));
            return false;
        }
    },
    /**
     * System Startup Check
     * Unconditionally force stop Vision container to ensure a clean state.
     */
    async ensureCleanState() {
        console.log('🧹 [System Startup] Ensuring clean container state...');
        try {
            // Force stop qwen-vl-server just in case it was left running
            // We use standard exec for simplicity
            await execPromise('docker stop -t 5 qwen-vl-server').catch(() => { });
            console.log('✅ [System Startup] Vision container stopped (Clean State).');
        } catch (e) {
            console.warn('⚠️ [System Startup] Failed to stop Vision container:', e.message);
        }
    }
};

module.exports = DockerManager;
