import { useState, useEffect } from 'react';
import { Save, Loader2, Microscope, Gauge, FileText, Plus, Trash2, ChevronRight, Image as ImageIcon, Image } from 'lucide-react';
import { websiteAPI } from '../../../services/api';
import toast from 'react-hot-toast';
import RichEditor from '../../../components/common/RichEditor';
import PageHeaderConfig from '../../../components/admin/PageHeaderConfig';

// Helper: Simple Field Input
const Field = ({ label, children, className = "" }) => (
    <div className={`mb-4 ${className}`}>
        <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
        {children}
    </div>
);

// Helper: JSON List Editor
const ListEditor = ({ items, onChange, renderItem, onAdd, emptyText = "暂无数据" }) => {
    return (
        <div className="space-y-4">
            {items.map((item, index) => (
                <div key={index} className="bg-slate-50 p-4 rounded-xl border border-slate-200 relative group transition-all hover:border-blue-200 hover:shadow-sm">
                    <button
                        onClick={() => onChange(items.filter((_, i) => i !== index))}
                        className="absolute top-2 right-2 p-1.5 bg-white rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors shadow-sm opacity-0 group-hover:opacity-100"
                        title="删除"
                    >
                        <Trash2 size={16} />
                    </button>
                    {renderItem(item, (newItem) => {
                        const newItems = [...items];
                        newItems[index] = newItem;
                        onChange(newItems);
                    }, index)}
                </div>
            ))}
            {items.length === 0 && (
                <div className="text-center py-12 text-slate-400 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                    <p>{emptyText}</p>
                </div>
            )}
            <button
                onClick={onAdd}
                className="w-full py-3 border-2 border-dashed border-blue-200 text-blue-600 rounded-xl hover:bg-blue-50 transition-colors flex items-center justify-center gap-2 font-bold"
            >
                <Plus size={18} /> 添加项目
            </button>
        </div>
    );
};

export default function TestingManage() {
    const [activeTab, setActiveTab] = useState('scope');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    // Data States
    const [labs, setLabs] = useState([]); // For 'scope'
    const [equipment, setEquipment] = useState([]); // For 'equipment'
    const [standardDesc, setStandardDesc] = useState(''); // For 'standard' (keep as Rich Text or make structured?) -> Let's keep Standard as Rich Text for flexibility as it was mainly text + grid before, but maybe structured is better for the Qualifications?
    // Actually, looking at Testing.jsx, 'standard' has qualifications (Array) and standards list (Array). Let's make it structured to preserve the design.
    const [qualifications, setQualifications] = useState([]);
    const [standardsList, setStandardsList] = useState([]);

    // We will store 'standard' as a JSON object: { qualifications: [], standardsList: [] }
    // Or just use two separate keys? No, stick to existing slug 'testing-standard'.

    const tabs = [
        { id: 'header', label: '页面头部', icon: Image, desc: '配置页面标题和背景图' },
        { id: 'scope', label: '检测能力', icon: Microscope, desc: '实验室列表 (轻型/重型...)' },
        { id: 'equipment', label: '先进设备', icon: Gauge, desc: '主要检测设备清单' },
        { id: 'standard', label: '资质标准', icon: FileText, desc: '资质认证与执行标准' },
    ];

    useEffect(() => {
        fetchAll();
    }, []);

    const fetchAll = async () => {
        setLoading(true);
        try {
            // Fetch Scope (Labs)
            try {
                const resScope = await websiteAPI.getPage('testing-scope');
                if (resScope.data?.content) {
                    try {
                        const json = JSON.parse(resScope.data.content);
                        if (Array.isArray(json) && json.length > 0) {
                            setLabs(json);
                        } else {
                            // Empty array or invalid, use template
                            setLabs(templates.scope);
                        }
                    } catch {
                        // Parse failed (maybe rich text?), check if content is meaningful
                        const content = resScope.data.content.trim();
                        if (!content || content === '<p><br></p>') {
                            setLabs(templates.scope);
                        } else {
                            // Treat as empty so user can start fresh or maybe we shouldn't overwrite if it's existing rich text?
                            // But user wants "add these data", so safest is to populate if it looks broken/empty.
                            // Actually, let's just clear it to empty if it is rich text, OR do we support rich text editing here?
                            // No, this editor only supports ListEditor. If it's Rich Text, we can't edit it here easily. 
                            // So let's overwrite with template if it's rich text, assuming migration.
                            // BUT wait, if we overwrite, user loses data.
                            // Safest: If empty, use template. If populated (even rich text), assume empty array for now (user can see it's clear).
                            // User asked to "add these data", implying it's empty now.
                            setLabs([]);
                        }
                    }
                } else {
                    // No content found (404-like), use template
                    setLabs(templates.scope);
                }
            } catch {
                setLabs(templates.scope);
            }

            // Fetch Equipment
            try {
                const resEq = await websiteAPI.getPage('testing-equipment');
                if (resEq.data?.content) {
                    try {
                        const json = JSON.parse(resEq.data.content);
                        if (Array.isArray(json) && json.length > 0) setEquipment(json);
                        else setEquipment(templates.equipment);
                    } catch { setEquipment(templates.equipment); } // Aggressive auto-fill for equipment
                } else {
                    setEquipment(templates.equipment);
                }
            } catch { setEquipment(templates.equipment); }

            // Fetch Standard
            try {
                const resStd = await websiteAPI.getPage('testing-standard');
                if (resStd.data?.content) {
                    try {
                        const json = JSON.parse(resStd.data.content);
                        if (json.qualifications && json.qualifications.length > 0) setQualifications(json.qualifications);
                        else setQualifications(templates.standard.qualifications);

                        if (json.standardsList && json.standardsList.length > 0) setStandardsList(json.standardsList);
                        else setStandardsList(templates.standard.standardsList);
                    } catch {
                        setQualifications(templates.standard.qualifications);
                        setStandardsList(templates.standard.standardsList);
                    }
                } else {
                    setQualifications(templates.standard.qualifications);
                    setStandardsList(templates.standard.standardsList);
                }
            } catch {
                setQualifications(templates.standard.qualifications);
                setStandardsList(templates.standard.standardsList);
            }

        } finally {
            setLoading(false);
        }
    };

    // Template Data
    const templates = {
        scope: [
            {
                title: '轻型整车试验室',
                desc: '配备先进的底盘测功机和排放分析系统，可进行轻型汽车全项目排放测试。',
                features: ['新车型式认证检测', '在用车排放检测', '油耗及能耗测试', 'OBD检测'],
                specs: ['底盘测功机：4WD', '排放分析仪：HORIBA MEXA系列', '测试标准：国六a/b'],
                image: 'https://images.unsplash.com/photo-1581093458791-9f3c3ac7f1be?w=600'
            },
            {
                title: '密闭蒸发试验室',
                desc: '专业进行汽车燃油蒸发排放测试，符合国六标准要求。',
                features: ['蒸发排放测试', '加油排放测试', '热浸测试', '昼间换气测试'],
                specs: ['容积：30m³', '温度控制精度：±0.5℃', '测试标准：GB18352.6'],
                image: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=600'
            },
            {
                title: '发动机试验室',
                desc: '重型柴油发动机排放检测与研发，配备AVL发动机测试台架。',
                features: ['稳态循环试验(ESC)', '瞬态循环试验(ETC)', 'RDE道路实测', 'DPF再生测试'],
                specs: ['测功机功率：500kW', '排放分析：AVL AMA i60', '测试标准：国六'],
                image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600'
            },
            {
                title: '重型整车试验室',
                desc: '专业进行重型商用车整车排放检测与认证。',
                features: ['PEMS便携式排放测试', '整车排放检测', '远程监控系统测试', 'OBD诊断测试'],
                specs: ['PEMS设备：HORIBA OBS-ONE', '测试道路：符合国标要求', '监控平台：自主研发'],
                image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600'
            }
        ],
        equipment: [
            { name: '底盘测功机 48 inches', desc: '模拟道路行驶阻力' },
            { name: '全流稀释取样系统', desc: 'CVS流量控制' },
            { name: '五组分排放分析仪', desc: '高精度气体分析' },
            { name: '颗粒物计数器(PN)', desc: '微小颗粒物数量测量' },
            { name: 'HORIBA OBS-ONE', desc: '便携式排放测试系统(PEMS)' },
            { name: '环境模拟舱', desc: '温度/湿度/光照模拟' }
        ],
        standard: {
            qualifications: [
                { icon: 'Award', title: 'CNAS认可实验室', desc: '中国合格评定国家认可委员会认可' },
                { icon: 'Shield', title: 'CMA资质认定', desc: '检验检测机构资质认定证书' },
                { icon: 'Gauge', title: '环保部认证', desc: '机动车排放检验机构资质' },
                { icon: 'Zap', title: '高新技术企业', desc: '国家高新技术企业认定' },
            ],
            standardsList: [
                'GB 18352.6-2016 轻型汽车污染物排放限值',
                'GB 17691-2018 重型柴油车污染物排放限值',
                'GB 3847-2018 柴油车污染物排放限值',
                'GB 18285-2018 汽油车污染物排放限值',
                'HJ 1237-2021 机动车排放定期检验规范',
                'JJF 1221-2009 汽车排气分析仪校准规范'
            ]
        }
    };

    const loadTemplate = () => {
        if (!confirm('确定要加载演示数据吗？这将覆盖当前未保存的编辑内容。')) return;

        if (activeTab === 'scope') setLabs(templates.scope);
        else if (activeTab === 'equipment') setEquipment(templates.equipment);
        else if (activeTab === 'standard') {
            setQualifications(templates.standard.qualifications);
            setStandardsList(templates.standard.standardsList);
        }
        toast.success('演示数据加载成功，请记得点击保存');
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            let contentToSave = '';
            let title = '';

            if (activeTab === 'scope') {
                contentToSave = JSON.stringify(labs);
                title = '检测能力';
            } else if (activeTab === 'equipment') {
                contentToSave = JSON.stringify(equipment);
                title = '先进设备';
            } else if (activeTab === 'standard') {
                contentToSave = JSON.stringify({ qualifications, standardsList });
                title = '资质标准';
            }

            await websiteAPI.savePage(`testing-${activeTab}`, {
                title,
                content: contentToSave
            });
            toast.success('保存成功');
        } catch (error) {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const renderContent = () => {
        switch (activeTab) {
            case 'header':
                return <PageHeaderConfig pageName="testing" pageLabel="检验检测" />;
            case 'scope':
                return (
                    <ListEditor
                        items={labs}
                        onChange={setLabs}
                        onAdd={() => setLabs([...labs, { title: '新试验室', desc: '', features: [], specs: [], image: '' }])}
                        emptyText="暂无试验室配置"
                        renderItem={(lab, update) => (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-4">
                                    <Field label="试验室名称">
                                        <input type="text" value={lab.title} onChange={e => update({ ...lab, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-bold" />
                                    </Field>
                                    <Field label="描述">
                                        <textarea value={lab.desc} onChange={e => update({ ...lab, desc: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={3} />
                                    </Field>
                                    <Field label="图片URL">
                                        <div className="flex gap-2">
                                            <input type="text" value={lab.image} onChange={e => update({ ...lab, image: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                        </div>
                                    </Field>
                                </div>
                                <div className="space-y-4">
                                    <Field label="检测项目 (逗号分隔)">
                                        <textarea
                                            value={Array.isArray(lab.features) ? lab.features.join(',') : lab.features}
                                            onChange={e => update({ ...lab, features: e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean) })}
                                            className="w-full px-3 py-2 border rounded-lg font-mono text-sm"
                                            rows={3}
                                            placeholder="项目1, 项目2..."
                                        />
                                    </Field>
                                    <Field label="关键参数 (逗号分隔)">
                                        <textarea
                                            value={Array.isArray(lab.specs) ? lab.specs.join(',') : lab.specs}
                                            onChange={e => update({ ...lab, specs: e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean) })}
                                            className="w-full px-3 py-2 border rounded-lg font-mono text-sm"
                                            rows={3}
                                            placeholder="参数1, 参数2..."
                                        />
                                    </Field>
                                </div>
                            </div>
                        )}
                    />
                );
            case 'equipment':
                return (
                    <ListEditor
                        items={equipment}
                        onChange={setEquipment}
                        onAdd={() => setEquipment([...equipment, { name: '', desc: 'Professional Equipment' }])}
                        emptyText="暂无设备清单"
                        renderItem={(item, update) => (
                            <div className="flex gap-4 items-center">
                                <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center shrink-0">
                                    <Gauge className="text-slate-400" />
                                </div>
                                <div className="flex-1 grid md:grid-cols-2 gap-4">
                                    <Field label="设备名称" className="mb-0">
                                        <input type="text" value={item.name} onChange={e => update({ ...item, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-bold" />
                                    </Field>
                                    <Field label="英文描述/备注" className="mb-0">
                                        <input type="text" value={item.desc} onChange={e => update({ ...item, desc: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                    </Field>
                                </div>
                            </div>
                        )}
                    />
                );
            case 'standard':
                return (
                    <div className="space-y-8">
                        <div>
                            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <Award className="text-blue-500" size={20} /> 资质认证
                            </h3>
                            <ListEditor
                                items={qualifications}
                                onChange={setQualifications}
                                onAdd={() => setQualifications([...qualifications, { title: '', desc: '', icon: 'Award' }])}
                                renderItem={(qual, update) => (
                                    <div className="flex gap-4">
                                        <div className="flex-1 grid md:grid-cols-2 gap-4">
                                            <Field label="资质名称" className="mb-0">
                                                <input type="text" value={qual.title} onChange={e => update({ ...qual, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-bold" />
                                            </Field>
                                            <Field label="描述" className="mb-0">
                                                <input type="text" value={qual.desc} onChange={e => update({ ...qual, desc: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                            </Field>
                                        </div>
                                    </div>
                                )}
                            />
                        </div>
                        <div className="border-t border-slate-100 pt-8">
                            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <FileText className="text-blue-500" size={20} /> 执行标准
                            </h3>
                            <ListEditor
                                items={standardsList}
                                onChange={setStandardsList}
                                onAdd={() => setStandardsList([...standardsList, ''])}
                                renderItem={(std, update) => (
                                    <input
                                        type="text"
                                        value={std}
                                        onChange={e => update(e.target.value)}
                                        className="w-full px-4 py-3 border rounded-lg font-mono text-sm bg-slate-50 focus:bg-white transition-colors"
                                        placeholder="例如：GB 18352.6-2016 轻型汽车污染物排放限值"
                                    />
                                )}
                            />
                        </div>
                    </div>
                );
            default: return null;
        }
    }

    return (
        <div className="p-6 max-w-6xl mx-auto min-h-screen">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">检验检测 - 内容管理</h1>
                    <p className="text-slate-500 mt-1">管理检测能力、设备展示及资质标准内容</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={loadTemplate}
                        className="px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-all font-medium text-sm"
                    >
                        加载演示数据
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-70"
                    >
                        {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                        <span>保存当前板块</span>
                    </button>
                </div>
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
                            Key: testing-{activeTab} (Structured JSON)
                        </span>
                    </div>

                    {loading ? (
                        <div className="flex-1 flex items-center justify-center">
                            <Loader2 className="animate-spin text-blue-500" size={32} />
                        </div>
                    ) : renderContent()}
                </div>
            </div>
        </div>
    );
}
