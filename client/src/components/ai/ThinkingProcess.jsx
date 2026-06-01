/**
 * ThinkingProcess - AI 思考过程展示组件
 * 展示 ReAct Agent 的推理链和决策过程
 */

import { useState } from 'react';
import { Brain, ChevronDown, ChevronUp, Sparkles, Wrench, Check, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ThinkingProcess = ({ steps = [], isThinking = false }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    if (steps.length === 0 && !isThinking) {
        return null;
    }

    return (
        <div className="mb-3">
            {/* 折叠头部 */}
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-purple-50 to-indigo-50 hover:from-purple-100 hover:to-indigo-100 rounded-xl border border-purple-200/50 transition-all group"
            >
                <div className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center ${isThinking ? 'animate-pulse' : ''}`}>
                        <Brain size={14} className="text-white" />
                    </div>
                    <span className="font-medium text-purple-700">思考过程</span>
                    <span className="text-xs bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full">
                        {steps.length} 步
                    </span>
                    {isThinking && (
                        <span className="flex items-center gap-1 text-xs text-purple-500">
                            <Loader2 size={12} className="animate-spin" />
                            思考中...
                        </span>
                    )}
                </div>
                <div className="text-purple-400 group-hover:text-purple-600 transition-colors">
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
            </button>

            {/* 展开内容 */}
            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden mt-2 pl-4 border-l-2 border-purple-200/50 space-y-3"
                    >
                        {steps.map((step, index) => (
                            <motion.div
                                key={index}
                                initial={{ x: -10, opacity: 0 }}
                                animate={{ x: 0, opacity: 1 }}
                                transition={{ delay: index * 0.1 }}
                                className="relative pl-4 pb-3 last:pb-0"
                            >
                                {/* 步骤指示点 */}
                                <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-white border-2 border-purple-400 flex items-center justify-center shadow-sm">
                                    <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                                </div>

                                {/* 步骤内容 */}
                                <div className="bg-white/80 backdrop-blur-sm rounded-xl p-3 border border-purple-100 shadow-sm hover:shadow-md transition-shadow">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="text-[10px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                            Step {step.step || index + 1}
                                        </span>
                                        {step.action && (
                                            <span className="flex items-center gap-1 text-[10px] font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                                                <Wrench size={10} />
                                                {step.action}
                                            </span>
                                        )}
                                        {step.finalAnswer && (
                                            <span className="flex items-center gap-1 text-[10px] font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                                                <Check size={10} />
                                                最终答案
                                            </span>
                                        )}
                                    </div>

                                    {step.thought && (
                                        <div className="flex items-start gap-2 text-xs text-gray-700">
                                            <Sparkles size={12} className="text-amber-500 mt-0.5 flex-shrink-0" />
                                            <p className="leading-relaxed whitespace-pre-wrap">{step.thought}</p>
                                        </div>
                                    )}

                                    {step.observation && (
                                        <div className="mt-2 text-[10px] text-gray-500 bg-gray-50/80 rounded-lg p-2 font-mono overflow-x-auto border border-gray-100">
                                            <span className="text-gray-400 font-bold uppercase mr-1">Observation: </span>
                                            {typeof step.observation === 'string'
                                                ? step.observation.substring(0, 150) + (step.observation.length > 150 ? '...' : '')
                                                : JSON.stringify(step.observation).substring(0, 150)
                                            }
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        ))}

                        {/* 思考中指示器 */}
                        {isThinking && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="relative pl-4"
                            >
                                <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-white border-2 border-purple-400 flex items-center justify-center">
                                    <Loader2 size={10} className="text-purple-500 animate-spin" />
                                </div>
                                <div className="bg-gradient-to-r from-purple-50/50 to-indigo-50/50 backdrop-blur-sm rounded-xl p-3 border border-purple-100/50 animate-pulse">
                                    <div className="flex items-center gap-2 text-xs font-medium text-purple-600">
                                        <Brain size={12} className="animate-bounce" />
                                        <span>正在处理中...</span>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default ThinkingProcess;
