import React, { useState, useEffect } from 'react';
import { CheckCircle, Circle, Loader2, XCircle, ChevronDown, ChevronRight, PlayCircle } from 'lucide-react';

/**
 * AI 任务执行计划卡片
 * @param {Object} plan - 计划对象 { plan: [], results: {} }
 * @param {Object} activeStepId - 当前正在执行的 Step ID
 * @param {Object} stepStatus - 步骤状态 map { stepId: 'pending' | 'running' | 'completed' | 'failed' }
 * @param {Object} stepResults - 步骤结果 map { stepId: resultString }
 */
export default function PlanExecutionCard({ plan, activeStepId, stepStatus = {}, stepResults = {} }) {
    const [expandedSteps, setExpandedSteps] = useState({});

    // 自动展开正在执行的步骤
    useEffect(() => {
        if (activeStepId) {
            setExpandedSteps(prev => ({ ...prev, [activeStepId]: true }));
        }
    }, [activeStepId]);

    if (!plan || plan.length === 0) return null;

    const toggleExpand = (stepId) => {
        setExpandedSteps(prev => ({ ...prev, [stepId]: !prev[stepId] }));
    };

    return (
        <div className="my-4 border border-indigo-100 rounded-xl overflow-hidden bg-white shadow-sm">
            <div className="bg-indigo-50/50 px-4 py-3 border-b border-indigo-50 flex items-center justify-between">
                <h3 className="font-semibold text-sm text-indigo-800 flex items-center gap-2">
                    <PlayCircle size={16} />
                    任务执行计划
                </h3>
                <span className="text-xs text-indigo-500 bg-indigo-100 px-2 py-0.5 rounded-full">
                    {plan.length} 个步骤
                </span>
            </div>

            <div className="divide-y divide-gray-50">
                {plan.map((step, index) => {
                    const status = stepStatus[step.id] || 'pending';
                    const isExpanded = expandedSteps[step.id];
                    const result = stepResults[step.id];

                    return (
                        <div key={step.id} className={`transition-colors ${status === 'running' ? 'bg-blue-50/30' : ''}`}>
                            <div
                                className="flex items-start gap-3 p-3 cursor-pointer hover:bg-gray-50"
                                onClick={() => toggleExpand(step.id)}
                            >
                                {/* 状态图标 */}
                                <div className="mt-0.5 flex-shrink-0">
                                    {status === 'completed' && <CheckCircle size={18} className="text-green-500" />}
                                    {status === 'running' && <Loader2 size={18} className="text-blue-500 animate-spin" />}
                                    {status === 'failed' && <XCircle size={18} className="text-red-500" />}
                                    {status === 'pending' && <Circle size={18} className="text-gray-300" />}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between">
                                        <span className={`text-sm font-medium ${status === 'completed' ? 'text-gray-700' :
                                            status === 'running' ? 'text-blue-700' : 'text-gray-500'
                                            }`}>
                                            步骤 {index + 1}: {step.args_description || step.description}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] text-gray-400 font-mono px-1.5 py-0.5 bg-gray-100 rounded">
                                                {step.tool}
                                            </span>
                                            {isExpanded ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
                                        </div>
                                    </div>

                                    {/* 简短描述/Args */}
                                    {/* <p className="text-xs text-gray-400 mt-0.5 truncate">{JSON.stringify(step.args || {})}</p> */}
                                </div>
                            </div>

                            {/* 展开的详情/结果 */}
                            {isExpanded && (
                                <div className="px-10 pb-3 pr-4 text-xs">
                                    {status === 'running' && (
                                        <div className="text-blue-600 italic">正在执行...</div>
                                    )}
                                    {result && (
                                        <div className="mt-1 bg-gray-50 rounded p-2 text-gray-600 font-mono whitespace-pre-wrap max-h-40 overflow-y-auto border border-gray-100">
                                            {typeof result === 'string' ? result : JSON.stringify(result, null, 2)}
                                        </div>
                                    )}
                                    {status === 'failed' && (
                                        <div className="mt-1 bg-red-50 rounded p-2 text-red-600">
                                            执行失败，请检查相关工具或权限。
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
