import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useAI } from '../contexts/AIContext';
import { Link } from 'react-router-dom';
import {
  Bot, Send, Trash2, FileText, Calendar, MessageSquare, Paperclip, ChevronLeft, ChevronRight, X, Sparkles, AlertCircle, Zap, BookOpen, User,
  Bell, Package, Wrench, Lightbulb, UserPlus, File, Check, Edit2, Play, Pause, Square, MoreHorizontal, Cpu, WifiOff, Clock, AlertTriangle, Users, Plus, History, Briefcase, Flag, Copy, RefreshCw, Coffee
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import { aiAPI } from '../services/api';
import toast from 'react-hot-toast';
import { ToolResultCard, PlanExecutionCard } from '../components/ai';
import AgentRoster from '../components/ai/AgentRoster';
import ThinkingProcess from '../components/ai/ThinkingProcess';
import ConfirmModal from '../components/documents/ConfirmModal';
import { getUserLocation, getCachedLocation, cacheLocation, extractLocationFromMessage, initDefaultLocation } from '../services/location';

/**
 * 格式化Markdown内容，清理AI可能添加的代码块包裹
 * @param {string} content - 原始AI输出内容
 * @returns {string} 格式化后的Markdown内容
 */
const formatMarkdown = (content) => {
  if (!content) return '';

  let formatted = content;

  // 1. 移除开头的代码块标记 ```markdown 或 ```
  formatted = formatted.replace(/^```(?:markdown)?\s*/i, '');

  // 2. 移除结尾的代码块标记 ```
  formatted = formatted.replace(/```\s*$/i, '');

  // 3. 移除开头的 "markdown" 前缀
  formatted = formatted.replace(/^markdown\s*/i, '');

  // 4. 强制在Markdown标题前添加双换行
  formatted = formatted.replace(/([^\n])(#{1,6})\s*/g, '$1\n\n$2 ');

  // 5. 强制在列表项前添加换行（- 开头）
  formatted = formatted.replace(/([^\n])(\s*-\s+)/g, '$1\n$2');

  // 6. 强制在数字列表前添加换行
  formatted = formatted.replace(/([^\n])(\s*\d+\.\s+)/g, '$1\n$2');

  return formatted.trim();
};

const MODEL_NAME = 'qwen2.5:14b';

export default function AIAssistant() {
  const { user, token } = useAuth();
  const { floatingMessages, clearFloatingMessages } = useAI();

  // 对话管理状态
  const [conversations, setConversations] = useState([]);
  const [currentConversationId, setCurrentConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  // 提示词状态
  const [prompts, setPrompts] = useState([]);
  const [showPrompts, setShowPrompts] = useState(false);
  const [promptCategory, setPromptCategory] = useState('all');

  // 聊天状态
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [modelStatus, setModelStatus] = useState({ available: true, checking: false });
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [currentThinkingSteps, setCurrentThinkingSteps] = useState([]); // AI 思考步骤
  const [isThinking, setIsThinking] = useState(false); // 是否正在思考
  const [activeAgent, setActiveAgent] = useState(null); // 当前工作的 Agent 角色
  const [sidebarTab, setSidebarTab] = useState('chats'); // 'chats' | 'agents'

  // 弹窗状态
  const [confirmModal, setConfirmModal] = useState({ show: false, title: '', message: '', type: 'danger', onConfirm: () => { } });

  // 用户位置状态 - 初始化默认城市
  const [userLocation, setUserLocation] = useState(() => initDefaultLocation());

  const messagesEndRef = useRef(null);
  const abortControllerRef = useRef(null);
  const textareaRef = useRef(null);

  // Agent 角色映射配置 (图标与颜色)
  const AGENT_CONFIG = {
    GENERALIST: { icon: Bot, color: 'text-indigo-600', bg: 'bg-indigo-100', label: '全能助手' },
    DATA_ANALYST: { icon: Sparkles, color: 'text-blue-600', bg: 'bg-blue-100', label: '数据分析师' },
    CONTENT_WRITER: { icon: Edit2, color: 'text-emerald-600', bg: 'bg-emerald-100', label: '内容创作专家' },
    SYSTEM_ENGINEER: { icon: Wrench, color: 'text-orange-600', bg: 'bg-orange-100', label: '系统工程师' },
    TOOL_BUILDER: { icon: Cpu, color: 'text-purple-600', bg: 'bg-purple-100', label: '工具架构师' },
    HR_SPECIALIST: { icon: Users, color: 'text-pink-600', bg: 'bg-pink-100', label: '人事专员' },
    FINANCE_ADVISOR: { icon: Package, color: 'text-yellow-600', bg: 'bg-yellow-100', label: '财务顾问' },
    PROJECT_MANAGER: { icon: Briefcase, color: 'text-indigo-600', bg: 'bg-indigo-100', label: '项目经理' },
    PARTY_SPECIALIST: { icon: Flag, color: 'text-red-600', bg: 'bg-red-100', label: '党建专员' },
    DAILY_ASSISTANT: { icon: Coffee, color: 'text-orange-500', bg: 'bg-orange-100', label: '生活助理' }
  };

  // 加载对话列表
  const loadConversations = async () => {
    try {
      const res = await aiAPI.getConversations();
      console.log('Loaded conversations:', res.data?.data);
      const list = res.data?.data || [];
      setConversations(list);
      // Temporary Debug Toast
      // toast.success(`加载了 ${list.length} 条历史对话`, { id: 'debug-conv-load' });
    } catch (e) {
      console.error('Load conversations error:', e);
      toast.error(`加载失败: ${e.message}`);
    }
  };


  // 加载提示词模板
  const loadPrompts = async () => {
    try {
      const res = await aiAPI.getPrompts();
      setPrompts(res.data?.data || []);
    } catch (e) {
      console.error('Load prompts error:', e);
    }
  };

  // 初始化
  useEffect(() => {
    loadConversations();
    loadPrompts();
    checkModelStatus();

    // 如果有从精简版带过来的聊天记录，加载它们
    if (floatingMessages && floatingMessages.length > 0) {
      setMessages(floatingMessages.map(m => ({ ...m, timestamp: m.timestamp || Date.now() })));
      // 清除精简版的聊天记录，避免重复加载
      clearFloatingMessages();
    }

    const interval = setInterval(checkModelStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  // 检查模型状态
  const checkModelStatus = async () => {
    try {
      const res = await aiAPI.health();
      setModelStatus({ available: res.data?.ollama === 'connected', checking: false });
    } catch (e) {
      setModelStatus({ available: false, checking: false });
    }
  };

  // 创建新对话
  const createNewConversation = async () => {
    try {
      const res = await aiAPI.createConversation('新对话');
      const newConv = res.data?.data;
      if (newConv) {
        setConversations(prev => [newConv, ...prev]);
        setCurrentConversationId(newConv.id);
        setMessages([]); // 使用空数组，让空状态卡片 UI 显示
      }
    } catch (e) {
      toast.error('创建对话失败');
    }
  };

  // 欢迎消息
  const getWelcomeMessage = () => ({
    role: 'assistant',
    content: `你好，${user?.real_name || user?.username || '用户'}！我是 AI 智能助手。

      ## 📋 办公协作
      - 📅 查看和创建日程安排
      - ✅ 管理任务（查询、创建、更新状态）
      - 📢 获取最新公告通知
      - ✉️ 生成邮件草稿

      ## 📊 数据分析
      - 📈 项目统计与进度分析
      - 💰 财务概览与预算执行
      - 👥 人事分析与员工统计
      - 🔍 系统数据概览

      ## 📑 知识库分析
      - 📄 搜索和查询知识库
      - 📊 周报深度分析
      - 📈 多期数据趋势对比
      - ⚠️ 异常检测与预警

      ## 🤖 智能助手
      - 📝 自动生成工作周报
      - 💡 智能工作建议
      - 📋 任务智能分解

      请告诉我需要什么帮助？`,
    timestamp: Date.now()
  });

  // 加载对话详情
  const loadConversation = async (id) => {
    try {
      const res = await aiAPI.getConversation(id);
      const data = res.data?.data;
      if (data) {
        setCurrentConversationId(id);
        if (data.messages?.length > 0) {
          setMessages(data.messages.map(m => ({ ...m, timestamp: new Date(m.created_at).getTime() })));
        } else {
          setMessages([]); // 使用空数组，让空状态卡片 UI 显示
        }
      }
    } catch (e) {
      toast.error('加载对话失败');
    }
  };

  // 删除对话
  const deleteConversation = async (id) => {
    setConfirmModal({
      show: true,
      title: '删除对话',
      message: '确定要删除这个对话吗？',
      confirmText: '删除',
      type: 'danger',
      onConfirm: async () => {
        try {
          await aiAPI.deleteConversation(id);
          setConversations(conversations.filter(c => c.id !== id));
          if (currentConversationId === id) {
            setCurrentConversationId(null);
            setMessages([]);
          }
          toast.success('删除成功');
          setConfirmModal(prev => ({ ...prev, show: false }));
        } catch (e) {
          console.error('Delete conversation error:', e);
          toast.error('删除失败');
        }
      }
    });
  };

  // 清空所有对话
  const deleteAllConversations = async () => {
    setConfirmModal({
      show: true,
      title: '清空所有对话',
      message: '确定要清空所有历史对话吗？此操作不可恢复！',
      confirmText: '全部清空',
      type: 'danger',
      count: conversations.length,
      onConfirm: async () => {
        try {
          await aiAPI.deleteAllConversations();
          setConversations([]);
          setCurrentConversationId(null);
          setMessages([]);
          toast.success('所有历史对话已清空');
          setConfirmModal(prev => ({ ...prev, show: false }));
        } catch (e) {
          console.error('Delete all conversations error:', e);
          toast.error('清空失败');
        }
      }
    });
  };

  // 重命名对话
  const renameConversation = async (id) => {
    if (!editTitle.trim()) return;
    try {
      await aiAPI.updateConversation(id, editTitle);
      setConversations(prev => prev.map(c => c.id === id ? { ...c, title: editTitle } : c));
      setEditingId(null);
      toast.success('已重命名');
    } catch (e) {
      toast.error('重命名失败');
    }
  };

  // 滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 发送消息
  const handleSend = async (retryMessage = null) => {
    let messageToSend = retryMessage || (input || '').trim();
    if (!messageToSend || loading) return;

    // 智能位置检测
    const extractedCity = extractLocationFromMessage(messageToSend);
    if (extractedCity) {
      // 用户提到了位置，缓存起来
      cacheLocation(extractedCity);
      setUserLocation(extractedCity);
      console.log('📍 Location extracted from message:', extractedCity);
    }

    // 检测是否是天气相关查询但没有指定城市
    const isWeatherQuery = /天气|气温|下雨|穿什么|出门/.test(messageToSend);
    const hasCity = /[\u4e00-\u9fa5]{2,}(?:市|区|县|镇)?的?天气/.test(messageToSend) || extractedCity;

    let locationContext = userLocation;
    if (isWeatherQuery && !hasCity && !userLocation) {
      // 没有缓存位置，尝试获取
      try {
        const location = await getUserLocation();
        if (location?.city) {
          locationContext = location.city;
          setUserLocation(location.city);
          toast.success(`📍 已定位到: ${location.city}`, { duration: 2000 });
        }
      } catch (e) {
        console.warn('Location detection failed:', e);
      }
    }

    // 如果没有当前对话，先创建一个
    let convId = currentConversationId;
    if (!convId) {
      try {
        const res = await aiAPI.createConversation('新对话');
        const newConv = res.data?.data;
        if (newConv) {
          convId = newConv.id;
          setConversations(prev => [newConv, ...prev]);
          setCurrentConversationId(convId);
        }
      } catch (e) {
        toast.error('创建对话失败');
        return;
      }
    }

    if (!retryMessage) {
      setInput('');
      setMessages(prev => [...prev, { role: 'user', content: messageToSend, timestamp: Date.now() }]);
    }
    setLoading(true);
    setIsStreaming(true);

    abortControllerRef.current = new AbortController();

    try {
      const history = messages.filter(m => m.role !== 'system').slice(-10);

      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          message: messageToSend,
          history,
          conversationId: convId, // 使用本地变量而非 state（因为 setState 是异步的）
          mode: activeAgent?.code,
          userLocation: locationContext // 传递用户位置
        }),
        signal: abortControllerRef.current.signal
      });

      if (!response.ok) throw new Error('AI 服务请求失败');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = '';
      let currentToolCall = null;

      setMessages(prev => [...prev, { role: 'assistant', content: '', timestamp: Date.now() }]);
      setLoading(false);

      // Phase 6: 重置状态
      setActiveAgent(null);

      let stopStream = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n').filter(line => line.startsWith('data: '));

        for (const line of lines) {
          try {
            const data = JSON.parse(line.slice(6));

            // Phase 6: 处理 Agent 身份广播
            if (data.type === 'agent_active') {
              console.log('Active Agent:', data.agent);
              setActiveAgent(data.agent);
              // Toast removed - header icon now shows active agent dynamically
              continue;
            }

            // 处理 Plan 更新 (Phase 1)
            // Note: orchestrator emits { type: 'plan_update', ...event } but ...event has type 'plan_start' etc which overrides.
            if (['plan_start', 'step_start', 'step_complete', 'step_fail', 'plan_complete'].includes(data.type)) {
              setMessages(prev => {
                const newMessages = [...prev];
                const lastIdx = newMessages.length - 1;
                if (lastIdx < 0) return newMessages;

                const currentMsg = { ...newMessages[lastIdx] };
                const planState = currentMsg.planState ? { ...currentMsg.planState } : {
                  plan: [],
                  stepStatus: {},
                  stepResults: {},
                  activeStepId: null
                };

                if (data.type === 'plan_start') {
                  planState.plan = data.plan || [];
                }

                if (data.type === 'step_start') {
                  planState.activeStepId = data.stepId;
                  planState.stepStatus = { ...planState.stepStatus, [data.stepId]: 'running' };
                }

                if (data.type === 'step_complete') {
                  planState.stepStatus = { ...planState.stepStatus, [data.stepId]: 'completed' };
                  planState.stepResults = { ...planState.stepResults, [data.stepId]: data.result };
                  if (planState.activeStepId === data.stepId) planState.activeStepId = null;
                }

                if (data.type === 'step_fail') {
                  planState.stepStatus = { ...planState.stepStatus, [data.stepId]: 'failed' };
                  planState.stepResults = { ...planState.stepResults, [data.stepId]: data.error };
                }

                currentMsg.planState = planState;
                /* 
                  Make sure we keep 'role' and other props.
                  Also, if content is empty (just started plan), keep it empty.
                  If the message was just created placeholder, this updates it.
                */
                newMessages[lastIdx] = currentMsg;
                return newMessages;
              });
              continue;
            }

            // 处理 ReAct 思考步骤
            if (data.reactStep !== undefined && data.thought) {
              setIsThinking(true);

              // 直接在消息中累积思考步骤
              setMessages(prev => {
                const newMessages = [...prev];
                if (newMessages.length > 0 && newMessages[newMessages.length - 1].role === 'assistant') {
                  const currentSteps = newMessages[newMessages.length - 1].thinkingSteps || [];
                  const existingIndex = currentSteps.findIndex(s => s.step === data.reactStep);
                  const stepData = {
                    step: data.reactStep,
                    thought: data.thought,
                    action: data.action || null
                  };

                  let updatedSteps;
                  if (existingIndex >= 0) {
                    updatedSteps = [...currentSteps];
                    updatedSteps[existingIndex] = stepData;
                  } else {
                    updatedSteps = [...currentSteps, stepData];
                  }

                  newMessages[newMessages.length - 1] = {
                    ...newMessages[newMessages.length - 1],
                    thinkingSteps: updatedSteps,
                    isThinking: true
                  };
                }
                return newMessages;
              });
            }

            if (data.toolCall) {
              currentToolCall = data.toolCall;
              setMessages(prev => {
                const newMessages = [...prev];
                const currentMsg = newMessages[newMessages.length - 1] || {};
                newMessages[newMessages.length - 1] = {
                  ...currentMsg,
                  role: 'assistant',
                  content: '',
                  toolCall: currentToolCall,
                  timestamp: Date.now()
                };
                return newMessages;
              });
            }

            // 处理RAG来源信息
            if (data.ragSources) {
              setMessages(prev => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1] = {
                  ...newMessages[newMessages.length - 1],
                  ragSources: data.ragSources
                };
                return newMessages;
              });
            }

            if (data.content) {
              setIsThinking(false); // 开始输出内容，停止思考状态
              assistantMessage += data.content;
              setMessages(prev => {
                const newMessages = [...prev];
                const currentMsg = newMessages[newMessages.length - 1] || {};
                newMessages[newMessages.length - 1] = {
                  ...currentMsg,
                  role: 'assistant',
                  content: assistantMessage,
                  toolCall: currentToolCall,
                  timestamp: Date.now()
                };
                return newMessages;
              });
            }

            // 处理完成信号
            if (data.done) {
              setIsThinking(false);
              // 更新完成状态，保留已有的 thinkingSteps
              setMessages(prev => {
                const newMessages = [...prev];
                if (newMessages.length > 0 && newMessages[newMessages.length - 1].role === 'assistant') {
                  newMessages[newMessages.length - 1] = {
                    ...newMessages[newMessages.length - 1],
                    isThinking: false,
                    reactMode: data.reactMode,
                    stepsUsed: data.stepsUsed
                  };
                }
                return newMessages;
              });
              setCurrentThinkingSteps([]); // 重置思考步骤

              // 显式停止流读取
              stopStream = true;
              break;
            }

            if (data.error) throw new Error(data.error);
          } catch (e) {
            if (e.message !== 'Unexpected end of JSON input') console.error('Parse error:', e);
          }
        }
        if (stopStream) break;
      }

      // 保存消息已移至后端处理
      // await aiAPI.saveMessages(convId, newMsgs);
      loadConversations(); // 刷新列表（更新标题）

    } catch (error) {
      if (error.name === 'AbortError') {
        setMessages(prev => {
          const newMessages = [...prev];
          if (newMessages[newMessages.length - 1]?.role === 'assistant') {
            newMessages[newMessages.length - 1].content += '\n\n*[已停止生成]*';
          }
          return newMessages;
        });
      } else {
        console.error('AI Chat Error:', error);
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `抱歉，AI 服务暂时不可用。\n\n**错误信息**: ${error.message}`,
          timestamp: Date.now(),
          isError: true
        }]);
        // 错误已在消息中显示，移除调试用的弹窗
        console.error('AI Chat Error Trace:', error);
      }
      setLoading(false);
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  // 停止生成
  const stopGeneration = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
  };

  // 复制消息
  const copyMessage = useCallback((content, index) => {
    navigator.clipboard.writeText(content);
    setCopiedIndex(index);
    toast.success('已复制到剪贴板');
    setTimeout(() => setCopiedIndex(null), 2000);
  }, []);

  // 重新生成
  const regenerate = useCallback(() => {
    const lastUserMessage = [...messages].reverse().find(m => m.role === 'user');
    if (lastUserMessage) {
      setMessages(prev => {
        const newMessages = [...prev];
        if (newMessages[newMessages.length - 1]?.role === 'assistant') newMessages.pop();
        return newMessages;
      });
      handleSend(lastUserMessage.content);
    }
  }, [messages]);

  // 键盘事件
  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    // Esc 停止生成
    if (e.key === 'Escape' && isStreaming) {
      stopGeneration();
    }
  };

  // 自动调整输入框高度
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 128) + 'px';
    }
  }, [input]);

  // 使用提示词
  const usePrompt = (prompt) => {
    setInput(prompt);
    setShowPrompts(false);
    textareaRef.current?.focus();
  };

  // 格式化时间
  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  // 获取提示词分类
  const promptCategories = [...new Set(prompts.map(p => p.category))];
  const filteredPrompts = promptCategory === 'all' ? prompts : prompts.filter(p => p.category === promptCategory);

  return (
    <div className="flex h-[calc(100vh-120px)] gap-0 relative">
      {/* 移动端侧边栏遮罩 */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      {/* 侧边栏 - 移动端改为固定定位抽屉式 */}
      <div className={`
        ${sidebarOpen ? 'w-80 translate-x-0' : 'w-0 -translate-x-full md:translate-x-0'} 
        transition-all duration-300 overflow-hidden flex-shrink-0 bg-white border-r border-gray-200 flex flex-col
        fixed md:relative inset-y-0 left-0 z-50 md:z-auto
      `}>
        {/* Header & Tabs */}
        <div className="p-4 border-b border-gray-200 bg-gray-50/50">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent flex items-center gap-2">
              <Bot className="w-6 h-6 text-indigo-600" />
              AI 智能助手
            </h2>
            <div className="flex gap-1">
              <button
                onClick={deleteAllConversations}
                className="p-2 rounded-full hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                title="清空所有对话"
              >
                <Trash2 className="w-5 h-5" />
              </button>
              <button
                onClick={() => createNewConversation()}
                className="p-2 rounded-full hover:bg-gray-200 text-gray-600 transition-colors"
                title="新建对话"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex p-1 bg-gray-200 rounded-lg">
            <button
              onClick={() => setSidebarTab('chats')}
              className={`
                flex-1 flex items-center justify-center gap-2 py-1.5 text-sm font-medium rounded-md transition-all
                ${sidebarTab === 'chats' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'}
              `}
            >
              <MessageSquare className="w-4 h-4" />
              历史对话
            </button>
            <button
              onClick={() => setSidebarTab('agents')}
              className={`
                flex-1 flex items-center justify-center gap-2 py-1.5 text-sm font-medium rounded-md transition-all
                ${sidebarTab === 'agents' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'}
              `}
            >
              <Users className="w-4 h-4" />
              智能体战队
            </button>
          </div>
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-y-auto">
          {sidebarTab === 'chats' ? (
            <div className="p-3 space-y-2">
              {conversations.map(conv => (
                <div
                  key={conv.id}
                  onClick={() => loadConversation(conv.id)}
                  className={`
                    group p-3 rounded-xl cursor-pointer border transition-all duration-200
                    ${currentConversationId === conv.id
                      ? 'bg-indigo-50 border-indigo-200 shadow-sm'
                      : 'bg-white border-transparent hover:bg-gray-50 border-gray-100 hover:border-gray-200'
                    }
                  `}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-medium text-sm truncate ${currentConversationId === conv.id ? 'text-indigo-900' : 'text-gray-900'}`}>
                      {editingId === conv.id ? (
                        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && renameConversation(conv.id)}
                            autoFocus
                            className="w-full bg-white border border-indigo-300 rounded px-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            onClick={(e) => e.stopPropagation()}
                          />
                          <button onClick={() => renameConversation(conv.id)} className="text-green-600 p-1"><Check size={14} /></button>
                          <button onClick={() => setEditingId(null)} className="text-gray-400 p-1"><X size={14} /></button>
                        </div>
                      ) : (
                        conv.title || '新对话'
                      )}
                    </span>
                    {conv.updated_at && (
                      <span className="text-[10px] text-gray-400">
                        {new Date(conv.updated_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 line-clamp-1">
                    {conv.last_message || '开始一个新的对话...'}
                  </p>

                  {/* Actions (Only visible on hover or active) */}
                  <div className={`mt-2 flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity ${currentConversationId === conv.id ? 'opacity-100' : ''}`}>
                    <button
                      onClick={(e) => { e.stopPropagation(); setEditingId(conv.id); setEditTitle(conv.title); }}
                      className="p-1 rounded hover:bg-white text-gray-400 hover:text-indigo-600 transition-colors"
                      title="重命名"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id); }}
                      className="p-1 rounded hover:bg-white text-gray-400 hover:text-red-600 transition-colors"
                      title="删除"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}

              {conversations.length === 0 && (
                <div className="text-center py-10 text-gray-400">
                  <MessageSquare className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">暂无历史对话</p>
                  <button
                    onClick={createNewConversation}
                    className="mt-4 text-xs text-indigo-600 font-medium hover:underline"
                  >
                    开始新对话
                  </button>
                </div>
              )}
            </div>
          ) : (
            <AgentRoster
              agentConfig={AGENT_CONFIG}
              currentAgent={activeAgent}
              onSelectAgent={(agentKey) => {
                const config = AGENT_CONFIG[agentKey];
                setActiveAgent({ code: agentKey, ...config });
                toast.success(`已选定专家: ${config.label}`, { icon: config.icon ? '👋' : '🤖' });
                // Optional: Don't auto-set input, just switch context
                // setInput(`@${config.label} `); 
                if (window.innerWidth < 768) setSidebarOpen(false);
              }}
            />
          )}

          {/* 底部操作 */}
          {sidebarTab === 'chats' && (
            <div className="p-3 border-t border-gray-100 mt-auto">
              <button
                onClick={() => setShowPrompts(true)}
                className="w-full flex items-center gap-2 px-3 py-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors text-xs"
              >
                <Lightbulb size={14} />
                提示词模板
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 主聊天区域 */}
      <div className="flex-1 flex flex-col min-w-0 bg-white rounded-r-2xl shadow-sm border border-gray-200 overflow-hidden relative">
        {/* 简洁头部 */}
        <div className="flex items-center justify-between px-4 py-3 border-b bg-gradient-to-r from-slate-50 via-white to-slate-50 relative z-20">

          {/* Active Agent Banner removed - header icon now shows agent dynamically */}

          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-indigo-50 rounded-lg transition-colors text-gray-500 hover:text-indigo-600"
            >
              {sidebarOpen ? <ChevronLeft size={18} /> : <MessageSquare size={18} />}
            </button>
            <div className="flex items-center gap-2">
              {/* Dynamic Agent Icon */}
              {(() => {
                const agentCode = activeAgent?.code || 'GENERALIST';
                const config = AGENT_CONFIG[agentCode] || AGENT_CONFIG.GENERALIST;
                const AgentIcon = config.icon || Bot;
                return (
                  <div className={`w-8 h-8 ${config.bg} rounded-lg flex items-center justify-center shadow-md transition-all duration-300`}>
                    <AgentIcon size={18} className={config.color} />
                  </div>
                );
              })()}
              <div>
                <h1 className="text-sm font-semibold text-gray-800">
                  {activeAgent ? (AGENT_CONFIG[activeAgent.code]?.label || activeAgent.name || 'AI 智能助手') : 'AI 智能助手'}
                </h1>
                <div className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${modelStatus.available ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></span>
                  <span className="text-[10px] text-gray-500">{modelStatus.available ? '在线' : '离线'}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {currentConversationId && (
              <button
                onClick={() => { setCurrentConversationId(null); setMessages([]); }}
                className="flex items-center gap-1 px-3 py-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors text-xs font-medium"
              >
                <Plus size={14} />
                新对话
              </button>
            )}
          </div>
        </div>

        {/* 对话区域 */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {/* 消息列表 */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gradient-to-b from-slate-50 via-white to-white">
            {messages.length === 0 ? (
              /* 空状态 - 快捷操作 */
              <div className="flex flex-col items-center justify-center h-full py-12">
                <div className="relative mb-6">
                  <div className="w-20 h-20 bg-gradient-to-br from-indigo-100 via-purple-100 to-pink-100 rounded-3xl flex items-center justify-center">
                    <Bot size={40} className="text-indigo-600" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center border-2 border-white">
                    <Zap size={12} className="text-white" />
                  </div>
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-1">你好，{user?.real_name || user?.username || '用户'}！</h2>
                <p className="text-gray-500 mb-6 text-center text-sm">我是你的 AI 工作助手，可以帮你处理各种办公事务</p>

                {/* 主要功能区 */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 w-full max-w-3xl mb-4">
                  <button onClick={() => usePrompt('查看我今天的工作安排')} className="flex items-center gap-3 p-4 bg-gradient-to-br from-blue-50 to-blue-100/50 hover:from-blue-100 hover:to-blue-100 rounded-2xl text-left transition-all group border border-blue-100">
                    <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Calendar className="text-white" size={20} />
                    </div>
                    <div>
                      <span className="text-sm font-semibold text-gray-800">今日安排</span>
                      <p className="text-xs text-gray-500">日程与待办</p>
                    </div>
                  </button>
                  <button onClick={() => usePrompt('帮我生成本周工作周报')} className="flex items-center gap-3 p-4 bg-gradient-to-br from-green-50 to-green-100/50 hover:from-green-100 hover:to-green-100 rounded-2xl text-left transition-all group border border-green-100">
                    <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <FileText className="text-white" size={20} />
                    </div>
                    <div>
                      <span className="text-sm font-semibold text-gray-800">生成周报</span>
                      <p className="text-xs text-gray-500">自动汇总</p>
                    </div>
                  </button>
                  <button onClick={() => usePrompt('查看项目统计数据')} className="flex items-center gap-3 p-4 bg-gradient-to-br from-purple-50 to-purple-100/50 hover:from-purple-100 hover:to-purple-100 rounded-2xl text-left transition-all group border border-purple-100">
                    <div className="w-10 h-10 bg-purple-500 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Sparkles className="text-white" size={20} />
                    </div>
                    <div>
                      <span className="text-sm font-semibold text-gray-800">数据分析</span>
                      <p className="text-xs text-gray-500">项目/财务</p>
                    </div>
                  </button>
                  <button onClick={() => usePrompt('深度分析最新周报')} className="flex items-center gap-3 p-4 bg-gradient-to-br from-orange-50 to-orange-100/50 hover:from-orange-100 hover:to-orange-100 rounded-2xl text-left transition-all group border border-orange-100">
                    <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <BookOpen className="text-white" size={20} />
                    </div>
                    <div>
                      <span className="text-sm font-semibold text-gray-800">周报分析</span>
                      <p className="text-xs text-gray-500">深度洞察</p>
                    </div>
                  </button>
                </div>

                {/* 更多快捷操作 */}
                <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
                  <button onClick={() => usePrompt('查看最新公告通知')} className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-600 rounded-lg text-xs border border-gray-200 transition-colors">
                    <Bell size={12} />公告通知
                  </button>
                  <button onClick={() => usePrompt('查看财务概览')} className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-600 rounded-lg text-xs border border-gray-200 transition-colors">
                    <Package size={12} />财务概览
                  </button>
                  <button onClick={() => usePrompt('查看人事分析')} className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-600 rounded-lg text-xs border border-gray-200 transition-colors">
                    <Users size={12} />人事分析
                  </button>
                  <button onClick={() => usePrompt('给我一些工作建议')} className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-600 rounded-lg text-xs border border-gray-200 transition-colors">
                    <Lightbulb size={12} />工作建议
                  </button>
                  <button onClick={() => usePrompt('搜索知识库文档')} className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-600 rounded-lg text-xs border border-gray-200 transition-colors">
                    <FileText size={12} />知识库
                  </button>
                  <button onClick={() => usePrompt('查看设备统计')} className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-600 rounded-lg text-xs border border-gray-200 transition-colors">
                    <Wrench size={12} />设备管理
                  </button>
                </div>

                <button
                  onClick={() => setShowPrompts(true)}
                  className="mt-6 flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700"
                >
                  <Lightbulb size={16} />
                  查看更多提示词模板
                </button>
              </div>
            ) : (
              /* 消息列表 */
              messages.map((msg, index) => (
                <div key={index} className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center shadow-sm ${msg.role === 'user' ? 'bg-gradient-to-br from-indigo-500 to-purple-600' : 'bg-gradient-to-br from-slate-100 to-slate-200 border border-slate-200'
                    }`}>
                    {msg.role === 'user' ? (
                      <span className="text-white font-semibold text-xs">{user?.real_name?.[0] || user?.username?.[0]?.toUpperCase() || 'U'}</span>
                    ) : (
                      <Bot size={16} className="text-slate-600" />
                    )}
                  </div>
                  <div className={`max-w-[90%] md:max-w-[80%] rounded-2xl px-4 py-3 ${msg.role === 'user'
                    ? 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-200/50'
                    : msg.isError ? 'bg-red-50 border border-red-200' : 'bg-white border border-gray-100 shadow-sm'
                    }`}>
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed break-words">{msg.content}</p>
                    ) : (
                      <>
                        {/* Phase 1: 任务执行计划卡片 */}
                        {msg.planState && (
                          <PlanExecutionCard
                            plan={msg.planState.plan}
                            activeStepId={msg.planState.activeStepId}
                            stepStatus={msg.planState.stepStatus}
                            stepResults={msg.planState.stepResults}
                          />
                        )}

                        {/* AI 思考过程展示 */}
                        {msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                          <ThinkingProcess
                            steps={msg.thinkingSteps}
                            isThinking={msg.isThinking || false}
                          />
                        )}
                        {msg.toolCall && <ToolResultCard toolCall={msg.toolCall} />}
                        {/* RAG来源提示 */}
                        {msg.ragSources && msg.ragSources.length > 0 && (
                          <div className="mb-2 p-2 bg-indigo-50 rounded-lg border border-indigo-100">
                            <div className="flex items-center gap-1 text-xs text-indigo-600 mb-1">
                              <BookOpen size={12} />
                              <span className="font-medium">参考知识库</span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {msg.ragSources.map((src, i) => (
                                <Link key={i} to={`/documents/${src.doc_id}`}
                                  className="text-xs px-2 py-0.5 bg-white rounded border border-indigo-200 text-indigo-700 hover:bg-indigo-100 transition-colors">
                                  {src.title}
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                        {msg.content && (
                          <div className="text-sm text-gray-700 leading-relaxed overflow-hidden">
                            <ReactMarkdown
                              remarkPlugins={[remarkBreaks]}
                              components={{
                                h1: ({ children }) => <h1 className="text-xl font-bold text-gray-900 mt-4 mb-3">{children}</h1>,
                                h2: ({ children }) => <h2 className="text-lg font-bold text-gray-800 mt-4 mb-2">{children}</h2>,
                                h3: ({ children }) => <h3 className="text-base font-semibold text-gray-800 mt-3 mb-2">{children}</h3>,
                                p: ({ children }) => <p className="mb-2 leading-relaxed break-words">{children}</p>,
                                ul: ({ children }) => <ul className="list-disc pl-5 mb-3 space-y-1">{children}</ul>,
                                ol: ({ children }) => <ol className="list-decimal pl-5 mb-3 space-y-1">{children}</ol>,
                                li: ({ children }) => <li className="text-gray-700">{children}</li>,
                                strong: ({ children }) => <strong className="font-semibold text-gray-900">{children}</strong>,
                                code: ({ node, inline, className, children, ...props }) => {
                                  const match = /language-(\w+)/.exec(className || '');
                                  return !inline ? (
                                    <div className="relative my-3 rounded-lg overflow-hidden bg-slate-900">
                                      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-800 text-xs text-slate-400">
                                        <span>{match?.[1] || 'code'}</span>
                                      </div>
                                      <div className="overflow-x-auto w-full">
                                        <pre className="p-3 text-sm font-mono text-slate-50 min-w-full">
                                          <code className={className} {...props}>
                                            {children}
                                          </code>
                                        </pre>
                                      </div>
                                    </div>
                                  ) : (
                                    <code className={`${className} bg-gray-100 px-1.5 py-0.5 rounded text-sm font-mono text-pink-600 break-words`} {...props}>
                                      {children}
                                    </code>
                                  );
                                },
                                pre: ({ children }) => <>{children}</>, // Let code component handle pre
                                table: ({ children }) => (
                                  <div className="overflow-x-auto my-4 border border-gray-200 rounded-lg">
                                    <table className="min-w-full divide-y divide-gray-200 text-sm">
                                      {children}
                                    </table>
                                  </div>
                                ),
                                th: ({ children }) => <th className="bg-gray-50 px-3 py-2 text-left font-medium text-gray-600">{children}</th>,
                                td: ({ children }) => <td className="px-3 py-2 border-t border-gray-100">{children}</td>,
                                blockquote: ({ children }) => <blockquote className="border-l-4 border-indigo-200 pl-4 py-1 my-3 bg-indigo-50/50 rounded-r text-gray-600 italic">{children}</blockquote>
                              }}
                            >
                              {formatMarkdown(msg.content)}
                            </ReactMarkdown>
                          </div>
                        )}
                        {(msg.content || msg.toolCall) && (
                          <div className="flex items-center gap-1 mt-3 pt-2 border-t border-gray-100">
                            {msg.content && (
                              <button onClick={() => copyMessage(msg.content, index)} className="flex items-center gap-1 px-2 py-1 text-[10px] text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                                {copiedIndex === index ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
                                {copiedIndex === index ? '已复制' : '复制'}
                              </button>
                            )}
                            {index === messages.length - 1 && !isStreaming && (
                              <button onClick={regenerate} className="flex items-center gap-1 px-2 py-1 text-[10px] text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                                <RefreshCw size={10} />重新生成
                              </button>
                            )}
                            <span className="ml-auto text-[10px] text-gray-300">{formatTime(msg.timestamp)}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-100 to-slate-200 border border-slate-200 flex items-center justify-center shadow-sm">
                  <Bot size={16} className="text-slate-600" />
                </div>
                <div className="bg-white border border-gray-100 rounded-2xl px-4 py-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                    <span className="text-xs text-gray-400">思考中...</span>
                  </div>
                </div>
              </div>
            )}

            {isStreaming && (
              <div className="flex justify-center">
                <button onClick={stopGeneration} className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl text-sm font-medium">
                  <Square size={14} className="fill-current" />停止生成
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* 输入区域 - 优化设计 */}
          <div className="p-4 border-t border-gray-100/50 bg-gradient-to-r from-slate-50 via-white to-slate-50">
            {/* 快捷提示词条 */}
            <div className="flex gap-2 mb-3 overflow-x-auto pb-1 scrollbar-hide">
              <button
                onClick={() => setInput('查看我今天的工作安排')}
                className="flex-shrink-0 px-3 py-1.5 bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 text-indigo-600 text-xs rounded-full border border-indigo-100 transition-all hover:shadow-sm"
              >
                📅 今日安排
              </button>
              <button
                onClick={() => setInput('帮我生成本周工作周报')}
                className="flex-shrink-0 px-3 py-1.5 bg-gradient-to-r from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100 text-emerald-600 text-xs rounded-full border border-emerald-100 transition-all hover:shadow-sm"
              >
                📝 生成周报
              </button>
              <button
                onClick={() => setInput('分析最新周报的关键数据')}
                className="flex-shrink-0 px-3 py-1.5 bg-gradient-to-r from-purple-50 to-violet-50 hover:from-purple-100 hover:to-violet-100 text-violet-600 text-xs rounded-full border border-violet-100 transition-all hover:shadow-sm"
              >
                📊 周报分析
              </button>
              <button
                onClick={() => setInput('查看待办任务清单')}
                className="flex-shrink-0 px-3 py-1.5 bg-gradient-to-r from-orange-50 to-amber-50 hover:from-orange-100 hover:to-amber-100 text-amber-600 text-xs rounded-full border border-amber-100 transition-all hover:shadow-sm"
              >
                ✅ 待办任务
              </button>
              <button
                onClick={() => setShowPrompts(true)}
                className="flex-shrink-0 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-500 text-xs rounded-full border border-gray-200 transition-all hover:shadow-sm flex items-center gap-1"
              >
                <Lightbulb size={12} />
                更多模板
              </button>
            </div>

            {/* 输入框容器 */}
            <div className="relative group">
              {/* 发光效果背景 */}
              <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-2xl opacity-0 group-focus-within:opacity-20 blur transition-opacity duration-300" />

              <div className="relative flex items-end gap-3 bg-white rounded-2xl border border-gray-200 group-focus-within:border-indigo-300 group-focus-within:shadow-lg group-focus-within:shadow-indigo-100 transition-all duration-200 p-2">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="输入你的问题，我来帮你解答..."
                  rows={1}
                  disabled={isStreaming}
                  className="flex-1 resize-none px-3 py-2.5 bg-transparent border-0 focus:ring-0 focus:outline-none transition-all max-h-32 disabled:text-gray-400 text-sm text-gray-700 placeholder:text-gray-400"
                  style={{ minHeight: '44px' }}
                />

                {/* 按钮组 */}
                <div className="flex items-center gap-2 pb-1">
                  {isStreaming ? (
                    <button
                      onClick={stopGeneration}
                      className="w-10 h-10 bg-gradient-to-r from-red-500 to-rose-500 text-white rounded-xl hover:shadow-lg hover:shadow-red-200 flex items-center justify-center transition-all duration-200 active:scale-95"
                    >
                      <Square size={16} className="fill-current" />
                    </button>
                  ) : (
                    <button
                      onClick={() => handleSend()}
                      disabled={!(input || '').trim() || loading}
                      className="w-10 h-10 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 text-white rounded-xl hover:shadow-lg hover:shadow-indigo-200 disabled:opacity-40 disabled:hover:shadow-none flex items-center justify-center transition-all duration-200 active:scale-95 disabled:active:scale-100"
                    >
                      <Send size={16} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 底部键盘提示 */}
            <div className="flex items-center justify-end mt-2">
              {/* 键盘提示 */}
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="text-[10px] text-gray-400 flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-gray-100 rounded text-[9px] font-mono">Enter</kbd> 发送
                </span>
                <span className="text-[10px] text-gray-400 flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-gray-100 rounded text-[9px] font-mono">Shift+Enter</kbd> 换行
                </span>
                {isStreaming && (
                  <span className="text-[10px] text-red-400 flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 bg-red-50 rounded text-[9px] font-mono">Esc</kbd> 停止
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 提示词模板弹窗 - 优化设计 */}
      {showPrompts && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowPrompts(false)}>
          <div
            className="bg-white rounded-3xl w-full max-w-3xl max-h-[85vh] overflow-hidden shadow-2xl animate-in slide-in-from-bottom-4 duration-300"
            onClick={e => e.stopPropagation()}
          >
            {/* 头部 - 渐变背景 */}
            <div className="relative bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 p-6">
              <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4xKSIvPjwvc3ZnPg==')] opacity-50" />
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                    <Lightbulb className="text-white" size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">提示词模板</h2>
                    <p className="text-white/70 text-sm">选择模板快速开始对话</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPrompts(false)}
                  className="w-10 h-10 bg-white/20 hover:bg-white/30 rounded-xl flex items-center justify-center transition-colors"
                >
                  <X size={20} className="text-white" />
                </button>
              </div>
            </div>

            {/* 分类标签 */}
            <div className="flex gap-2 p-4 border-b border-gray-100 overflow-x-auto bg-gray-50/50">
              <button
                onClick={() => setPromptCategory('all')}
                className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${promptCategory === 'all'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-200'
                  : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                  }`}
              >
                🔥 全部
              </button>
              {promptCategories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setPromptCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${promptCategory === cat
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-200'
                    : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* 提示词列表 */}
            <div className="p-5 overflow-y-auto max-h-[55vh] bg-gradient-to-b from-white to-gray-50/30">
              {filteredPrompts.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Lightbulb size={32} className="text-gray-400" />
                  </div>
                  <p className="text-gray-500">暂无提示词模板</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredPrompts.map(p => (
                    <button
                      key={p.id}
                      onClick={() => usePrompt(p.prompt)}
                      className="group relative flex items-start gap-4 p-4 bg-white hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 rounded-2xl text-left transition-all duration-200 border border-gray-100 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-100/50 hover:-translate-y-0.5"
                    >
                      <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-br from-indigo-100 to-purple-100 group-hover:from-indigo-200 group-hover:to-purple-200 rounded-xl flex items-center justify-center transition-colors">
                        <span className="text-2xl">{p.icon}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-gray-800 group-hover:text-indigo-700 transition-colors">{p.title}</div>
                        <div className="text-xs text-gray-500 mt-1.5 line-clamp-2 leading-relaxed">{p.prompt}</div>
                        <div className="flex items-center gap-1 mt-2 text-indigo-500 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                          <span>点击使用</span>
                          <ChevronRight size={12} />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* 确认弹窗 */}
      <ConfirmModal
        show={confirmModal.show}
        type={confirmModal.type}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        count={confirmModal.count}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal(prev => ({ ...prev, show: false }))}
      />
    </div>
  );
}
