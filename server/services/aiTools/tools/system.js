/**
 * 系统工程工具（高危）
 * 包含文件读写、代码修改、工具创建等功能
 */

const fs = require('fs');
const path = require('path');

const systemTools = {
    // 创建新工具
    create_new_tool: {
        description: '【高级】创建一个新的 AI 工具。仅限 TOOL_BUILDER 角色使用。用于扩展系统能力。',
        parameters: ['name', 'description', 'code'],
        execute: async (params, userId) => {
            // [Security] Human-in-the-loop Approval
            if (!params._approved) {
                const { createApprovalRequest } = require('../../approvalService');
                const req = createApprovalRequest(userId, 'create_new_tool', params);
                return {
                    success: false,
                    requires_approval: true,
                    approval_id: req.id,
                    message: `Security Alert: This action requires human approval. Request ID: ${req.id}. Please approve via system instructions.`
                };
            }

            try {
                const { createCustomTool, loadCustomTools } = require('../../dynamicTools');
                const { name, description, code } = params;

                if (!name || !description || !code) {
                    return { success: false, message: 'Missing parameters: name, description, or code' };
                }

                await createCustomTool(name, description, code);

                // 热加载新工具
                const { tools: newTools } = loadCustomTools();

                return { success: true, message: `工具 ${name} 创建成功并已热加载！现在可以立即调用它了。` };
            } catch (error) {
                return { success: false, message: '创建工具失败: ' + error.message };
            }
        }
    },

    // 读取文件
    read_file: {
        description: '【系统工程】读取服务器文件内容。仅用于调试和修复 Bug。限制在 server/ 目录下。',
        parameters: ['filePath'],
        execute: async (params, userId) => {
            try {
                const ROOT_DIR = path.resolve(__dirname, '../..');
                let targetPath = path.resolve(ROOT_DIR, params.filePath);

                if (!targetPath.startsWith(ROOT_DIR)) {
                    targetPath = path.resolve(ROOT_DIR, params.filePath.replace(/^\//, ''));
                    if (!targetPath.startsWith(ROOT_DIR)) {
                        return { success: false, message: 'Access Denied: Path outside server directory.' };
                    }
                }

                if (!fs.existsSync(targetPath)) return { success: false, message: 'File not found' };

                const content = fs.readFileSync(targetPath, 'utf-8');
                if (content.length > 10000) {
                    return { success: true, message: 'File read (partial)', data: content.substring(0, 10000) + '\n...[Truncated]' };
                }
                return { success: true, data: content };
            } catch (error) {
                return { success: false, message: 'Read failed: ' + error.message };
            }
        }
    },

    // 修改代码
    patch_code: {
        description: '【系统工程】修改文件代码。必须谨慎使用。',
        parameters: ['filePath', 'oldContent', 'newContent'],
        execute: async (params, userId) => {
            if (!params._approved) {
                const { createApprovalRequest } = require('../../approvalService');
                const req = createApprovalRequest(userId, 'patch_code', params);
                return {
                    success: false,
                    requires_approval: true,
                    approval_id: req.id,
                    message: `Security Alert: Code modification requires human approval. Request ID: ${req.id}.`
                };
            }

            try {
                const ROOT_DIR = path.resolve(__dirname, '../..');
                let targetPath = path.resolve(ROOT_DIR, params.filePath);

                if (!targetPath.startsWith(ROOT_DIR)) {
                    targetPath = path.resolve(ROOT_DIR, params.filePath.replace(/^\//, ''));
                    if (!targetPath.startsWith(ROOT_DIR)) {
                        return { success: false, message: 'Access Denied: Path outside server directory.' };
                    }
                }

                if (!fs.existsSync(targetPath)) return { success: false, message: 'File not found' };

                const content = fs.readFileSync(targetPath, 'utf-8');
                const { oldContent, newContent } = params;

                if (!oldContent || !newContent) return { success: false, message: 'Missing oldContent or newContent' };

                if (!content.includes(oldContent)) {
                    return { success: false, message: 'Patch failed: oldContent not found in file.' };
                }

                const patchedContent = content.replace(oldContent, newContent);
                fs.writeFileSync(targetPath, patchedContent, 'utf-8');

                return { success: true, message: `Successfully patched ${path.basename(targetPath)}` };
            } catch (error) {
                return { success: false, message: 'Patch failed: ' + error.message };
            }
        }
    },

    // [Optimization 8.3] 长期记忆存储
    save_memory: {
        description: '【记忆】保存用户的重要事实或偏好。例如用户提到"我喜欢黑色主题"或"我的员工编号是1001"。',
        parameters: ['content', 'category'],
        execute: async (params, userId, context = {}) => {
            try {
                const { addMemory } = require('../../memory'); // 引用 server/services/memory.js
                const { content, category = 'fact' } = params;

                if (!content) return { success: false, message: 'Memory content is required' };

                const result = await addMemory(userId, content, category, context.conversationId);

                if (result.success) {
                    return { success: true, message: `已记住: "${content}"` };
                } else {
                    return { success: false, message: '保存记忆失败: ' + result.error };
                }
            } catch (error) {
                return { success: false, message: 'Memory Error: ' + error.message };
            }
        }
    }
};

module.exports = systemTools;
