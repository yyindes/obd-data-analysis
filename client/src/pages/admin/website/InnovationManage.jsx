import { useState, useEffect } from 'react';
import { Save, Loader2, Zap, Award, Users, Image, Layers, Database } from 'lucide-react';
import ListEditor from '../../../components/admin/ListEditor';
import { websiteAPI } from '../../../services/api';
import toast from 'react-hot-toast';
import RichEditor from '../../../components/common/RichEditor';
import PageHeaderConfig from '../../../components/admin/PageHeaderConfig';

export default function InnovationManage() {
    const [activeTab, setActiveTab] = useState('platform');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [contentMap, setContentMap] = useState({
        'platform': '',
        'achievement': '',
        'team': ''
    });
    const [areas, setAreas] = useState([]); // Structured Research Areas

    const tabs = [
        { id: 'header', label: '页面头部', icon: Image, desc: '配置页面标题和背景图' },
        { id: 'platform', label: '科研平台', icon: Zap, desc: '实验室与研究平台介绍' },
        { id: 'areas', label: '研究领域', icon: Layers, desc: '重点研究方向配置' }, // New Tab
        { id: 'achievement', label: '创新成果', icon: Award, desc: '专利、奖项与成果展示' },
        { id: 'team', label: '科研团队', icon: Users, desc: '专家团队介绍' },
    ];

    useEffect(() => {
        fetchAll();
    }, []);

    // Template Data for Innovation
    const templates = {
        platform: `<h3>国家环境保护机动车污染控制与模拟重点实验室（成都基地）</h3><p>拥有<strong>整车排放、发动机排放、蒸发排放、车载排放（PEMS）</strong>等全套先进检测设备，具备国六及以上排放标准检测能力。</p><p>实验室致力于机动车污染控制技术研究、排放标准制定验证及检测技术研发。</p>`,
        achievement: `<h3>主要科研成果</h3><ul><li>获得省部级科技进步奖 <strong>3</strong> 项</li><li>承担国家及省市级科研课题 <strong>10+</strong> 项</li><li>通过 <strong>CNAS</strong> 及 <strong>CMA</strong> 资质认证</li><li>拥有发明专利及软著 <strong>20+</strong> 项</li></ul>`,
        team: `<h3>专家团队</h3><p>公司拥有一支由<strong>行业专家、博士、硕士</strong>组成的高水平科研检测团队。</p><ul><li>高级工程师：5人</li><li>硕士及以上学历：12人</li><li>专业检测技术人员：30+人</li></ul>`
    };

    const fetchAll = async () => {
        setLoading(true);
        try {
            const newContentMap = { ...contentMap };
            await Promise.all(tabs.map(async (tab) => {
                try {
                    const res = await websiteAPI.getPage(`innovation-${tab.id}`);
                    if (res.data && res.data.content) {
                        const content = res.data.content;
                        // Check if content is effectively empty rich text <p><br></p>
                        if (!content || content.trim() === '' || content.trim() === '<p><br></p>') {
                            newContentMap[tab.id] = templates[tab.id];
                        } else {
                            newContentMap[tab.id] = content;
                        }
                    } else {
                        newContentMap[tab.id] = templates[tab.id];
                    }
                } catch (e) {
                    newContentMap[tab.id] = templates[tab.id];
                }
            }));


            // Fetch Areas
            try {
                const res = await websiteAPI.getPage('innovation-areas');
                if (res.data && res.data.content) {
                    setAreas(JSON.parse(res.data.content));
                }
            } catch (e) {
                // Fallback default
                setAreas([
                    { icon: 'CloudRain', title: '大气环境化学', desc: '研究大气污染物的来源、转化及归趋机制', color: 'from-cyan-500 to-blue-500' },
                    { icon: 'Activity', title: '机动车排放控制', desc: '先进发动机燃烧与排放控制技术研究', color: 'from-indigo-500 to-purple-500' },
                    { icon: 'Layers', title: '环境监测技术', desc: '新型环境监测仪器设备的研发与应用', color: 'from-emerald-500 to-teal-500' },
                    { icon: 'Database', title: '大数据应用', desc: '基于大数据的环境质量预报预警模型研究', color: 'from-orange-500 to-red-500' },
                ]);
            }

            setContentMap(newContentMap);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const slug = `innovation-${activeTab}`;
            if (activeTab === 'areas') {
                await websiteAPI.savePage(slug, {
                    title: '研究领域配置',
                    content: JSON.stringify(areas)
                });
            } else {
                const titleMap = {
                    'platform': '科研平台',
                    'achievement': '创新成果',
                    'team': '科研团队'
                };
                await websiteAPI.savePage(slug, {
                    title: titleMap[activeTab],
                    content: contentMap[activeTab]
                });
            }
            toast.success('保存成功');
        } catch (error) {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const handleContentChange = (val) => {
        setContentMap(prev => ({ ...prev, [activeTab]: val }));
    };

    return (
        <div className="p-6 max-w-6xl mx-auto min-h-screen">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">科技创新 - 内容管理</h1>
                    <p className="text-slate-500 mt-1">管理科研平台、创新成果及团队介绍</p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-70"
                >
                    {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    <span>保存当前板块</span>
                </button>
            </div>

            <div className="flex flex-col lg:flex-row gap-8">
                {/* Sidebar */}
                <div className="lg:w-64 shrink-0 space-y-2">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${activeTab === tab.id
                                ? 'bg-white text-blue-600 shadow-md shadow-slate-100 border border-blue-100'
                                : 'text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent'
                                }`}
                        >
                            <tab.icon size={20} className="shrink-0" />
                            <div>
                                <div className="font-medium text-sm">{tab.label}</div>
                                <div className="text-xs opacity-70 truncate w-32">{tab.desc}</div>
                            </div>
                        </button>
                    ))}
                </div>

                {/* Editor */}
                <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col min-h-[600px]">
                    <div className="mb-4 pb-4 border-b border-slate-50 flex justify-between items-center">
                        <h2 className="text-lg font-bold text-slate-800">
                            {tabs.find(t => t.id === activeTab)?.label}
                        </h2>
                        <span className="text-xs text-slate-400 font-mono bg-slate-50 px-2 py-1 rounded">
                            Key: innovation-{activeTab}
                        </span>
                    </div>

                    {loading ? (
                        <div className="flex-1 flex items-center justify-center">
                            <Loader2 className="animate-spin text-blue-500" size={32} />
                        </div>
                    ) : activeTab === 'header' ? (
                        <PageHeaderConfig pageName="innovation" pageLabel="科技创新" />
                    ) : activeTab === 'areas' ? (
                        <div className="h-full overflow-y-auto pr-2">
                            <div className="mb-4 text-sm text-slate-500">
                                配置"重点研究领域"卡片内容。图标请使用Lucide React Icon名称。
                            </div>
                            <ListEditor
                                items={areas}
                                onChange={setAreas}
                                onAdd={() => setAreas([...areas, { icon: 'Zap', title: '新领域', desc: '描述文本', color: 'from-blue-500 to-cyan-500' }])}
                                renderItem={(item, update) => (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-500">领域名称</label>
                                            <input value={item.title} onChange={e => update({ ...item, title: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-bold" />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-500">图标 (Lucide Name)</label>
                                            <input value={item.icon} onChange={e => update({ ...item, icon: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono" />
                                        </div>
                                        <div className="space-y-1 md:col-span-2">
                                            <label className="text-xs font-bold text-slate-500">描述文本</label>
                                            <input value={item.desc} onChange={e => update({ ...item, desc: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                                        </div>
                                        <div className="space-y-1 md:col-span-2">
                                            <label className="text-xs font-bold text-slate-500">渐变色类名 (e.g. from-blue-500 to-cyan-500)</label>
                                            <input value={item.color} onChange={e => update({ ...item, color: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono text-slate-400" />
                                        </div>
                                    </div>
                                )}
                            />
                        </div>
                    ) : (
                        <RichEditor
                            value={contentMap[activeTab]}
                            onChange={handleContentChange}
                            placeholder={`请输入${tabs.find(t => t.id === activeTab)?.label}的内容...`}
                            style={{ height: '500px' }}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
