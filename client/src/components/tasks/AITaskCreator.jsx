/**
 * AITaskCreator - 自然语言任务创建组件
 * 支持用自然语言描述来创建任务
 */

import { useState } from 'react';
import { Bot, Send, Sparkles, Plus, Calendar, Flag, User, Loader2, CheckCircle, X } from 'lucide-react';
import { tasksAPI, aiAPI } from '../../services/api';
import toast from 'react-hot-toast';

const AITaskCreator = ({ onTaskCreated, onClose }) => {
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [parsedTask, setParsedTask] = useState(null);
    const [creating, setCreating] = useState(false);

    // 用AI解析自然语言输入
    const parseWithAI = async () => {
        if (!input.trim() || loading) return;

        setLoading(true);
        setParsedTask(null);

        try {
            // 调用AI来解析任务
            const prompt = `请从以下自然语言描述中提取任务信息，返回JSON格式：
      
"${input}"

请返回以下格式的JSON（不要包含其他文字）：
{
  "title": "任务标题",
  "description": "任务描述（可选，如果原文有详细说明）",
  "priority": "high/medium/low（根据语气判断紧急程度）",
  "due_date": "YYYY-MM-DD格式（如果提到了时间，如明天、下周一、3天后等，计算具体日期）",
  "estimated_hours": "预估工时（如果提到了）"
}

注意：
- 如果是"明天"，日期是 ${getDateStr(1)}
- 如果是"后天"，日期是 ${getDateStr(2)}  
- 如果是"下周一"，请计算正确日期
- 如果包含"紧急"、"尽快"、"马上"等词，priority设为high
- 只返回JSON，不要其他说明文字`;

            const response = await aiAPI.chat(prompt, []);

            if (!response.ok) {
                throw new Error('AI服务不可用');
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let result = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                const lines = chunk.split('\n');

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));
                            if (data.content) {
                                result += data.content;
                            }
                        } catch (e) { }
                    }
                }
            }

            // 尝试从结果中提取JSON
            const jsonMatch = result.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const taskData = JSON.parse(jsonMatch[0]);
                setParsedTask(taskData);
            } else {
                throw new Error('无法解析任务信息');
            }
        } catch (error) {
            console.error('Parse error:', error);
            toast.error('无法解析任务，请尝试更清晰的描述');
            // 使用简单解析作为回退
            setParsedTask({
                title: input.slice(0, 50),
                description: input.length > 50 ? input : '',
                priority: 'medium',
                due_date: null
            });
        } finally {
            setLoading(false);
        }
    };

    // 获取日期字符串
    const getDateStr = (daysFromNow) => {
        const date = new Date();
        date.setDate(date.getDate() + daysFromNow);
        return date.toISOString().split('T')[0];
    };

    // 创建任务
    const createTask = async () => {
        if (!parsedTask || creating) return;

        setCreating(true);
        try {
            await tasksAPI.create({
                title: parsedTask.title,
                description: parsedTask.description || '',
                priority: parsedTask.priority || 'medium',
                due_date: parsedTask.due_date || null,
                status: 'pending'
            });

            toast.success('任务创建成功！');
            onTaskCreated?.();
            onClose?.();
        } catch (error) {
            toast.error(error.response?.data?.error || '创建失败');
        } finally {
            setCreating(false);
        }
    };

    // 修改解析结果
    const updateParsedTask = (field, value) => {
        setParsedTask(prev => ({ ...prev, [field]: value }));
    };

    const getPriorityLabel = (priority) => {
        switch (priority) {
            case 'high': return { text: '高优先级', color: 'text-red-600 bg-red-50' };
            case 'medium': return { text: '中优先级', color: 'text-yellow-600 bg-yellow-50' };
            case 'low': return { text: '低优先级', color: 'text-gray-600 bg-gray-50' };
            default: return { text: '普通', color: 'text-gray-600 bg-gray-50' };
        }
    };

    return (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
            {/* 头部 */}
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3 text-white">
                    <div className="p-2 bg-white/20 rounded-lg">
                        <Bot className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="font-bold">AI智能创建任务</h3>
                        <p className="text-xs text-white/80">用自然语言描述，AI帮你解析</p>
                    </div>
                </div>
                {onClose && (
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-white" />
                    </button>
                )}
            </div>

            <div className="p-5 space-y-4">
                {/* 输入区域 */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        描述你要创建的任务
                    </label>
                    <div className="relative">
                        <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="例如：明天下午3点前完成项目报告，这个比较紧急"
                            className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all resize-none"
                            rows={3}
                        />
                        <button
                            onClick={parseWithAI}
                            disabled={!input.trim() || loading}
                            className="absolute bottom-3 right-3 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg font-medium text-sm hover:shadow-lg disabled:opacity-50 transition-all flex items-center gap-2"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    解析中...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-4 h-4" />
                                    AI解析
                                </>
                            )}
                        </button>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                        💡 提示：可以包含时间（明天、下周）、优先级（紧急、尽快）等信息
                    </p>
                </div>

                {/* 解析结果 */}
                {parsedTask && (
                    <div className="border-2 border-purple-200 rounded-xl p-4 bg-purple-50/50 space-y-4">
                        <div className="flex items-center gap-2 text-purple-600">
                            <CheckCircle className="w-5 h-5" />
                            <span className="font-medium">AI解析结果（可编辑）</span>
                        </div>

                        {/* 标题 */}
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">任务标题</label>
                            <input
                                type="text"
                                value={parsedTask.title || ''}
                                onChange={(e) => updateParsedTask('title', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:border-purple-500 focus:ring-1 focus:ring-purple-200"
                            />
                        </div>

                        {/* 描述 */}
                        {parsedTask.description && (
                            <div>
                                <label className="block text-xs font-medium text-gray-500 mb-1">任务描述</label>
                                <textarea
                                    value={parsedTask.description || ''}
                                    onChange={(e) => updateParsedTask('description', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:border-purple-500 focus:ring-1 focus:ring-purple-200 resize-none"
                                    rows={2}
                                />
                            </div>
                        )}

                        {/* 属性 */}
                        <div className="flex flex-wrap gap-3">
                            {/* 优先级 */}
                            <div className="flex items-center gap-2">
                                <Flag className="w-4 h-4 text-gray-400" />
                                <select
                                    value={parsedTask.priority || 'medium'}
                                    onChange={(e) => updateParsedTask('priority', e.target.value)}
                                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:border-purple-500"
                                >
                                    <option value="high">高优先级</option>
                                    <option value="medium">中优先级</option>
                                    <option value="low">低优先级</option>
                                </select>
                            </div>

                            {/* 截止日期 */}
                            <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-gray-400" />
                                <input
                                    type="date"
                                    value={parsedTask.due_date || ''}
                                    onChange={(e) => updateParsedTask('due_date', e.target.value)}
                                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:border-purple-500"
                                />
                            </div>
                        </div>

                        {/* 创建按钮 */}
                        <button
                            onClick={createTask}
                            disabled={!parsedTask.title || creating}
                            className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-medium hover:shadow-lg disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                        >
                            {creating ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    创建中...
                                </>
                            ) : (
                                <>
                                    <Plus className="w-5 h-5" />
                                    创建任务
                                </>
                            )}
                        </button>
                    </div>
                )}

                {/* 快捷示例 */}
                {!parsedTask && (
                    <div className="bg-gray-50 rounded-xl p-4">
                        <p className="text-xs text-gray-500 mb-2">快捷示例：</p>
                        <div className="flex flex-wrap gap-2">
                            {[
                                '明天完成周报',
                                '下周一开会讨论方案',
                                '紧急：修复系统bug',
                                '本周五前提交文档'
                            ].map((example, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setInput(example)}
                                    className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 hover:border-purple-300 hover:text-purple-600 transition-colors"
                                >
                                    {example}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AITaskCreator;
