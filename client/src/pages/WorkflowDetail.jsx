import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { workflowAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import {
    ArrowLeft, Clock, CheckCircle, XCircle, AlertCircle,
    Send, User, Calendar, FileText, Share2, Bell, GitPullRequest, Trash2, History
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../components/common/PageHeader';
import TaskPreviewCard from '../components/TaskPreviewCard';
import WorkflowViewer from './workflow/Viewer';
import ApprovalModal from '../components/workflow/ApprovalModal';
import DynamicForm from '../components/workflow/DynamicForm';
import WorkflowAttachments from '../components/WorkflowAttachments';

export default function WorkflowDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { confirm } = useConfirm();
    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(true);

    // Approval Modal State
    const [modalOpen, setModalOpen] = useState(false);
    const [modalAction, setModalAction] = useState('approve');

    // Version State
    const [versions, setVersions] = useState([]);
    const [showVersions, setShowVersions] = useState(false);
    const [compareVersion, setCompareVersion] = useState(null);

    useEffect(() => {
        loadRequest();
        loadVersions();
    }, [id]);

    const loadVersions = async () => {
        try {
            const res = await workflowAPI.getVersions(id);
            setVersions(res.data || []);
        } catch (error) {
            console.error('Load versions error:', error);
        }
    };

    const loadRequest = async () => {
        try {
            const res = await workflowAPI.getOne(id);
            setRequest(res.data);
        } catch (err) {
            toast.error('无法加载审批详情');
            navigate('/workflow/my');
        } finally {
            setLoading(false);
        }
    };

    const openApprovalModal = (action) => {
        setModalAction(action);
        setModalOpen(true);
    };

    const handleModalConfirm = async (comment, selectedApprovers) => {
        if (modalAction === 'approve') {
            await workflowAPI.approve(id, {
                comment: comment || '同意',
                selectedApprovers // Phase 7: Dynamic Routing selection
            });
            toast.success('审批通过');
        } else if (modalAction === 'reject') {
            await workflowAPI.reject(id, { comment });
            toast.success('已拒绝');
        } else if (modalAction === 'rollback') {
            await workflowAPI.rollback(id, { comment });
            toast.success('已退回给申请人');
        }
        loadRequest();
    };

    const handleAction = async (action, params = {}) => {
        try {
            if (action === 'revoke') {
                if (!await confirm({
                    title: '撤回申请',
                    message: '确定撤回此申请吗？撤回后流程将终止。',
                    type: 'warning',
                    confirmText: '撤回'
                })) return;
                await workflowAPI.revoke(id);
                toast.success('已撤回');
                loadRequest();
            } else if (action === 'urge') {
                await workflowAPI.urge(id);
                toast.success('已发送催办通知');
            } else if (action === 'approve' || action === 'reject' || action === 'rollback') {
                openApprovalModal(action);
                return; // Modal handles the rest
            } else if (action === 'addSign') {
                // Open a user selection modal - simplified: prompt for now
                const userId = prompt('请输入要加签的用户ID:');
                if (!userId) return;
                await workflowAPI.addSign(id, { userId, comment: '被加签审批' });
                toast.success('已加签');
                loadRequest();
            }
        } catch (e) {
            toast.error('操作失败');
        }
    };

    if (loading) return <div className="p-12 text-center text-gray-500">加载中...</div>;
    if (!request) return <div className="p-12 text-center text-gray-500">未找到记录</div>;

    const isApplicant = request.applicant_id === user.id;
    // Simple check if current user is an approver for the current pending step logic
    // Since logic is server-side dynamic, we check if we have a pending approval record
    // But wait, the API 'getOne' returns timeline, not "my pending approval status".
    // However, usually GET /workflow/pending returns items. 
    // For the detail view, we can infer "Can I Approve" if there is a pending approval assigned to me in DB?
    // Let's rely on the user knowing they can approve, or we assume the backend handles permission check.
    // Actually, we can check the `timeline` to see if there is a 'pending' entry for `user.id`.
    const myPendingApproval = request.timeline?.find(a => a.approver_id === user.id && a.status === 'pending');

    // Logic Trace Visualization Construction
    // We have detailed logic trace in request.logic_trace or we can infer steps from template logic details?
    // For now, let's visualize the timeline we have + the "Future" if possible. 
    // Since "Future" is dynamic, we'll just show "Pending" node if status is pending.

    const steps = [
        { name: '发起申请', status: 'completed', user: request.applicant_name, time: request.created_at },
        ...(request.timeline || []).map(t => ({
            name: `审批人: ${t.approver_name}`,
            status: t.status,
            user: t.approver_name,
            time: t.updated_at,
            comment: t.comment
        }))
    ];

    if (request.status === 'pending') {
        steps.push({ name: '审批中', status: 'current', user: '等待审批' });
    } else if (request.status === 'approved') {
        steps.push({ name: '流程结束', status: 'completed', user: '系统归档' });
    } else if (request.status === 'rejected') {
        steps.push({ name: '流程结束', status: 'rejected', user: '已阻断' });
    } else if (request.status === 'cancelled') {
        steps.push({ name: '已撤回', status: 'rejected', user: '申请人撤回' });
    }

    const getStatusBadge = (status) => {
        const config = {
            pending: { color: 'bg-blue-50 text-blue-600', text: '审批中' },
            approved: { color: 'bg-green-50 text-green-600', text: '已通过' },
            rejected: { color: 'bg-red-50 text-red-600', text: '已拒绝' },
            cancelled: { color: 'bg-gray-100 text-gray-500', text: '已撤回' },
            returned: { color: 'bg-orange-50 text-orange-600', text: '已退回' },
        };
        const c = config[status] || config.pending;
        return <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${c.color}`}>{c.text}</span>;
    };

    // Phase 7: Adaptive Routing Detection
    const isNextStepSelfSelect = () => {
        if (!request.flow_chart || !request.current_step) return false;
        try {
            const flow = JSON.parse(request.flow_chart);
            const currentNodeId = request.current_step;
            const outgoingEdges = flow.edges.filter(e => e.source === currentNodeId);

            // For simplicity, check if any target node is self_select
            return outgoingEdges.some(edge => {
                const targetNode = flow.nodes.find(n => n.id === edge.target);
                return targetNode?.data?.approverType === 'self_select';
            });
        } catch (e) {
            return false;
        }
    };

    return (
        <div className="space-y-6">
            {/* Unified PageHeader */}
            <PageHeader
                title={request.title}
                icon={<GitPullRequest size={20} />}
                gradient="from-orange-500 via-amber-500 to-yellow-500"
                stats={[
                    { label: '申请人', value: request.applicant_name },
                    { label: '流程类型', value: request.template_name },
                    { label: '提交时间', value: new Date(request.created_at).toLocaleDateString() },
                    { label: '当前状态', value: getStatusBadge(request.status) }
                ]}
                actions={
                    <div className="flex gap-2">
                        <button
                            onClick={() => window.open(`http://localhost:3001/api/workflow/requests/${id}/document`, '_blank')}
                            className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg backdrop-blur-sm transition-all text-sm font-medium flex items-center gap-1.5"
                            title="查看并导出为红头文件 PDF"
                        >
                            <FileText size={16} /> 导出 PDF
                        </button>
                        {isApplicant && request.status === 'pending' && (
                            <>
                                <button
                                    onClick={() => handleAction('urge')}
                                    className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg backdrop-blur-sm transition-all text-sm font-medium flex items-center gap-1.5"
                                >
                                    <Bell size={16} /> 催办
                                </button>
                                <button
                                    onClick={() => handleAction('revoke')}
                                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg backdrop-blur-sm transition-all text-sm font-medium"
                                >
                                    撤回
                                </button>
                            </>
                        )}
                        {isApplicant && ['cancelled', 'rejected', 'draft'].includes(request.status) && (
                            <button
                                onClick={async () => {
                                    if (!await confirm({ title: '删除申请', message: '确定要彻底删除此记录吗？此操作不可撤销。', type: 'danger' })) return;
                                    try {
                                        await workflowAPI.delete(id);
                                        toast.success('已删除');
                                        navigate('/workflow/my');
                                    } catch (err) {
                                        toast.error('删除失败');
                                    }
                                }}
                                className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/40 text-white rounded-lg backdrop-blur-sm transition-all text-sm font-medium flex items-center gap-1.5"
                                title="删除申请"
                            >
                                <Trash2 size={16} /> 删除
                            </button>
                        )}
                        {myPendingApproval && (
                            <>
                                <button
                                    onClick={() => handleAction('rollback')}
                                    className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg backdrop-blur-sm transition-all text-sm font-medium flex items-center gap-1.5"
                                    title="退回给申请人修改"
                                >
                                    退回
                                </button>
                                <button
                                    onClick={() => handleAction('addSign')}
                                    className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg backdrop-blur-sm transition-all text-sm font-medium flex items-center gap-1.5"
                                    title="加签其他审批人"
                                >
                                    加签
                                </button>
                                <button
                                    onClick={() => handleAction('reject')}
                                    className="px-4 py-1.5 bg-white text-red-500 hover:bg-red-50 rounded-lg shadow-sm transition-all text-sm font-bold flex items-center gap-1.5"
                                >
                                    <XCircle size={16} /> 拒绝
                                </button>
                                <button
                                    onClick={() => handleAction('approve')}
                                    className="px-4 py-1.5 bg-white text-green-600 hover:bg-green-50 rounded-lg shadow-sm transition-all text-sm font-bold flex items-center gap-1.5"
                                >
                                    <CheckCircle size={16} /> 通过
                                </button>
                            </>
                        )}
                    </div>
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-140px)] overflow-hidden">
                {/* Left Column: Progress & Content (Scrollable) */}
                <div className="lg:col-span-2 space-y-6 overflow-y-auto pr-2 pb-10">



                    {/* Linked Task Preview */}
                    {request.form_data?.task_id && (
                        <TaskPreviewCard taskId={request.form_data.task_id} />
                    )}

                    {/* Content Card */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 min-h-[400px]">
                        <div className="mb-6">
                            <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm uppercase tracking-wider mb-4">
                                <FileText size={16} className="text-orange-500" /> 申请详情
                            </h3>

                            <div className="flex flex-col gap-2">
                                <div className="text-2xl font-bold text-gray-900 leading-tight">{request.title}</div>
                                <div className="flex flex-wrap items-center gap-3">
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-orange-50 border border-orange-100/50 text-xs font-medium text-orange-700">
                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
                                        {request.template_name}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-50 border border-gray-100 text-xs font-mono text-gray-500">
                                        #{id.split('-')[0]}
                                    </span>
                                    <span className="text-xs text-gray-400 pl-1">
                                        提交于 {new Date(request.created_at).toLocaleString()}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {(!request.form_fields || request.form_fields.length === 0) && (
                            <div className="bg-slate-50/50 rounded-xl border border-slate-100 p-5 mb-8">
                                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">详细内容</label>
                                <div className="text-gray-700 whitespace-pre-wrap leading-relaxed text-sm">
                                    {request.form_data?.content || request.form_data?.reason || <span className="text-gray-400 italic">无详细内容描述</span>}
                                </div>
                            </div>
                        )}

                        {/* Dynamic Custom Data Display */}
                        {request.form_fields && request.form_fields.length > 0 && (
                            <div className="border-t border-dashed border-gray-100 pt-6">
                                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">业务数据明细</label>
                                <div className="bg-white rounded-xl">
                                    <DynamicForm
                                        fields={request.form_fields}
                                        value={request.form_data}
                                        disabled={true} // Read-only in detail view
                                        onChange={() => { }} // No-op
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                    {/* Attachments Section */}
                    {id && <WorkflowAttachments requestId={id} requestStatus={request.status} />}
                </div>

                {/* Right Column: Timeline & Flowchart (Sticky) */}
                <div className="lg:col-span-1 bg-white rounded-2xl shadow-sm border border-gray-100 h-full flex flex-col overflow-hidden">
                    {/* Process Visualization (Workflow Graph) - Moved here */}
                    <div className="border-b border-gray-100">
                        <div className="p-4 bg-gray-50/50 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm uppercase tracking-wider">
                                <Share2 size={16} className="text-orange-500" /> 审批流程
                            </h3>
                            {request.current_approvers_list && request.current_approvers_list.length > 0 && request.status === 'pending' && (
                                <div className="flex items-center gap-1" title={`当前待办: ${request.current_approvers_list.map(u => u.name).join(', ')}`}>
                                    <div className="flex -space-x-1.5">
                                        {request.current_approvers_list.slice(0, 3).map((u, i) => (
                                            <div key={i} className="w-5 h-5 rounded-full bg-blue-100 border border-white flex items-center justify-center text-[9px] font-bold text-blue-600 relative">
                                                {u.name.charAt(0)}
                                            </div>
                                        ))}
                                        {request.current_approvers_list.length > 3 && (
                                            <div className="w-5 h-5 rounded-full bg-gray-100 border border-white flex items-center justify-center text-[9px] font-bold text-gray-500">
                                                ...
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                    </div>

                    <div className="p-6 flex-1 flex flex-col min-h-0">
                        <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2 text-sm uppercase tracking-wider shrink-0">
                            <Clock size={16} className="text-blue-500" /> 审批记录
                        </h3>

                        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                            <div className="space-y-0 relative ml-3 pt-4 pb-12">
                                {/* Vertical Line Base */}
                                <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-gray-100" />

                                {(() => {
                                    // 1. Determine Steps Source
                                    let steps = [];
                                    try {
                                        if (request.flow_chart) {
                                            const flow = JSON.parse(request.flow_chart);
                                            // Simple linear extraction for now, or use timeline as base + projection
                                            // Strategy: Use timeline as confirmed path, then append pending step
                                            steps = [];
                                        } else if (request.steps) {
                                            // Legacy Steps Array
                                            steps = JSON.parse(request.steps).map((s, i) => ({
                                                id: i.toString(),
                                                label: s.name || `Step ${i + 1}`,
                                                approverType: s.approver_type
                                            }));
                                        }
                                    } catch (e) {
                                        console.error("Parse steps failed", e);
                                    }

                                    // 2. Build Unified Nodes
                                    // Strategy: Iterate Timeline -> then append Current/Future from Definition if possible
                                    // OR: Just list the timeline "facts" and then the "Current Step"

                                    const timeline = request.timeline || [];
                                    const unifiedNodes = [];

                                    // Add Start Node
                                    unifiedNodes.push({
                                        type: 'start',
                                        title: '发起申请',
                                        user: request.applicant_name,
                                        date: request.created_at,
                                        status: 'approved',
                                        description: '提交了申请'
                                    });

                                    // Add History Nodes
                                    timeline.forEach(log => {
                                        unifiedNodes.push({
                                            type: 'approval',
                                            title: log.step_name || '审批节点',
                                            user: log.approver_name,
                                            date: log.created_at,
                                            status: log.status, // approved/rejected
                                            comment: log.comment,
                                            description: log.status === 'approved' ? '已同意' : '已拒绝'
                                        });
                                    });

                                    // Add Current/Future Nodes (Simple Projection)
                                    if (request.status === 'pending') {
                                        if (request.current_step === 'SENTINEL_OVERRIDE_STEP') {
                                            unifiedNodes.push({
                                                type: 'sentinel',
                                                title: '审批哨兵拦截',
                                                status: 'pending',
                                                description: '系统自动升级为管理员审批',
                                                isCurrent: true
                                            });
                                        } else {
                                            // Try to find current step name
                                            let currentStepName = '审批中';
                                            if (steps.length > 0) {
                                                const idx = parseInt(request.current_step);
                                                if (!isNaN(idx) && steps[idx]) currentStepName = steps[idx].label;
                                            } else if (request.flow_chart) {
                                                // Try to find node label by ID
                                                try {
                                                    const flow = JSON.parse(request.flow_chart);
                                                    const node = flow.nodes.find(n => n.id === request.current_step);
                                                    if (node) currentStepName = node.data?.label;
                                                } catch (e) { }
                                            }

                                            unifiedNodes.push({
                                                type: 'pending',
                                                title: currentStepName,
                                                status: 'pending',
                                                description: '等待处理...',
                                                isCurrent: true
                                            });
                                        }
                                    } else if (request.status === 'approved') {
                                        unifiedNodes.push({
                                            type: 'end',
                                            title: '流程结束',
                                            status: 'completed',
                                            date: request.completed_at,
                                            description: '流程已归档'
                                        });
                                    }

                                    // Render
                                    return unifiedNodes.map((node, idx) => (
                                        <div key={idx} className="relative pl-10 pb-8 group last:pb-0">
                                            {/* Node Icon */}
                                            <div className={`absolute left-0 top-1 w-8 h-8 rounded-full border-4 border-white shadow-sm z-10 flex items-center justify-center transition-all ${node.status === 'approved' || node.type === 'start' || node.status === 'completed' ? 'bg-green-100 text-green-600' :
                                                node.status === 'rejected' ? 'bg-red-100 text-red-600' :
                                                    node.type === 'sentinel' ? 'bg-orange-100 text-orange-600 ring-2 ring-orange-200' :
                                                        'bg-blue-50 text-blue-600 ring-4 ring-blue-50'
                                                }`}>
                                                {node.type === 'start' ? <User size={14} /> :
                                                    node.status === 'approved' || node.status === 'completed' ? <CheckCircle size={16} className="fill-current" /> :
                                                        node.status === 'rejected' ? <XCircle size={16} className="fill-current" /> :
                                                            node.type === 'sentinel' ? <AlertCircle size={16} /> :
                                                                <Clock size={16} className="animate-pulse" />}
                                            </div>

                                            {/* Content Card */}
                                            <div className={`rounded-xl p-4 border transition-all ${node.isCurrent ? 'bg-white border-blue-200 shadow-md scale-[1.02]' :
                                                node.type === 'sentinel' ? 'bg-orange-50 border-orange-200' :
                                                    'bg-white border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                                                }`}>
                                                <div className="flex justify-between items-start mb-1">
                                                    <h4 className={`font-bold text-sm ${node.isCurrent ? 'text-blue-700' : 'text-gray-900'}`}>
                                                        {node.title}
                                                    </h4>
                                                    {node.date && <span className="text-[10px] text-gray-400 font-mono">{new Date(node.date).toLocaleString()}</span>}
                                                </div>

                                                <div className="flex items-center justify-between mt-1">
                                                    <div className="text-xs text-gray-500 flex items-center gap-2">
                                                        {node.user && <span className="font-medium text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded">{node.user}</span>}
                                                        <span>{node.description}</span>
                                                    </div>
                                                </div>

                                                {/* Comment Bubble */}
                                                {node.comment && (
                                                    <div className="mt-3 bg-gray-50 p-2.5 rounded-lg text-xs text-gray-600 italic border border-gray-100 relative">
                                                        <div className="absolute -top-1.5 left-4 w-3 h-3 bg-gray-50 border-t border-l border-gray-100 transform rotate-45"></div>
                                                        "{node.comment}"
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ));
                                })()}
                            </div>
                        </div>

                        {/* Phase 7: Version History Section */}
                        <div className={`transition-all duration-300 overflow-hidden ${versions.length > 0 ? 'mt-6 border-t pt-6' : 'h-0'}`}>
                            <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2 text-sm uppercase tracking-wider shrink-0">
                                <Clock size={16} className="text-orange-500" /> 版本记录
                            </h3>
                            <div className="space-y-3">
                                {versions.map((v, i) => (
                                    <div
                                        key={v.id}
                                        className={`p-3 rounded-xl border transition-all cursor-pointer ${compareVersion?.id === v.id ? 'border-orange-500 bg-orange-50' : 'border-gray-100 hover:border-orange-200 hover:bg-orange-50/30'
                                            }`}
                                        onClick={() => setCompareVersion(compareVersion?.id === v.id ? null : v)}
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs font-bold text-gray-700">版本 v{v.version_number}</span>
                                            <span className="text-[10px] text-gray-400">{new Date(v.created_at).toLocaleDateString()}</span>
                                        </div>
                                        <div className="text-[10px] text-gray-500 mt-1">更新人: {v.creator_name}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Version Diff Overlay (If comparing) */}
            {compareVersion && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-8 py-6 border-b border-gray-100 flex justify-between items-center bg-orange-50/50">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">版本差异对比</h3>
                                <p className="text-sm text-gray-500 mt-1">正在对比当前版本与 v{compareVersion.version_number} 之间的差异</p>
                            </div>
                            <button
                                onClick={() => setCompareVersion(null)}
                                className="p-2 hover:bg-black/5 rounded-full transition-colors"
                            >
                                <ArrowLeft size={20} className="rotate-90" /> {/* Just a close icon would be better but let's use what we have or add X */}
                                <XCircle size={24} className="text-gray-400 hover:text-gray-600" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-8">
                            <div className="grid grid-cols-2 gap-8">
                                <div>
                                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">当前最新版本</h4>
                                    <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-4">
                                        {Object.entries(request.form_data || {}).map(([key, val]) => (
                                            <div key={key}>
                                                <div className="text-[10px] font-bold text-gray-400 mb-1">{key}</div>
                                                <div className={`text-sm ${JSON.stringify(val) !== JSON.stringify(compareVersion.form_data[key]) ? 'text-orange-600 font-bold' : 'text-gray-700'}`}>
                                                    {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">历史版本 v{compareVersion.version_number}</h4>
                                    <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-4">
                                        {Object.entries(compareVersion.form_data || {}).map(([key, val]) => (
                                            <div key={key}>
                                                <div className="text-[10px] font-bold text-gray-400 mb-1">{key}</div>
                                                <div className={`text-sm ${JSON.stringify(val) !== JSON.stringify(request.form_data[key]) ? 'text-gray-600 font-bold bg-gray-200/50 px-1 rounded' : 'text-gray-500'}`}>
                                                    {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end">
                            <button
                                onClick={() => setCompareVersion(null)}
                                className="px-6 py-2 bg-gray-900 text-white rounded-xl font-bold hover:shadow-lg transition-all"
                            >
                                关闭预览
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Approval Modal */}
            <ApprovalModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                onConfirm={handleModalConfirm}
                action={modalAction}
                title={request?.title}
                requireNextApprover={modalAction === 'approve' && isNextStepSelfSelect()}
            />
        </div>
    );
}
