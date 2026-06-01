/**
 * Dynamic Tool Manager - 动态工具管理器
 * 负责创建、验证和加载由 AI 生成的自定义工具
 */

const fs = require('fs');
const path = require('path');

const CUSTOM_TOOLS_DIR = path.join(__dirname, 'custom_tools');

// 确保目录存在
if (!fs.existsSync(CUSTOM_TOOLS_DIR)) {
    try {
        fs.mkdirSync(CUSTOM_TOOLS_DIR);
    } catch (e) {
        console.error('Failed to create custom_tools dir:', e);
    }
}

/**
 * 加载所有自定义工具
 */
function loadCustomTools() {
    const tools = {};
    const schemas = [];

    if (!fs.existsSync(CUSTOM_TOOLS_DIR)) return { tools, schemas };

    const files = fs.readdirSync(CUSTOM_TOOLS_DIR);

    for (const file of files) {
        if (!file.endsWith('.js')) continue;

        try {
            const toolModule = require(path.join(CUSTOM_TOOLS_DIR, file));

            // 验证工具格式
            if (toolModule.name && toolModule.execute && toolModule.description) {
                tools[toolModule.name] = toolModule.execute;

                // 构建 Schema
                schemas.push({
                    name: toolModule.name,
                    description: toolModule.description,
                    parameters: toolModule.parameters || { type: 'object', properties: {} } // 兼容旧格式或完整JSON Schema
                });

                console.log(`🔌 [DynamicTools] Loaded custom tool: ${toolModule.name}`);
            }
        } catch (e) {
            console.error(`Failed to load custom tool ${file}:`, e.message);
        }
    }

    return { tools, schemas };
}

/**
 * 创建新工具 (AI 使用的 Meta-Tool)
 */
async function createCustomTool(name, description, code) {
    // 安全检查：简单的关键词过滤，防止危险操作
    // 注意：这只是 V1 版本的简单防护，实际生产环境需要沙箱
    const DANGEROUS_KEYWORDS = ['process.exit', 'exec(', 'spawn(', 'eval(', 'rm -rf', 'unlink'];
    if (DANGEROUS_KEYWORDS.some(k => code.includes(k))) {
        throw new Error('Security Alert: Code contains forbidden keywords (process manipulation or arbitrary execution).');
    }

    // 规范化名称
    const safeName = name.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
    const fileName = `${safeName}.js`;
    const filePath = path.join(CUSTOM_TOOLS_DIR, fileName);

    // 构造模块代码模板
    // AI 只需要提供核心逻辑，我们帮它包装成 CommonJS 模块
    const moduleContent = `/**
 * AI Generated Tool: ${safeName}
 * Description: ${description}
 * Created At: ${new Date().toISOString()}
 */

// 核心逻辑函数
${code}

// 导出
module.exports = {
  name: '${safeName}',
  description: '${description.replace(/'/g, "\\'")}',
  parameters: { type: 'object', properties: { input: { type: 'string', description: 'Input parameters' } } }, // 简化参数定义，建议AI在代码里解析
  execute: async (params, userId) => {
    try {
      // 调用核心函数
      // 假设 AI 定义的主函数名通常是 execute 或者 run，或者我们约定 AI 直接写函数体
      // 更好的方式：让 AI 提供的代码直接 module.exports = ...
      // 但为了简单，我们让 AI 这里的 code 只是函数体，或者一个完整的 module 定义
      // 策略调整：要求 AI 提供完整的 module.exports 代码
      return await run(params);
    } catch (error) {
       return { success: false, message: error.message };
    }
  }
};

// 实际运行时，我们采用更灵活的策略：直接写入 AI 提供的完整相关代码
// 如果 AI 懂 CommonJS，直接让它写 module.exports
`;

    // 重新调整策略：直接写入 AI 提供的完整 CommonJS 代码
    // 我们只做简单的语法检查（尝试 require 测试）
    try {
        fs.writeFileSync(filePath, code);

        // 尝试加载验证
        const newTool = require(filePath);
        if (typeof newTool.execute !== 'function') {
            throw new Error('Tool must export an "execute" function');
        }

        // 卸载缓存，确保下次加载的是新的
        delete require.cache[require.resolve(filePath)];

        return { success: true, message: `Tool ${safeName} created successfully at ${fileName}` };
    } catch (e) {
        // 创建失败，删除文件
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        throw new Error(`Failed to create tool: ${e.message}`);
    }
}

module.exports = {
    loadCustomTools,
    createCustomTool
};
