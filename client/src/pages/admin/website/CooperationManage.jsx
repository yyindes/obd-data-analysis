import { useState, useEffect } from 'react';
import { Save, Loader2, Briefcase, Image, FileText, Layers, Plus } from 'lucide-react';
import { websiteAPI } from '../../../services/api';
import toast from 'react-hot-toast';
import RichEditor from '../../../components/common/RichEditor';
import PageHeaderConfig from '../../../components/admin/PageHeaderConfig';
import ListEditor from '../../../components/admin/ListEditor';

export default function CooperationManage() {
    const [activeTab, setActiveTab] = useState('header');
    const [content, setContent] = useState('');
    const [areas, setAreas] = useState([]); // Structured Data for Cooperation Areas
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const tabs = [
        { id: 'header', label: '页面头部', icon: Image },
        { id: 'intro', label: '合作介绍', icon: FileText },
        { id: 'areas', label: '合作领域', icon: Layers }, // New Tab
    ];

    useEffect(() => {
        fetchContent();
    }, []);

    const template = `<h3>开放合作，共创未来</h3><p>我们提供多种形式的合作模式，包括但不限于：</p><ul><li><strong>实验室共享合作</strong>：开放先进检测设备，提供科研测试服务。</li><li><strong>科研项目申报</strong>：联合申报国家及省市级重大科研课题。</li><li><strong>标准制定</strong>：共同参与行业标准、地方标准的起草与验证。</li><li><strong>技术咨询与培训</strong>：提供机动车环保法规、检测技术培训。</li></ul><p>期待与高校、科研院所、整车及零部件企业建立长期稳定的合作关系。</p>`;

    const fetchContent = async () => {
        setLoading(true);
        try {
            // Fetch Intro
            const resIntro = await websiteAPI.getPage('cooperation-intro');
            if (resIntro.data && resIntro.data.content) {
                const fetched = resIntro.data.content;
                setContent((!fetched || fetched.trim() === '' || fetched.trim() === '<p><br></p>') ? template : fetched);
            } else {
                setContent(template);
            }

            // Fetch Areas
            const resAreas = await websiteAPI.getPage('cooperation-areas');
            if (resAreas.data && resAreas.data.content) {
                try {
                    setAreas(JSON.parse(resAreas.data.content));
                } catch (e) {
                    setAreas([]);
                }
            } else {
                setAreas([
                    { title: '检测业务合作', icon: 'Briefcase', desc: '委托检测、认证服务、实验室共建', color: 'text-blue-600' },
                    { title: '科研项目合作', icon: 'Microscope', desc: '联合申报课题、技术攻关、标准制定', color: 'text-cyan-600' },
                    { title: '产学研合作', icon: 'Building2', desc: '人才培养、实习基地、学术交流', color: 'text-purple-600' }
                ]);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            if (activeTab === 'areas') {
                await websiteAPI.savePage('cooperation-areas', {
                    title: '合作领域配置',
                    content: JSON.stringify(areas)
                });
            } else if (activeTab === 'intro') {
                await websiteAPI.savePage('cooperation-intro', {
                    title: '招商合作介绍',
                    content
                });
            }
            toast.success('保存成功');
        } catch (error) {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-6 max-w-5xl mx-auto h-[calc(100vh-64px)] flex flex-col">
            <div className="flex justify-between items-center mb-6 shrink-0">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <Briefcase className="text-blue-600" /> 招商合作管理
                    </h1>
                    <p className="text-slate-500 mt-1">管理招商合作页面的内容与配置</p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={saving || activeTab === 'header'} // Header saves automatically inside PageHeaderConfig
                    className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-70 disabled:bg-slate-400 disabled:shadow-none"
                >
                    {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    <span>{activeTab === 'header' ? '自动保存' : '保存当前配置'}</span>
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-6">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${activeTab === tab.id
                            ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                            }`}
                    >
                        <tab.icon size={18} />
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 flex-1 flex flex-col overflow-hidden">
                {activeTab === 'header' ? (
                    <div className="p-6 h-full overflow-y-auto">
                        <PageHeaderConfig pageName="cooperation" pageLabel="招商合作" />
                    </div>
                ) : activeTab === 'areas' ? (
                    <div className="p-6 h-full overflow-y-auto">
                        <div className="mb-4 text-sm text-slate-500">
                            配置"合作领域"卡片内容 (建议每行文本保持简短)
                        </div>
                        <ListEditor
                            items={areas}
                            onChange={setAreas}
                            onAdd={() => setAreas([...areas, { title: '新领域', icon: 'Briefcase', desc: '描述文本', color: 'text-blue-600' }])}
                            renderItem={(item, update) => (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-500">领域名称</label>
                                        <input
                                            value={item.title}
                                            onChange={e => update({ ...item, title: e.target.value })}
                                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-bold"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-500">图标 (Lucide Name)</label>
                                        <input
                                            value={item.icon}
                                            onChange={e => update({ ...item, icon: e.target.value })}
                                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                                        />
                                    </div>
                                    <div className="space-y-1 md:col-span-2">
                                        <label className="text-xs font-bold text-slate-500">描述文本</label>
                                        <input
                                            value={item.desc}
                                            onChange={e => update({ ...item, desc: e.target.value })}
                                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                                        />
                                    </div>
                                    <div className="space-y-1 md:col-span-2">
                                        <label className="text-xs font-bold text-slate-500">颜色类名 (Tailwind)</label>
                                        <input
                                            value={item.color}
                                            onChange={e => update({ ...item, color: e.target.value })}
                                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono text-slate-400"
                                        />
                                    </div>
                                </div>
                            )}
                        />
                    </div>
                ) : (
                    <>
                        <div className="p-4 border-b border-slate-50 bg-slate-50/50 flex justify-between items-center shrink-0">
                            <span className="text-sm font-bold text-slate-700">页面内容编辑</span>
                            <span className="text-xs text-slate-400 font-mono bg-white border border-slate-200 px-2 py-1 rounded">
                                Key: cooperation-intro
                            </span>
                        </div>
                        {loading ? (
                            <div className="flex-1 flex items-center justify-center">
                                <Loader2 className="animate-spin text-blue-500" size={32} />
                            </div>
                        ) : (
                            <div className="flex-1 overflow-hidden relative">
                                <RichEditor
                                    value={content}
                                    onChange={setContent}
                                    placeholder="请输入招商合作领域的详细介绍..."
                                    style={{ height: '100%' }}
                                />
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

