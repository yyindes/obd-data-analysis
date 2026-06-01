/**
 * FloatingAIButton - 悬浮AI助手入口
 * 提供全局快速访问AI助手的能力，支持上下文感知
 */

import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    Bot, X, Minimize2, Maximize2, Send, Sparkles,
    MessageCircle, ChevronUp, Zap, ArrowRight, Brain
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAI } from '../../contexts/AIContext';
import { aiAPI } from '../../services/api';
import ReactMarkdown from 'react-markdown';
import ThinkingProcess from './ThinkingProcess';

const FloatingAIButton = ({ isPublic = false }) => {
    const navigate = useNavigate();
    const location = useLocation();

    // Internal Context (only used if !isPublic)
    const context = !isPublic ? useAI() : null;

    // Public State (used if isPublic)
    const [publicIsOpen, setPublicIsOpen] = useState(false);
    const [publicIsMinimized, setPublicIsMinimized] = useState(false);
    const [publicMessages, setPublicMessages] = useState([]);

    // Unified State Access
    const isFloatingOpen = isPublic ? publicIsOpen : context.isFloatingOpen;
    const setIsFloatingOpen = isPublic ? setPublicIsOpen : context.setIsFloatingOpen;
    const floatingMinimized = isPublic ? publicIsMinimized : context.floatingMinimized;
    const setFloatingMinimized = isPublic ? setPublicIsMinimized : context.setFloatingMinimized;
    const messages = isPublic ? publicMessages : context.floatingMessages;
    const setMessages = isPublic ? setPublicMessages : context.setFloatingMessages;

    // Only use context values if not public
    const prefillMessage = isPublic ? '' : context.prefillMessage;
    const clearPrefillMessage = isPublic ? () => { } : context.clearPrefillMessage;
    const getQuickActions = isPublic ? () => [] : context.getQuickActions;
    const getSystemContext = isPublic ? () => '' : context.getSystemContext;
    const pageContext = isPublic ? { module: '官网咨询' } : context.pageContext;

    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [showQuickActions, setShowQuickActions] = useState(true);
    const [conversationId, setConversationId] = useState(null);
    const [activeAgent, setActiveAgent] = useState(null);
    const [currentSteps, setCurrentSteps] = useState([]);
    const [isThinking, setIsThinking] = useState(false);

    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    // 在完整版 AI 助手页面隐藏悬浮按钮
    const isAIAssistantPage = location.pathname === '/ai-assistant';

    // 处理预填充消息
    useEffect(() => {
        if (prefillMessage) {
            setMessage(prefillMessage);
            clearPrefillMessage();
            inputRef.current?.focus();
        }
    }, [prefillMessage, clearPrefillMessage]);

    // 滚动到底部
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, currentSteps, isThinking]);

    // 发送消息
    const handleSend = async () => {
        if (!message.trim() || isLoading) return;

        const userMessage = message.trim();
        setMessage('');
        setShowQuickActions(false);
        setActiveAgent(null);
        setCurrentSteps([]);
        setIsThinking(false);

        // 添加用户消息
        setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
        setIsLoading(true);

        try {
            // Determine API Endpoint
            let response;
            if (isPublic) {
                // Public API call
                const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
                // Use fetch directly to bypass auth interceptors if necessary, or just standard fetch
                // Assuming aiAPI.chat uses axios instance which might require auth.
                // For public, we use plain fetch to /public_chat
                response = await fetch(`${API_URL}/ai/public_chat`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: userMessage, history: messages.slice(-4) })
                });
            } else {
                // ... Existing internal logic ...
                // 如果没有对话ID，先创建一个对话
                let convId = conversationId;
                if (!convId) {
                    const createRes = await aiAPI.createConversation(userMessage.substring(0, 30));
                    convId = createRes.data?.data?.id;
                    if (convId) {
                        setConversationId(convId);
                    }
                }
                const contextHint = getSystemContext();
                const enhancedMessage = `[上下文：${contextHint}]\n\n${userMessage}`;
                response = await aiAPI.chat(enhancedMessage, messages.slice(-6), { conversationId: convId });
            }

            if (!response.ok) {
                throw new Error('AI服务暂时不可用');
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let assistantMessage = '';

            // 添加AI消息占位
            setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                const lines = chunk.split('\n');

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));

                            // 处理 Agent 路由
                            if (data.type === 'agent_active') {
                                setActiveAgent(data.agent);
                                setIsThinking(true);
                                continue;
                            }

                            // 处理思考步骤
                            if (data.type === 'thought') {
                                setIsThinking(true);
                                setCurrentSteps(prev => [...prev, {
                                    step: data.reactStep,
                                    thought: data.thought,
                                    action: data.action
                                }]);
                                continue;
                            }

                            // 处理工具结果
                            if (data.type === 'toolCall') {
                                setCurrentSteps(prev => {
                                    const next = [...prev];
                                    if (next.length > 0) {
                                        next[next.length - 1].observation = data.success ? '执行成功' : '执行遇到问题';
                                    }
                                    return next;
                                });
                                continue;
                            }

                            if (data.content) {
                                setIsThinking(false);
                                assistantMessage += data.content;
                                setMessages(prev => {
                                    const newMessages = [...prev];
                                    newMessages[newMessages.length - 1] = {
                                        role: 'assistant',
                                        content: assistantMessage
                                    };
                                    return newMessages;
                                });
                            }

                            if (data.done) {
                                setIsThinking(false);
                            }
                        } catch (e) {
                            // 忽略解析错误
                        }
                    }
                }
            }
        } catch (error) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: '抱歉，AI服务暂时不可用，请稍后再试。'
            }]);
        } finally {
            setIsLoading(false);
        }
    };

    // 使用快捷指令
    const useQuickAction = (action) => {
        setMessage(action.prompt);
        inputRef.current?.focus();
    };

    // 跳转到完整AI助手 (仅内部)
    const goToFullAssistant = () => {
        setIsFloatingOpen(false);
        navigate('/ai-assistant');
    };

    // 快捷指令列表
    const quickActions = isPublic ? [
        { label: '👋 公司简介', prompt: '请介绍一下成都机动车环保技术有限公司' },
        { label: '📞 联系方式', prompt: '公司的联系电话和地址是什么？' },
        { label: '📋 检测业务', prompt: '公司主要开展哪些检测业务？' }
    ] : getQuickActions();

    // 在完整版 AI 助手页面不显示悬浮按钮
    if (isAIAssistantPage && !isPublic) {
        return null;
    }

    // Public Theme Colors
    const theme = isPublic ? {
        primary: 'from-blue-600 to-cyan-500',
        primaryHover: 'from-blue-700 to-cyan-600',
        text: 'text-blue-600',
        bg: 'bg-blue-50',
        userBg: 'bg-blue-600',
        lightBg: 'bg-white',
        icon: 'bot' // or generic icon
    } : {
        primary: 'from-violet-600 to-purple-600',
        primaryHover: 'from-violet-700 to-purple-700',
        text: 'text-purple-600',
        bg: 'bg-purple-50',
        userBg: 'bg-purple-600',
        lightBg: 'bg-white',
        icon: 'bot'
    };

    return (
        <div className="fixed bottom-6 right-6 z-[100]">
            <AnimatePresence mode="wait">
                {!isFloatingOpen ? (
                    <motion.button
                        key="fab"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setIsFloatingOpen(true)}
                        className="group relative"
                        title="智能咨询"
                    >
                        <div className="relative">
                            <div className={`absolute inset-0 bg-gradient-to-r ${theme.primary} rounded-full blur-lg opacity-50 group-hover:opacity-75 transition-opacity animate-pulse`} />
                            <div className={`relative w-14 h-14 bg-gradient-to-r ${theme.primary} rounded-full flex items-center justify-center shadow-lg`}>
                                <Bot className="w-7 h-7 text-white" />
                                <span className="absolute top-0 right-0 w-3 h-3 bg-green-400 rounded-full border-2 border-white animate-pulse" />
                            </div>
                        </div>
                    </motion.button>
                ) : floatingMinimized ? (
                    <motion.div
                        key="minimized"
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 20, opacity: 0 }}
                        className="bg-white rounded-full shadow-lg border border-gray-200 px-4 py-2 flex items-center gap-3 cursor-pointer hover:shadow-xl transition-shadow"
                        onClick={() => setFloatingMinimized(false)}
                    >
                        <Bot className={`w-5 h-5 ${theme.text}`} />
                        <span className="text-sm font-medium text-gray-600">{isPublic ? '智能咨询' : 'AI助手'}</span>
                        <Maximize2 className="w-4 h-4 text-gray-400" />
                    </motion.div>
                ) : (
                    <motion.div
                        key="panel"
                        initial={{ scale: 0.8, opacity: 0, y: 50, transformOrigin: 'bottom right' }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.8, opacity: 0, y: 50 }}
                        className="w-96 h-[550px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden"
                    >
                        {/* 头部 */}
                        <div className={`bg-gradient-to-r ${theme.primary} px-4 py-3 flex items-center justify-between`}>
                            <div className="flex items-center gap-2 text-white">
                                <Bot className="w-5 h-5" />
                                <div className="flex flex-col">
                                    <span className="font-medium text-sm leading-tight">
                                        {activeAgent ? activeAgent.name : (isPublic ? '智能客服' : 'AI 助手')}
                                    </span>
                                    {activeAgent && (
                                        <span className="text-[10px] text-white/80 opacity-90 animate-pulse">
                                            正在协作中...
                                        </span>
                                    )}
                                </div>
                                {!isPublic && !activeAgent && (
                                    <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                        {pageContext.module}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-1">
                                {!isPublic && (
                                    <button
                                        onClick={goToFullAssistant}
                                        className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                                        title="打开完整界面"
                                    >
                                        <ArrowRight className="w-4 h-4 text-white" />
                                    </button>
                                )}
                                <button
                                    onClick={() => setFloatingMinimized(true)}
                                    className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                                    title="最小化"
                                >
                                    <Minimize2 className="w-4 h-4 text-white" />
                                </button>
                                <button
                                    onClick={() => setIsFloatingOpen(false)}
                                    className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                                    title="关闭"
                                >
                                    <X className="w-4 h-4 text-white" />
                                </button>
                            </div>
                        </div>

                        {/* 消息区域 */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/30">
                            {messages.length === 0 ? (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="space-y-4"
                                >
                                    <div className="text-center py-6">
                                        <motion.div
                                            animate={{ rotate: [0, 10, -10, 0] }}
                                            transition={{ repeat: Infinity, duration: 4 }}
                                            className={`w-14 h-14 bg-white shadow-sm rounded-2xl flex items-center justify-center mx-auto mb-4 border border-gray-100`}
                                        >
                                            <Sparkles className={`w-7 h-7 ${theme.text}`} />
                                        </motion.div>
                                        <h3 className="font-semibold text-gray-800">
                                            {isPublic ? '您好！我是您的智能客服' : '你好！我是您的工作助理'}
                                        </h3>
                                        <p className="text-xs text-gray-500 mt-2 px-8 leading-relaxed">
                                            {isPublic ? '关于公司简介、业务咨询或联系方式，请随时问我。' : `我已了解您正在关注「${pageContext.module}」，有什么可以帮您的？`}
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1 mb-2">
                                            猜你想问
                                        </p>
                                        <div className="grid gap-2">
                                            {quickActions.map((action, index) => (
                                                <motion.button
                                                    key={index}
                                                    whileHover={{ x: 4 }}
                                                    onClick={() => useQuickAction(action)}
                                                    className={`group w-full text-left px-4 py-2.5 bg-white hover:${theme.bg} rounded-xl text-sm text-gray-700 border border-gray-100 shadow-sm transition-all flex items-center justify-between`}
                                                >
                                                    <span className="flex items-center gap-3">
                                                        <MessageCircle className="w-4 h-4 text-gray-300 group-hover:text-current" />
                                                        {action.label}
                                                    </span>
                                                    <ArrowRight className="w-3 h-3 text-gray-200 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                </motion.button>
                                            ))}
                                        </div>
                                    </div>
                                </motion.div>
                            ) : (
                                <>
                                    {messages.map((msg, index) => (
                                        <motion.div
                                            key={index}
                                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                        >
                                            <div
                                                className={`max-w-[90%] px-4 py-2.5 rounded-2xl shadow-sm text-sm leading-relaxed ${msg.role === 'user'
                                                    ? `bg-gradient-to-br ${theme.primary} text-white rounded-tr-sm`
                                                    : 'bg-white border border-gray-100 text-gray-800 rounded-tl-sm'
                                                    }`}
                                            >
                                                {msg.role === 'assistant' ? (
                                                    <div className="space-y-2">
                                                        {/* 仅在消息正在生成且有步骤时展示 */}
                                                        {index === messages.length - 1 && (currentSteps.length > 0 || isThinking) && (
                                                            <ThinkingProcess steps={currentSteps} isThinking={isThinking} />
                                                        )}
                                                        <ReactMarkdown
                                                            className="prose prose-sm max-w-none"
                                                            components={{
                                                                p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                                                                ul: ({ children }) => <ul className="list-disc list-inside mb-2 gap-1 flex flex-col">{children}</ul>,
                                                                li: ({ children }) => <li className="pl-1">{children}</li>,
                                                                h3: ({ children }) => <h3 className="font-bold text-gray-900 mt-3 mb-1">{children}</h3>
                                                            }}
                                                        >
                                                            {msg.content || (isThinking ? '' : '思考中...')}
                                                        </ReactMarkdown>
                                                    </div>
                                                ) : (
                                                    msg.content
                                                )}
                                            </div>
                                        </motion.div>
                                    ))}
                                    <div ref={messagesEndRef} />
                                </>
                            )}
                        </div>

                        {/* 输入区域 */}
                        <div className="p-4 bg-white border-t border-gray-100">
                            {showQuickActions && messages.length > 0 && (
                                <div className="flex gap-2 overflow-x-auto pb-3 no-scrollbar mb-2">
                                    {quickActions.map((action, index) => (
                                        <button
                                            key={index}
                                            onClick={() => useQuickAction(action)}
                                            className="whitespace-nowrap px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-full text-xs text-gray-600 transition-colors"
                                        >
                                            {action.label}
                                        </button>
                                    ))}
                                </div>
                            )}

                            <div className="flex items-center gap-2 relative">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2">
                                    <Sparkles className={`w-4 h-4 ${isLoading ? 'animate-spin text-purple-400' : 'text-gray-300'}`} />
                                </div>
                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                                    placeholder={isLoading ? "AI 正在深度思考中..." : "输入你的问题，按回车发送..."}
                                    className="flex-1 pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all placeholder:text-gray-400"
                                    disabled={isLoading}
                                />
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={handleSend}
                                    disabled={isLoading || !message.trim()}
                                    className={`w-10 h-10 bg-gradient-to-r ${theme.primary} rounded-xl flex items-center justify-center text-white shadow-md disabled:opacity-50 disabled:shadow-none transition-all flex-shrink-0`}
                                >
                                    <Send className="w-4 h-4" />
                                </motion.button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default FloatingAIButton;
