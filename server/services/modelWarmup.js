/**
 * Model Warmup Service
 * 
 * 解决 AI 模型冷启动延迟问题。
 * 通过在服务启动或 TDM 切换后主动发送请求，
 * 将模型预加载到 GPU 显存中。
 * 
 * @module services/modelWarmup
 * @version 1.0.0
 */

const fetch = require('node-fetch');

// 配置
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://ollama:11434';
const DEFAULT_MODEL = process.env.AI_MODEL || 'qwen2.5:14b';
const WARMUP_TIMEOUT = 120000; // 120 秒超时（模型加载可能需要 40s+）
const WARMUP_PROMPT = '你好'; // 使用 Fast Track 关键词

/**
 * 检测 Ollama API 是否就绪
 * @returns {Promise<boolean>}
 */
async function isOllamaReady() {
    try {
        const response = await fetch(`${OLLAMA_HOST}/api/tags`, {
            signal: AbortSignal.timeout(5000)
        });
        return response.ok;
    } catch (e) {
        return false;
    }
}

/**
 * 等待 Ollama 服务就绪
 * @param {number} initialDelayMs - 首次检测前的等待时间
 * @param {number} maxWaitMs - 最大等待时间
 * @param {number} intervalMs - 检测间隔
 * @returns {Promise<boolean>}
 */
async function waitForOllama(initialDelayMs = 2000, maxWaitMs = 30000, intervalMs = 2000) {
    // 初始延迟
    await new Promise(r => setTimeout(r, initialDelayMs));

    const startTime = Date.now();
    while (Date.now() - startTime < maxWaitMs) {
        if (await isOllamaReady()) {
            console.log('✅ [Model Warmup] Ollama API is ready.');
            return true;
        }
        console.log(`⏳ [Model Warmup] Waiting for Ollama API... (${Math.round((Date.now() - startTime) / 1000)}s)`);
        await new Promise(r => setTimeout(r, intervalMs));
    }

    console.warn('⚠️ [Model Warmup] Ollama API not ready within timeout.');
    return false;
}

/**
 * 预热模型 - 发送轻量请求触发模型加载到 GPU
 * @param {Object} options - 配置选项
 * @param {string} options.model - 模型名称
 * @param {boolean} options.silent - 是否静默模式（减少日志）
 * @returns {Promise<{success: boolean, duration: number, error?: string}>}
 */
async function warmupModel(options = {}) {
    const model = options.model || DEFAULT_MODEL;
    const silent = options.silent || false;

    if (!silent) {
        console.log(`🔥 [Model Warmup] Starting model warmup for "${model}"...`);
    }

    const startTime = Date.now();

    try {
        // 使用 generate 接口而非 chat，更轻量
        const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: model,
                prompt: WARMUP_PROMPT,
                stream: false, // 同步等待完成
                options: {
                    num_predict: 10 // 只生成少量 token，加快预热速度
                }
            }),
            signal: AbortSignal.timeout(WARMUP_TIMEOUT)
        });

        const duration = (Date.now() - startTime) / 1000;

        if (response.ok) {
            const data = await response.json();
            if (!silent) {
                console.log(`✅ [Model Warmup] Model "${model}" loaded successfully (${duration.toFixed(2)}s)`);
            }
            return { success: true, duration, response: data.response?.substring(0, 50) };
        } else {
            const errText = await response.text();
            console.error(`❌ [Model Warmup] Failed: ${response.status} - ${errText}`);
            return { success: false, duration, error: errText };
        }

    } catch (error) {
        const duration = (Date.now() - startTime) / 1000;
        console.error(`❌ [Model Warmup] Error after ${duration.toFixed(2)}s:`, error.message);
        return { success: false, duration, error: error.message };
    }
}

/**
 * 完整预热流程（等待 API + 预热模型）
 * 用于服务启动时调用
 * @returns {Promise<{success: boolean, duration: number}>}
 */
async function fullWarmup() {
    console.log('🚀 [Model Warmup] Initializing full warmup sequence...');

    // 1. 等待 Ollama 就绪
    const ollamaReady = await waitForOllama(3000, 30000, 2000);
    if (!ollamaReady) {
        console.warn('⚠️ [Model Warmup] Skipping warmup - Ollama not available.');
        return { success: false, duration: 0, error: 'Ollama not ready' };
    }

    // 2. 执行模型预热
    const result = await warmupModel();

    if (result.success) {
        console.log('🎉 [Model Warmup] System ready for AI requests!');
    }

    return result;
}

module.exports = {
    isOllamaReady,
    waitForOllama,
    warmupModel,
    fullWarmup
};
