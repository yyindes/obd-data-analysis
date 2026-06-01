import { useState, useEffect, useRef } from 'react';
import { Plus, Edit2, Trash2, Save, X, FileText as FileIcon, Loader2, Upload, Paperclip, Search, CheckSquare, Square, Trash, Image, Settings, ChevronRight, ChevronDown, Folder, FolderOpen, Briefcase, Users, Building, ClipboardList, Award, Target, Minus, Check, Eye } from 'lucide-react';
import { websiteAPI, uploadAPI } from '../../../services/api';
import toast from 'react-hot-toast';
import Pagination from '../../../components/common/Pagination';
import PageHeaderConfig from '../../../components/admin/PageHeaderConfig';
import RichEditor from '../../../components/common/RichEditor';
import { DISCLOSURE_TYPES, DISCLOSURE_SUBTYPES as subTypes, DISCLOSURE_STATUSES as statusOptions } from '../../../config/website';

export default function DisclosureManage() {
    // Project View State
    const [projects, setProjects] = useState([]);
    const [expandedProjectId, setExpandedProjectId] = useState(null);
    const [projectItems, setProjectItems] = useState({}); // { [projectId]: [items] }
    const [loadingItems, setLoadingItems] = useState({}); // { [projectId]: boolean }
    const [activeType, setActiveType] = useState('procurement'); // Current Type Tab
    const [selectedIds, setSelectedIds] = useState(new Set()); // Selected IDs for batch delete

    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [currentItem, setCurrentItem] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [activeView, setActiveView] = useState('list'); // 'list' or 'header'

    // Project Modal State
    const [projectModal, setProjectModal] = useState({ show: false, mode: 'create', id: null });
    const [projectName, setProjectName] = useState('');
    const [projectDesc, setProjectDesc] = useState('');

    const fileInputRef = useRef(null);

    // Form State (Disclosure)
    const [formData, setFormData] = useState({
        title: '',
        type: 'procurement',
        sub_type: '',
        status: '进行中',
        publish_date: new Date().toISOString().split('T')[0],
        content: '',
        files: [],
        project_id: ''
    });



    const iconMap = { Briefcase, Users, Building, ClipboardList, Award, Target };
    const types = DISCLOSURE_TYPES.map(t => ({ ...t, icon: iconMap[t.iconKey] }));

    useEffect(() => {
        if (activeView === 'list') {
            fetchProjects();
            setExpandedProjectId(null); // Reset expansion on type change
            setSelectedIds(new Set()); // Reset selections
            setProjectItems({}); // Clear cached items to prevent stale data
        }
    }, [activeType, activeView]);

    const fetchProjects = async () => {
        setLoading(true);
        try {
            const res = await websiteAPI.getProjects({ type: activeType });
            setProjects(res.data || []);
        } catch (e) {
            console.error('Failed to fetch projects');
            toast.error('获取项目列表失败');
        } finally {
            setLoading(false);
        }
    };

    const toggleProject = async (projectId) => {
        if (expandedProjectId === projectId) {
            setExpandedProjectId(null);
            return;
        }
        setExpandedProjectId(projectId);
        await fetchProjectItems(projectId);
    };

    const fetchProjectItems = async (projectId) => {
        setLoadingItems(prev => ({ ...prev, [projectId]: true }));
        try {
            const pid = projectId === 'unassigned' ? 'null' : projectId;
            const res = await websiteAPI.getAdminDisclosures({
                project_id: pid,
                type: activeType,
                limit: 100
            });

            let items = [];
            if (res.data && Array.isArray(res.data)) items = res.data;
            else if (res.data && res.data.data && Array.isArray(res.data.data)) items = res.data.data;

            setProjectItems(prev => ({ ...prev, [projectId]: items }));
        } catch (e) {
            console.error(e);
            toast.error('获取项目内容失败');
        } finally {
            setLoadingItems(prev => ({ ...prev, [projectId]: false }));
        }
    };

    // --- Selection Logic ---
    const toggleSelection = (id) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedIds(newSet);
    };

    const toggleSelectAllProject = (projectId) => {
        const items = projectItems[projectId] || [];
        const ids = items.map(i => i.id);
        const allSelected = ids.every(id => selectedIds.has(id));

        const newSet = new Set(selectedIds);
        if (allSelected) {
            ids.forEach(id => newSet.delete(id));
        } else {
            ids.forEach(id => newSet.add(id));
        }
        setSelectedIds(newSet);
    };

    // Batch Status Update
    const handleBatchStatus = async (newStatus) => {
        if (selectedIds.size === 0 || !newStatus) return;
        if (!window.confirm(`确定要将选中的 ${selectedIds.size} 条信息状态批量修改为 "${newStatus}" 吗？`)) return;

        setLoading(true);
        try {
            await websiteAPI.batchUpdateDisclosureStatus(Array.from(selectedIds), newStatus);
            toast.success(`批量修改状态为 ${newStatus} 成功`);
            setSelectedIds(new Set());
            if (expandedProjectId) fetchProjectItems(expandedProjectId);
        } catch (error) {
            toast.error('批量修改状态失败');
        } finally {
            setLoading(false);
        }
    };

    const handleBatchDelete = async () => {
        if (selectedIds.size === 0) return;
        const confirmStr = prompt(`⚠️ 高风险操作！\n\n您即将永久删除 ${selectedIds.size} 条信息公示。\n此操作不可恢复！\n\n请输入 "DELETE" 以确认删除：`);
        if (confirmStr !== 'DELETE') {
            if (confirmStr !== null) toast.error('确认码错误，操作已取消');
            return;
        }

        setLoading(true);
        try {
            await websiteAPI.batchDeleteDisclosures(Array.from(selectedIds));
            toast.success('批量删除成功');
            setSelectedIds(new Set());

            // 刷新当前展开的项目列表，或重新加载项目
            if (expandedProjectId) {
                await fetchProjectItems(expandedProjectId);
            }
            // 同时刷新项目列表（更新计数等）
            await fetchProjects();
        } catch (error) {
            toast.error('批量删除失败');
        } finally {
            setLoading(false);
        }
    };

    // --- Project Management ---

    const openCreateProject = () => {
        setProjectName('');
        setProjectDesc('');
        setProjectModal({ show: true, mode: 'create', id: null });
    };

    const openEditProject = (e, project) => {
        e.stopPropagation();
        setProjectName(project.name);
        setProjectDesc(project.description || '');
        setProjectModal({ show: true, mode: 'edit', id: project.id });
    };

    const handleDeleteProject = async (e, id) => {
        e.stopPropagation();
        if (!window.confirm('确定要删除此项目吗？该操作不会删除项目下的信息，它们将变为“未关联项目”。')) return;

        try {
            await websiteAPI.deleteProject(id);
            toast.success('项目已删除');
            fetchProjects();
        } catch (error) {
            toast.error('删除项目失败');
        }
    };

    const handleProjectSubmit = async () => {
        if (!projectName.trim()) return;
        try {
            if (projectModal.mode === 'create') {
                const res = await websiteAPI.createProject({
                    name: projectName,
                    description: projectDesc,
                    type: activeType
                });
                setProjects([res.data, ...projects]);
                toast.success('项目创建成功');
            } else {
                await websiteAPI.updateProject(projectModal.id, {
                    name: projectName,
                    description: projectDesc
                });
                toast.success('项目更新成功');
                fetchProjects();
            }
            setProjectModal({ show: false, mode: 'create', id: null });
        } catch (error) {
            toast.error(projectModal.mode === 'create' ? '创建失败' : '更新失败');
        }
    };

    // --- Disclosure Management ---

    const handleDeleteDisclosure = async (id, projectId) => {
        if (!window.confirm('确定要删除这条信息吗？')) return;
        try {
            await websiteAPI.deleteDisclosure(id);
            toast.success('删除成功');
            if (projectId) fetchProjectItems(projectId);
        } catch (error) {
            toast.error('删除失败');
        }
    };

    const handleEditDisclosure = (item) => {
        setCurrentItem(item);
        setFormData({
            title: item.title || '',
            type: item.type || activeType,
            sub_type: item.sub_type || '',
            status: item.status || '进行中',
            publish_date: item.publish_date ? new Date(item.publish_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
            content: item.content || '',
            files: item.files || [],
            project_id: item.project_id || ''
        });

        if (typeof item.files === 'string') {
            try {
                const parsed = JSON.parse(item.files);
                setFormData(prev => ({ ...prev, files: parsed }));
            } catch (e) { }
        }

        setIsEditing(true);
    };

    const handleDisclosureSubmit = async (e) => {
        e.preventDefault();

        // Validate Content
        const cleanContent = formData.content.replace(/<[^>]*>/g, '').trim();
        const hasImage = formData.content.includes('<img');
        if (!cleanContent && !hasImage) {
            toast.error('请输入详细内容');
            return;
        }

        try {
            if (currentItem) {
                await websiteAPI.updateDisclosure(currentItem.id, formData);
                toast.success('更新成功');
            } else {
                await websiteAPI.createDisclosure(formData);
                toast.success('发布成功');
            }
            setIsEditing(false);
            setCurrentItem(null);

            const pid = formData.project_id || 'unassigned';
            if (expandedProjectId === pid || expandedProjectId === 'unassigned') {
                fetchProjectItems(expandedProjectId || 'unassigned');
            }
        } catch (error) {
            toast.error('操作失败');
        }
    };

    const handleFileUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;
        setUploading(true);
        try {
            const uploadedFiles = [];
            for (const file of files) {
                const res = await uploadAPI.uploadFile(file);
                uploadedFiles.push({
                    name: res.data.originalname,
                    url: res.data.url,
                    size: res.data.size
                });
            }
            setFormData(prev => ({ ...prev, files: [...prev.files, ...uploadedFiles] }));
            toast.success(`已上传 ${uploadedFiles.length} 个文件`);
        } catch (err) {
            toast.error('文件上传失败');
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const removeFile = (index) => {
        setFormData(prev => ({ ...prev, files: prev.files.filter((_, i) => i !== index) }));
    };

    const displayProjects = [
        ...projects,
        { id: 'unassigned', name: '系统默认 / 未关联项目', description: `所有未归属项目的 ${types.find(t => t.id === activeType)?.label || ''} 信息`, is_unassigned: true }
    ];

    return (
        <div className="p-6 max-w-7xl mx-auto pb-24 relative min-h-screen">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">信息公示管理</h1>
                    <p className="text-slate-500">按项目分类管理公示信息</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setActiveView('header')} className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${activeView === 'header' ? 'bg-white text-blue-600 shadow-md border border-blue-100' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                        <Image size={18} /> 页面头部
                    </button>
                    <button onClick={() => setActiveView('list')} className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${activeView === 'list' ? 'bg-white text-blue-600 shadow-md border border-blue-100' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                        <FileIcon size={18} /> 内容管理
                    </button>
                </div>
            </div>

            {activeView === 'header' ? (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                    <PageHeaderConfig pageName="disclosure" pageLabel="信息公示" />
                </div>
            ) : (
                <div className="space-y-6">
                    {/* TYPE TABS */}
                    <div className="bg-white rounded-xl border border-slate-200 p-2 flex gap-2 overflow-x-auto no-scrollbar shadow-sm">
                        {types.map(t => (
                            <button
                                key={t.id}
                                onClick={() => setActiveType(t.id)}
                                className={`flex items-center gap-2 px-4 py-3 rounded-lg font-medium whitespace-nowrap transition-all ${activeType === t.id
                                    ? 'bg-blue-600 text-white shadow-md'
                                    : 'text-slate-600 hover:bg-slate-50 hover:text-blue-600'
                                    }`}
                            >
                                <t.icon size={18} /> {t.label}
                            </button>
                        ))}
                    </div>

                    {/* Toolbar */}
                    <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <div className="text-sm text-slate-500 font-medium ml-2">
                            当前管理: <span className="text-slate-800 font-bold">{types.find(t => t.id === activeType)?.label}</span>
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={openCreateProject}
                                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
                            >
                                <Folder size={18} /> 新建项目
                            </button>
                            <button
                                onClick={() => {
                                    setCurrentItem(null);
                                    setFormData(prev => ({ ...prev, type: activeType, sub_type: subTypes[activeType][0], project_id: '', title: '', content: '', files: [] }));
                                    setIsEditing(true);
                                }}
                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                            >
                                <Plus size={18} /> 发布信息
                            </button>
                        </div>
                    </div>

                    {/* Project List */}
                    <div className="space-y-4">
                        {loading ? (
                            <div className="flex justify-center py-12"><Loader2 className="animate-spin text-blue-600" size={32} /></div>
                        ) : (
                            displayProjects.map(project => (
                                <div key={project.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden transition-all hover:shadow-md">
                                    {/* Header */}
                                    <div
                                        onClick={() => toggleProject(project.id)}
                                        className={`group flex items-center justify-between p-4 cursor-pointer transition-colors ${expandedProjectId === project.id ? 'bg-blue-50/50 border-b border-blue-100' : 'hover:bg-slate-50'}`}
                                    >
                                        <div className="flex items-center gap-4">
                                            <div className={`p-2.5 rounded-lg ${project.is_unassigned ? 'bg-slate-100 text-slate-500' : 'bg-blue-100 text-blue-600'}`}>
                                                {expandedProjectId === project.id ? <FolderOpen size={20} /> : <Folder size={20} />}
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-slate-800 flex items-center gap-2 text-lg">
                                                    {project.name}
                                                    {project.is_unassigned && <span className="px-2 py-0.5 bg-slate-200 text-slate-500 text-xs rounded-full font-normal">默认</span>}
                                                </h3>
                                                {project.description && <p className="text-sm text-slate-500 mt-0.5">{project.description}</p>}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            {/* Action Buttons for Projects */}
                                            {!project.is_unassigned && (
                                                <div className="flex items-center gap-1 mr-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setFormData({
                                                                title: '',
                                                                type: activeType,
                                                                sub_type: subTypes[activeType][0],
                                                                status: '进行中',
                                                                publish_date: new Date().toISOString().split('T')[0],
                                                                content: '',
                                                                files: [],
                                                                project_id: project.id
                                                            });
                                                            setIsEditing(true);
                                                        }}
                                                        className="p-2 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded-full transition-colors"
                                                        title="在此项目下发布信息"
                                                    >
                                                        <Plus size={16} />
                                                    </button>
                                                    <button onClick={(e) => openEditProject(e, project)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors" title="编辑项目">
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button onClick={(e) => handleDeleteProject(e, project.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors" title="删除项目">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            )}
                                            {/* Toggle Icon */}
                                            <div className="text-slate-400">
                                                <ChevronRight size={20} className={`transition-transform duration-300 ${expandedProjectId === project.id ? 'rotate-90' : ''}`} />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Expanded: Disclosures */}
                                    {expandedProjectId === project.id && (
                                        <div className="bg-slate-50/30 p-4 border-t border-slate-100 animate-fade-in-down">
                                            {loadingItems[project.id] ? (
                                                <div className="flex justify-center py-6 text-slate-400 gap-2 items-center">
                                                    <Loader2 className="animate-spin" size={18} /> <span className="text-sm">正在加载信息...</span>
                                                </div>
                                            ) : (
                                                <>
                                                    {(!projectItems[project.id] || projectItems[project.id].length === 0) ? (
                                                        <div className="text-center py-8 text-slate-400 border-2 border-dashed border-slate-200 rounded-lg bg-white/50">
                                                            <div className="mb-2">暂无信息</div>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setFormData({
                                                                        title: '',
                                                                        type: activeType,
                                                                        sub_type: subTypes[activeType][0],
                                                                        status: '进行中',
                                                                        publish_date: new Date().toISOString().split('T')[0],
                                                                        content: '',
                                                                        files: [],
                                                                        project_id: project.id === 'unassigned' ? '' : project.id
                                                                    });
                                                                    setIsEditing(true);
                                                                }}
                                                                className="text-blue-600 hover:text-blue-700 font-medium text-sm flex items-center justify-center gap-1 mx-auto"
                                                            >
                                                                <Plus size={14} /> 发布此项目的第一条信息
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
                                                            <table className="w-full text-left">
                                                                <thead className="bg-slate-50 text-slate-600 font-semibold text-sm border-b border-slate-200">
                                                                    <tr>
                                                                        <th className="p-3 w-12 text-center">
                                                                            <button
                                                                                onClick={() => toggleSelectAllProject(project.id)}
                                                                                className={`p-1 rounded ${(projectItems[project.id] || []).length > 0 && (projectItems[project.id] || []).every(i => selectedIds.has(i.id))
                                                                                    ? 'text-blue-600 bg-blue-100' : 'text-slate-300 hover:text-slate-400'
                                                                                    }`}
                                                                            >
                                                                                {(projectItems[project.id] || []).length > 0 && (projectItems[project.id] || []).every(i => selectedIds.has(i.id)) ? <CheckSquare size={18} /> : <Square size={18} />}
                                                                            </button>
                                                                        </th>
                                                                        <th className="p-3 pl-4">信息标题</th>
                                                                        <th className="p-3 w-32">节点/子类</th>
                                                                        <th className="p-3 w-28">发布日期</th>
                                                                        <th className="p-3 w-24">状态</th>
                                                                        <th className="p-3 w-24 text-right pr-4">操作</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-slate-100 text-sm">
                                                                    {projectItems[project.id].map(item => (
                                                                        <tr key={item.id} className={`transition-colors group/item ${selectedIds.has(item.id) ? 'bg-blue-50/50' : 'hover:bg-slate-50'}`}>
                                                                            <td className="p-3 text-center">
                                                                                <button
                                                                                    onClick={() => toggleSelection(item.id)}
                                                                                    className={`p-1 rounded ${selectedIds.has(item.id) ? 'text-blue-600' : 'text-slate-300 hover:text-slate-400'}`}
                                                                                >
                                                                                    {selectedIds.has(item.id) ? <CheckSquare size={18} /> : <Square size={18} />}
                                                                                </button>
                                                                            </td>
                                                                            <td className="p-3 pl-4 font-medium text-slate-800">{item.title}</td>
                                                                            <td className="p-3 text-slate-600">{item.sub_type}</td>
                                                                            <td className="p-3 text-slate-500 font-mono text-xs">{item.publish_date?.split('T')[0]}</td>
                                                                            <td className="p-3">
                                                                                <span className={`px-2 py-0.5 rounded text-xs font-medium border ${['进行中', '报名中', '招租中', '询价中', '热招', '征集中'].some(s => item.status?.includes(s))
                                                                                    ? 'bg-red-50 text-red-600 border-red-200'
                                                                                    : ['已结束', '已公示', '已发布', '结果公告'].some(s => item.status?.includes(s))
                                                                                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                                                                                        : 'bg-slate-100 text-slate-500 border-slate-200'
                                                                                    }`}>
                                                                                    {item.status}
                                                                                </span>
                                                                            </td>
                                                                            <td className="p-3 text-right pr-4">
                                                                                <div className="flex justify-end gap-1 opacity-0 group-hover/item:opacity-100 transition-opacity">
                                                                                    <button
                                                                                        onClick={() => window.open(`/website/disclosure/${activeType}/${item.id}`, '_blank')}
                                                                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                                                                                        title="预览"
                                                                                    >
                                                                                        <Eye size={14} />
                                                                                    </button>
                                                                                    <button onClick={() => handleEditDisclosure(item)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"><Edit2 size={14} /></button>
                                                                                    <button onClick={() => handleDeleteDisclosure(item.id, project.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded"><Trash2 size={14} /></button>
                                                                                </div>
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                            <div className="p-2 border-t border-slate-100 bg-slate-50/50">
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setFormData({
                                                                            title: '',
                                                                            type: activeType,
                                                                            sub_type: subTypes[activeType][0],
                                                                            status: '进行中',
                                                                            publish_date: new Date().toISOString().split('T')[0],
                                                                            content: '',
                                                                            files: [],
                                                                            project_id: project.id === 'unassigned' ? '' : project.id
                                                                        });
                                                                        setIsEditing(true);
                                                                    }}
                                                                    className="w-full py-2 flex items-center justify-center gap-2 text-slate-400 hover:text-blue-600 hover:bg-white hover:shadow-sm rounded-lg transition-all text-sm font-medium border border-transparent hover:border-blue-100"
                                                                >
                                                                    <Plus size={16} /> 继续发布信息
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* Batch Action Bar */}
            {selectedIds.size > 0 && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-white rounded-full shadow-2xl border border-slate-200 py-3 px-6 flex items-center gap-6 animate-fade-in-up z-40">
                    <div className="flex items-center gap-2 text-slate-600 font-medium border-r border-slate-200 pr-6">
                        <span className="bg-blue-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">{selectedIds.size}</span>
                        <span>项已选择</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 mr-4">
                            <span className="text-sm text-slate-500">批量设置:</span>
                            <div className="flex gap-1">
                                {['进行中', '已结束', '待发布'].map(st => (
                                    <button
                                        key={st}
                                        onClick={() => handleBatchStatus(st)}
                                        className="px-3 py-1.5 text-xs font-medium border rounded-full hover:bg-slate-50 transition-colors bg-white text-slate-600 border-slate-200"
                                    >
                                        {st}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            onClick={handleBatchDelete}
                            className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors font-medium"
                        >
                            <Trash2 size={18} /> 批量删除
                        </button>
                        <button
                            onClick={() => setSelectedIds(new Set())}
                            className="flex items-center gap-2 text-slate-500 hover:bg-slate-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                            取消
                        </button>
                    </div>
                </div>
            )}

            {/* Project Modal (Create/Edit) */}
            {projectModal.show && (
                <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white rounded-xl w-full max-w-md p-6 shadow-2xl animate-fade-in-up">
                        <h3 className="text-xl font-bold mb-1 text-slate-800">
                            {projectModal.mode === 'create' ? '新建项目' : '编辑项目'}
                        </h3>
                        <p className="text-sm text-slate-500 mb-6">
                            {projectModal.mode === 'create' ? `将在 [${types.find(t => t.id === activeType)?.label}] 下创建` : '修改项目信息'}
                        </p>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">项目名称</label>
                                <input
                                    type="text"
                                    autoFocus
                                    value={projectName}
                                    onChange={e => setProjectName(e.target.value)}
                                    placeholder="例如：2025年食堂食材采购项目"
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">项目描述 (选填)</label>
                                <textarea
                                    value={projectDesc}
                                    onChange={e => setProjectDesc(e.target.value)}
                                    rows={3}
                                    placeholder="项目简要说明..."
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-8">
                            <button onClick={() => setProjectModal({ show: false, mode: 'create', id: null })} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">取消</button>
                            <button onClick={handleProjectSubmit} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium">
                                {projectModal.mode === 'create' ? '创建' : '保存修改'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Disclosure Edit Modal */}
            {isEditing && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] shadow-2xl animate-fade-in-up flex flex-col">
                        <div className="flex justify-between items-center p-6 border-b border-slate-100 shrink-0">
                            <div>
                                <h2 className="text-xl font-bold text-slate-800">{currentItem ? '编辑信息' : '发布信息'}</h2>
                                <p className="text-sm text-slate-500 mt-1">所属栏目：{types.find(t => t.id === formData.type)?.label}</p>
                            </div>
                            <button onClick={() => setIsEditing(false)} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
                        </div>

                        <form onSubmit={handleDisclosureSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">标题</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.title}
                                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                                />
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">子分类/节点</label>
                                    <select
                                        value={formData.sub_type}
                                        onChange={e => setFormData({ ...formData, sub_type: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                                    >
                                        {(subTypes[formData.type] || []).map(st => (
                                            <option key={st} value={st}>{st}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">当前状态</label>
                                    <select
                                        value={formData.status}
                                        onChange={e => setFormData({ ...formData, status: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                                    >
                                        {statusOptions.map(s => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">发布日期</label>
                                    <input
                                        type="date"
                                        value={formData.publish_date}
                                        onChange={e => setFormData({ ...formData, publish_date: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    />
                                </div>
                            </div>

                            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                                <label className="block text-sm font-bold text-slate-700 mb-2">所属项目</label>
                                <div className="flex gap-2">
                                    <select
                                        value={formData.project_id}
                                        onChange={e => setFormData({ ...formData, project_id: e.target.value })}
                                        className="flex-1 px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                                    >
                                        <option value="">-- 不关联项目 --</option>
                                        {projects.map(p => (
                                            <option key={p.id} value={p.id}>{p.name}</option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        onClick={openCreateProject}
                                        className="px-4 py-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-600 flex items-center gap-1"
                                    >
                                        <Plus size={16} /> 新建项目
                                    </button>
                                </div>
                            </div>

                            <div className="flex-1 overflow-hidden flex flex-col min-h-[400px]">
                                <label className="block text-sm font-bold text-slate-700 mb-2">详细内容</label>
                                <RichEditor
                                    value={formData.content}
                                    onChange={(content) => setFormData({ ...formData, content })}
                                    placeholder="请输入公告详细内容..."
                                    style={{ height: '350px', marginBottom: '40px' }}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-2">附件列表</label>
                                <div className="space-y-2 mb-3">
                                    {formData.files.map((file, index) => (
                                        <div key={index} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
                                            <div className="flex items-center gap-3 overflow-hidden">
                                                <div className="w-8 h-8 bg-white rounded border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                                                    <FileIcon size={16} />
                                                </div>
                                                <div className="truncate">
                                                    <div className="text-sm font-medium text-slate-700 truncate">{file.name}</div>
                                                    <div className="text-xs text-slate-400">{(file.size / 1024).toFixed(1)} KB</div>
                                                </div>
                                            </div>
                                            <button type="button" onClick={() => removeFile(index)} className="text-slate-400 hover:text-red-500 p-1">
                                                <X size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    multiple
                                    onChange={handleFileUpload}
                                    className="hidden"
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploading}
                                    className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium"
                                >
                                    {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                                    上传附件
                                </button>
                            </div>

                        </form>

                        <div className="p-6 border-t border-slate-100 flex justify-end gap-3 shrink-0">
                            <button type="button" onClick={() => setIsEditing(false)} className="px-5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">取消</button>
                            <button
                                onClick={handleDisclosureSubmit}
                                className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                            >
                                <Save size={18} />
                                保存
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
