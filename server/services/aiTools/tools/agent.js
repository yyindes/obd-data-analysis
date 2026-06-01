/**
 * 智能体协作工具
 * 包含多代理协作、记忆、监控规则等功能
 */

const { run } = require('../../../db');
const { getAgentProfile } = require('../../agents/registry');

const agentTools = {
    // 保存记忆
    save_memory: {
        description: '保存关于用户的关键信息',
        parameters: ['content', 'category'],
        execute: async (params, userId) => {
            try {
                const { addMemory } = require('../../memory');
                const { content, category } = params;
                if (!content) return { success: false, message: '内容不能为空' };

                await addMemory(userId, content, category || 'fact');
                return { success: true, message: `已记住: ${content}` };
            } catch (error) {
                return { success: false, message: '记忆保存失败: ' + error.message };
            }
        }
    },

    // 添加监控规则
    add_watcher_rule: {
        description: '添加动态监控规则',
        parameters: ['name', 'description', 'condition', 'action_type', 'action_payload'],
        execute: async (params, userId) => {
            try {
                const { addRule } = require('../../dynamicWatcher');
                const { name, description, condition, action_type, action_payload } = params;

                // 安全检查
                if (/require|process|exec|eval|import/.test(condition)) {
                    return { success: false, message: '规则表达式包含非法关键字' };
                }

                const id = await addRule(userId, name, description, condition, action_type, action_payload);
                return { success: true, message: `规则 "${name}" 已添加 (ID: ${id})` };
            } catch (error) {
                return { success: false, message: '添加规则失败: ' + error.message };
            }
        }
    },

    // 智能体转交
    transfer_to_agent: {
        description: '【高级】将特定子任务委派给更专业的 Agent 处理。例如：遇到需要查数据库的问题，转交给 DATA_ANALYST；需要写周报，转给 CONTENT_WRITER。',
        parameters: ['target_agent', 'task_description', 'context'],
        execute: async (params, userId, options = {}) => {
            try {
                const { target_agent, task_description, context } = params;
                const { onStep, conversationId } = options;

                // 验证目标角色
                const profile = getAgentProfile(target_agent);
                if (!profile || profile.name === 'Generalist' && target_agent !== 'GENERALIST') {
                    // Fallback
                }

                console.log(`🔀 [Agent Handoff] Transferring to ${profile.name} (${target_agent})`);

                // 更新对话的 agent_id
                if (conversationId) {
                    try {
                        await run('UPDATE conversations SET agent_id = $1, updated_at = NOW() WHERE id = $2', [target_agent, conversationId]);
                        console.log(`[Agent Handoff] Updated conversation ${conversationId} owner to ${target_agent}`);
                    } catch (dbError) {
                        console.error('[Agent Handoff] Failed to update conversation owner:', dbError);
                    }
                }

                // 动态加载 ReAct 引擎
                const { runReActLoop } = require('../../reactAgent');

                const subTaskPrompt = `
        [System: 来自上级 Agent 的委派任务]
        
        背景上下文: ${context || '无'}
        
        任务目标: ${task_description}
        
        请作为 ${profile.name} 完成此任务，并直接返回结果。
        `;

                const result = await runReActLoop(userId, subTaskPrompt, [], {
                    maxSteps: 5,
                    onStep: (step) => {
                        if (onStep) {
                            if (step.type === 'thought') {
                                onStep({
                                    ...step,
                                    thought: `[${profile.name}] ${step.thought}`
                                });
                            } else {
                                onStep(step);
                            }
                        }
                    }
                }, profile);

                return {
                    success: true,
                    data: result.answer,
                    message: `[${profile.name} 执行完毕] 结果已返回。`
                };

            } catch (error) {
                console.error('Transfer failed CRITICAL ERROR:', error);
                return { success: false, message: 'Delegation failed: ' + error.message };
            }
        }
    }
};

module.exports = agentTools;
