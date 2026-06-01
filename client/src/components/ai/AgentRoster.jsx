import React from 'react';
import {
    Bot, Sparkles, Edit2, Wrench, Cpu, Users, Package, Briefcase, Flag,
    ChevronRight
} from 'lucide-react';

const AgentRoster = ({ agentConfig, onSelectAgent, currentAgent }) => {
    return (
        <div className="flex flex-col h-full bg-white">
            <div className="p-4 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-600" />
                    智能体战队 (8)
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                    点击头像直接召唤专家
                </p>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {Object.entries(agentConfig).map(([key, agent]) => {
                    if (key === 'TOOL_BUILDER' || key === 'COMPLEX_PLANNER') return null; // Hide system roles

                    const Icon = agent.icon;
                    const isActive = currentAgent === key;

                    return (
                        <div
                            key={key}
                            onClick={() => onSelectAgent(key)}
                            className={`
                group relative p-3 rounded-xl border transition-all duration-200 cursor-pointer hover:shadow-md
                ${isActive
                                    ? 'bg-gradient-to-br from-indigo-50 to-white border-indigo-200 shadow-sm'
                                    : 'bg-white border-gray-100 hover:border-indigo-100 hover:bg-gray-50'
                                }
              `}
                        >
                            <div className="flex items-start gap-3">
                                <div className={`
                  p-2.5 rounded-lg shrink-0 transition-colors
                  ${isActive ? 'bg-indigo-600 text-white' : `${agent.bg} ${agent.color}`}
                `}>
                                    <Icon className="w-5 h-5" />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className={`font-medium text-sm ${isActive ? 'text-indigo-900' : 'text-gray-900'}`}>
                                            {agent.label}
                                        </span>
                                        {isActive && (
                                            <span className="flex h-2 w-2 relative">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                                                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                                        {getAgentDescription(key)}
                                    </p>
                                </div>
                            </div>

                            {/* Hover Action Hint */}
                            <div className="absolute right-3 top-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                <ChevronRight className="w-4 h-4 text-gray-300" />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// Helper for descriptions
const getAgentDescription = (role) => {
    const map = {
        GENERALIST: "全能管家，处理通用请求、闲聊与任务分发。",
        DATA_ANALYST: "精通SQL查询、数据可视化与报表分析。",
        CONTENT_WRITER: "擅长撰写周报、邮件、公文与知识库文档。",
        SYSTEM_ENGINEER: "负责系统运维、代码搜索与Bug修复。",
        HR_SPECIALIST: "管理人事档案、考勤统计与招聘流程。",
        FINANCE_ADVISOR: "监控财务预算、审核报销费用与资产。",
        PROJECT_MANAGER: "跟踪项目进度、风险预警与里程碑管理。",
        PARTY_SPECIALIST: "组织党建活动、管理党员与党费监督。"
    };
    return map[role] || "专业领域智能代理";
};

export default AgentRoster;
