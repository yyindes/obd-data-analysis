import { useState, useEffect } from 'react';
import { Save, Loader2, Plus, Trash2, GripVertical, Building2, Users, Award, Target, MapPin, MonitorPlay, Network, Calendar, Upload, Link as LinkIcon, Phone, Mail, Image } from 'lucide-react';
import { websiteAPI, uploadAPI } from '../../../services/api';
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

// Helper: Image Upload Field
const ImageUploadField = ({ label, value, onChange, placeholder = "图片路径...", className = "" }) => {
    const [uploading, setUploading] = useState(false);
    const [id] = useState(() => `upload-${Math.random().toString(36).substr(2, 9)}`);

    const handleUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 2 * 1024 * 1024) return toast.error('图片不能超过 2MB');
        if (!file.type.startsWith('image/')) return toast.error('请选择图片文件');

        try {
            setUploading(true);
            const res = await uploadAPI.uploadFile(file);
            onChange(res.data.url);
            toast.success('上传成功');
        } catch (error) {
            console.error(error);
            toast.error('上传失败');
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className={`mb-4 ${className}`}>
            <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
            <div className="flex gap-2">
                <input
                    type="text"
                    value={value || ''}
                    onChange={e => onChange(e.target.value)}
                    className="flex-1 px-3 py-2 border rounded-lg text-sm border-slate-200 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    placeholder={placeholder}
                />
                <div className="relative">
                    <input
                        type="file"
                        accept="image/*"
                        onChange={handleUpload}
                        className="hidden"
                        id={id}
                    />
                    <label
                        className="flex items-center gap-1 px-4 py-2 bg-blue-50 text-blue-600 border border-blue-100 rounded-lg text-xs font-bold hover:bg-blue-600 hover:text-white cursor-pointer whitespace-nowrap h-full shadow-sm active:scale-95 transition-all"
                        htmlFor={id}
                    >
                        {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                        {uploading ? '上传中' : '上传Logo'}
                    </label>
                </div>
            </div>
        </div>
    );
};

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

export default function AboutManage() {
    const [activeTab, setActiveTab] = useState('intro');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    // Data States
    const [intro, setIntro] = useState('');
    const [structure, setStructure] = useState([]);
    const [timeline, setTimeline] = useState([]);
    const [honors, setHonors] = useState([]);
    const [partners, setPartners] = useState([]);
    const [contact, setContact] = useState({
        address: '',
        phone: '',
        email: '',
        mapUrl: ''
    });
    const [videos, setVideos] = useState([]);

    const tabs = [
        { id: 'header', label: '页面头部', icon: Image },
        { id: 'intro', label: '公司简介', icon: Building2 },
        { id: 'timeline', label: '发展历程', icon: Calendar },
        { id: 'structure', label: '组织架构', icon: Network },
        { id: 'partners', label: '合作伙伴', icon: Users },
        { id: 'honor', label: '公司荣誉', icon: Award },
        { id: 'contact', label: '联系我们', icon: MapPin },
        { id: 'video', label: '视频专区', icon: MonitorPlay },
    ];

    useEffect(() => {
        fetchData(activeTab);
    }, [activeTab]);

    // Template Data for About Us
    const templates = {
        intro: `<p><strong>成都机动车环保技术有限公司</strong> 成立于2020年3月31日，是成都市属全资国有企业，由成都市生态环境局委托管理。</p>
<p>作为成都市打造国家级移动源污染防治平台的重要载体，公司致力于提供专业的机动车排放检测、治理技术研究及大数据分析服务。</p>
<p>我们依托生态环境部机动车污染控制与模拟重点实验室（成都基地），拥有国内领先的检测设备和科研团队。</p>`,
        structure: [
            { title: '综合管理部', items: ['行政办公室', '人力资源', '财务管理'], icon: 'Users' },
            { title: '业务运营中心', items: ['轻型车测试中心', '重型车测试中心', '科研创新中心'], icon: 'Target', highlight: true },
            { title: '技术质量部', items: ['质量控制', '设备管理', '安全环保'], icon: 'CheckCircle' }
        ],
        timeline: [
            { year: '2020', title: '公司成立', desc: '成都机动车环保技术有限公司正式成立，成为成都市属国有企业' },
            { year: '2021', title: '实验室建设', desc: '生态环境部重点实验室(成都基地)启动建设' },
            { year: '2022', title: '设备进场', desc: '核心检测设备陆续进场安装调试' },
            { year: '2023', title: '投入运营', desc: '实验室正式投入运营，取得多项资质认定' },
            { year: '2024', title: '全面发展', desc: '六中心一平台全面运行，服务能力持续提升' },
        ],
        partners: [
            { name: '成都市生态环境局', logo: '' },
            { name: '中国汽车技术研究中心', logo: '' },
            { name: '清华大学苏州汽车研究院', logo: '' },
            { name: '四川大学', logo: '' }
        ],
        honor: [
            { year: '2023', title: 'CNAS认可实验室', desc: '检测能力国家认可' },
            { year: '2023', title: 'CMA资质认定', desc: '检验检测机构资质' },
            { year: '2022', title: '环保部认证机构', desc: '机动车排放检测资质' },
            { year: '2024', title: '高新技术企业', desc: '国家级认定' }
        ],
        contact: {
            address: '四川省成都市龙泉驿区成龙大道二段1666号\n(生态环境部机动车污染控制与模拟重点实验室成都基地)',
            phone: '028-XXXXXXXX',
            email: 'contact@cdept.com',
            mapUrl: ''
        },
        video: [
            { title: '成都机动车环保技术有限公司宣传片', date: '2024-01-01', views: 1205, url: '#' },
            { title: '实验室环境与设备展示', date: '2023-10-15', views: 850, url: '#' }
        ]
    };

    const fetchData = async (tab) => {
        setLoading(true);
        try {
            // Slug convention: about-{tab}
            const res = await websiteAPI.getPage(`about-${tab}`);
            if (res.data && res.data.content) {
                if (tab === 'intro') {
                    const content = res.data.content;
                    if (!content || content.trim() === '' || content.trim() === '<p><br></p>') {
                        setIntro(templates.intro);
                    } else {
                        setIntro(content);
                    }
                } else {
                    try {
                        const json = JSON.parse(res.data.content);
                        // Check if JSON result is "empty" based on type
                        let isEmpty = false;
                        if (Array.isArray(json) && json.length === 0) isEmpty = true;
                        if (!Array.isArray(json) && Object.keys(json).length === 0) isEmpty = true;

                        if (isEmpty) {
                            if (tab === 'structure') setStructure(templates.structure);
                            else if (tab === 'timeline') setTimeline(templates.timeline);
                            else if (tab === 'partners') setPartners(templates.partners);
                            else if (tab === 'honor') setHonors(templates.honor);
                            else if (tab === 'contact') setContact(templates.contact);
                            else if (tab === 'video') setVideos(templates.video);
                        } else {
                            switch (tab) {
                                case 'structure': setStructure(json); break;
                                case 'timeline': setTimeline(json); break;
                                case 'partners': setPartners(json); break;
                                case 'honor': setHonors(json); break;
                                case 'contact': setContact(json); break;
                                case 'video': setVideos(json); break;
                            }
                        }
                    } catch (e) {
                        // Parse error, use template
                        if (tab === 'structure') setStructure(templates.structure);
                        else if (tab === 'timeline') setTimeline(templates.timeline);
                        else if (tab === 'partners') setPartners(templates.partners);
                        else if (tab === 'honor') setHonors(templates.honor);
                        else if (tab === 'contact') setContact(templates.contact);
                        else if (tab === 'video') setVideos(templates.video);
                    }
                }
            } else {
                // No content, use template
                if (tab === 'intro') setIntro(templates.intro);
                else if (tab === 'structure') setStructure(templates.structure);
                else if (tab === 'timeline') setTimeline(templates.timeline);
                else if (tab === 'partners') setPartners(templates.partners);
                else if (tab === 'honor') setHonors(templates.honor);
                else if (tab === 'contact') setContact(templates.contact);
                else if (tab === 'video') setVideos(templates.video);
            }
        } catch (error) {
            // 404, use template
            if (tab === 'intro') setIntro(templates.intro);
            else if (tab === 'structure') setStructure(templates.structure);
            else if (tab === 'timeline') setTimeline(templates.timeline);
            else if (tab === 'partners') setPartners(templates.partners);
            else if (tab === 'honor') setHonors(templates.honor);
            else if (tab === 'contact') setContact(templates.contact);
            else if (tab === 'video') setVideos(templates.video);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            let contentToSave = '';
            let title = '关于我们';

            switch (activeTab) {
                case 'intro': contentToSave = intro; title = '公司简介'; break;
                case 'structure': contentToSave = JSON.stringify(structure); title = '组织架构'; break;
                case 'timeline': contentToSave = JSON.stringify(timeline); title = '发展历程'; break;
                case 'partners': contentToSave = JSON.stringify(partners); title = '合作伙伴'; break;
                case 'honor': contentToSave = JSON.stringify(honors); title = '公司荣誉'; break;
                case 'contact': contentToSave = JSON.stringify(contact); title = '联系我们'; break;
                case 'video': contentToSave = JSON.stringify(videos); title = '视频专区'; break;
            }

            await websiteAPI.savePage(`about-${activeTab}`, {
                title,
                content: contentToSave
            });
            toast.success('保存成功');
        } catch (error) {
            console.error(error);
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const renderContent = () => {
        if (loading && activeTab !== 'header') return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-blue-600" /></div>;

        switch (activeTab) {
            case 'header':
                return <PageHeaderConfig pageName="about" pageLabel="关于我们" />;
            case 'intro':
                return (
                    <div className="h-full flex flex-col">
                        <RichEditor value={intro} onChange={setIntro} style={{ height: '500px' }} />
                    </div>
                );
            case 'timeline':
                return (
                    <ListEditor
                        items={timeline}
                        onChange={setTimeline}
                        onAdd={() => setTimeline([...timeline, { year: new Date().getFullYear().toString(), title: '', desc: '' }])}
                        emptyText="暂无发展历程事件"
                        renderItem={(item, update) => (
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
                                <Field label="年份/时间点" className="md:col-span-1">
                                    <input type="text" value={item.year} onChange={e => update({ ...item, year: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="2024" />
                                </Field>
                                <Field label="事件标题" className="md:col-span-1">
                                    <input type="text" value={item.title} onChange={e => update({ ...item, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="公司成立" />
                                </Field>
                                <Field label="详细描述" className="md:col-span-2">
                                    <textarea value={item.desc} onChange={e => update({ ...item, desc: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} placeholder="事件详情描述..." />
                                </Field>
                            </div>
                        )}
                    />
                );
            case 'structure':
                return (
                    <ListEditor
                        items={structure}
                        onChange={setStructure}
                        onAdd={() => setStructure([...structure, { title: '', items: [], icon: 'Users' }])}
                        emptyText="暂无组织架构部门"
                        renderItem={(group, update) => (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <Field label="部门/中心名称">
                                        <input type="text" value={group.title} onChange={e => update({ ...group, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-bold" placeholder="综合管理部" />
                                    </Field>
                                    <Field label="图标 (Lucide Icon Name)">
                                        <div className="relative">
                                            <input type="text" value={group.icon || 'Users'} onChange={e => update({ ...group, icon: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="Users" />
                                            <a href="https://lucide.dev/icons" target="_blank" className="absolute right-2 top-2.5 text-xs text-blue-500 hover:underline">查图标</a>
                                        </div>
                                    </Field>
                                </div>
                                <Field label="下属科室/职能 (用逗号分隔)">
                                    <input
                                        type="text"
                                        value={Array.isArray(group.items) ? group.items.join('，') : group.items}
                                        onChange={e => update({ ...group, items: e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean) })}
                                        className="w-full px-3 py-2 border rounded-lg bg-white"
                                        placeholder="行政办公室，人力资源，财务管理"
                                    />
                                    <p className="text-xs text-slate-400 mt-1">输入多个子部门请用逗号分隔</p>
                                </Field>
                            </div>
                        )}
                    />
                );
            case 'partners':
                return (
                    <ListEditor
                        items={partners}
                        onChange={setPartners}
                        onAdd={() => setPartners([...partners, { name: '', logo: '' }])}
                        emptyText="暂无合作伙伴"
                        renderItem={(item, update) => (
                            <div className="flex gap-4 items-center">
                                <div className="w-16 h-16 bg-slate-100 rounded-lg flex items-center justify-center shrink-0 border border-slate-200">
                                    {item.logo ? <img src={item.logo} className="w-full h-full object-contain p-2" /> : <Users className="text-slate-300" />}
                                </div>
                                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Field label="合作伙伴名称">
                                        <input type="text" value={item.name} onChange={e => update({ ...item, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="某某科技有限公司" />
                                    </Field>
                                    <ImageUploadField
                                        label="Logo 图片"
                                        value={item.logo}
                                        onChange={url => update({ ...item, logo: url })}
                                        placeholder="上传图片或输入 URL"
                                    />
                                </div>
                            </div>
                        )}
                    />
                );
            case 'honor':
                return (
                    <ListEditor
                        items={honors}
                        onChange={setHonors}
                        onAdd={() => setHonors([...honors, { title: '', desc: '', year: new Date().getFullYear().toString() }])}
                        emptyText="暂无荣誉资质"
                        renderItem={(item, update) => (
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                <div className="md:col-span-2">
                                    <Field label="年份">
                                        <input type="text" value={item.year} onChange={e => update({ ...item, year: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                    </Field>
                                </div>
                                <div className="md:col-span-4">
                                    <Field label="荣誉标题">
                                        <input type="text" value={item.title} onChange={e => update({ ...item, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-bold" />
                                    </Field>
                                </div>
                                <div className="md:col-span-6">
                                    <Field label="描述">
                                        <input type="text" value={item.desc} onChange={e => update({ ...item, desc: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                    </Field>
                                </div>
                            </div>
                        )}
                    />
                );
            case 'video':
                return (
                    <ListEditor
                        items={videos}
                        onChange={setVideos}
                        onAdd={() => setVideos([...videos, { title: '', date: new Date().toISOString().split('T')[0], views: 0 }])}
                        emptyText="暂无视频"
                        renderItem={(item, update) => (
                            <div className="flex gap-4">
                                <div className="w-32 aspect-video bg-slate-900 rounded-lg flex items-center justify-center text-white shrink-0">
                                    <MonitorPlay />
                                </div>
                                <div className="flex-1 space-y-4">
                                    <Field label="视频标题">
                                        <input type="text" value={item.title} onChange={e => update({ ...item, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-bold" />
                                    </Field>
                                    <div className="grid grid-cols-3 gap-4">
                                        <Field label="发布日期">
                                            <input type="date" value={item.date} onChange={e => update({ ...item, date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                        </Field>
                                        <Field label="播放次数 (模拟)">
                                            <input type="number" value={item.views} onChange={e => update({ ...item, views: parseInt(e.target.value) || 0 })} className="w-full px-3 py-2 border rounded-lg" />
                                        </Field>
                                        <Field label="视频链接/ID">
                                            <input type="text" value={item.url} onChange={e => update({ ...item, url: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                        </Field>
                                    </div>
                                </div>
                            </div>
                        )}
                    />
                );
            case 'contact':
                return (
                    <div className="bg-white rounded-xl p-6 border border-slate-200 space-y-6 max-w-3xl">
                        <Field label="公司地址">
                            <div className="flex gap-2">
                                <MapPin className="text-slate-400 mt-2 shrink-0" size={20} />
                                <textarea
                                    value={contact.address}
                                    onChange={e => setContact({ ...contact, address: e.target.value })}
                                    className="w-full px-4 py-2 border rounded-lg"
                                    rows={3}
                                    placeholder="四川省成都市..."
                                />
                            </div>
                        </Field>
                        <div className="grid grid-cols-2 gap-6">
                            <Field label="联系电话">
                                <div className="flex gap-2 items-center">
                                    <Phone className="text-slate-400 shrink-0" size={20} />
                                    <input type="text" value={contact.phone} onChange={e => setContact({ ...contact, phone: e.target.value })} className="w-full px-4 py-2 border rounded-lg" placeholder="028-XXXXXXXX" />
                                </div>
                            </Field>
                            <Field label="商务邮箱">
                                <div className="flex gap-2 items-center">
                                    <Mail className="text-slate-400 shrink-0" size={20} />
                                    <input type="text" value={contact.email} onChange={e => setContact({ ...contact, email: e.target.value })} className="w-full px-4 py-2 border rounded-lg" placeholder="contact@example.com" />
                                </div>
                            </Field>
                        </div>
                        <Field label="地图链接 (可选)">
                            <div className="flex gap-2 items-center">
                                <LinkIcon className="text-slate-400 shrink-0" size={20} />
                                <input type="text" value={contact.mapUrl} onChange={e => setContact({ ...contact, mapUrl: e.target.value })} className="w-full px-4 py-2 border rounded-lg" placeholder="https://maps..." />
                            </div>
                        </Field>
                    </div>
                );
            default: return null;
        }
    };

    return (
        <div className="p-6 max-w-6xl mx-auto min-h-screen">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">关于我们 - 内容管理</h1>
                    <p className="text-slate-500 mt-1">管理官网"关于我们"页面的所有板块内容</p>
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
                {/* Sidebar Tabs */}
                <div className="lg:w-64 shrink-0 space-y-2">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all text-sm ${activeTab === tab.id
                                ? 'bg-white text-blue-600 shadow-md shadow-slate-100 border border-blue-100'
                                : 'text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent'
                                }`}
                        >
                            <tab.icon size={18} />
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content Area */}
                <div className="flex-1">
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 min-h-[600px]">
                        <div className="mb-6 flex items-center justify-between pb-4 border-b border-slate-50">
                            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                {(() => {
                                    const Icon = tabs.find(t => t.id === activeTab)?.icon || Building2;
                                    return <Icon size={20} className="text-blue-500" />;
                                })()}
                                {tabs.find(t => t.id === activeTab)?.label}
                            </h2>
                            <span className="text-xs text-slate-400 bg-slate-50 px-2 py-1 rounded">
                                数据存储 Key: about-{activeTab}
                            </span>
                        </div>
                        {renderContent()}
                    </div>
                </div>
            </div>
        </div>
    );
}
