import { useState, useEffect } from 'react';
import { Save, Loader2, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { websiteAPI } from '../../../services/api';
import toast from 'react-hot-toast';
import RichEditor from '../../../components/common/RichEditor';

export default function PageEditor({ title, slug }) {
    const navigate = useNavigate();
    const [content, setContent] = useState('');
    const [pageTitle, setPageTitle] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchPage();
    }, [slug]);

    const fetchPage = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getPage(slug);
            // If page exists, populate content
            if (res.data) {
                setContent(res.data.content || '');
                setPageTitle(res.data.title || title);
            }
        } catch (error) {
            // 404 is expected for new pages, just use default title
            if (error.response?.status !== 404) {
                toast.error('加载页面内容失败');
            } else {
                setPageTitle(title);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            await websiteAPI.savePage(slug, {
                title: pageTitle,
                content: content
            });
            toast.success('保存成功');
        } catch (error) {
            toast.error('保存失败');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-screen">
                <Loader2 className="animate-spin text-blue-600" size={32} />
            </div>
        );
    }

    return (
        <div className="p-6 max-w-5xl mx-auto h-[calc(100vh-64px)] flex flex-col">
            <div className="flex justify-between items-center mb-6 shrink-0">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors">
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">{title}</h1>
                        <p className="text-slate-500">编辑单页内容</p>
                    </div>
                </div>
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-70"
                >
                    {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                    发布更新
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex-1 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-slate-100 bg-slate-50">
                    <label className="block text-sm font-bold text-slate-700 mb-1">页面标题</label>
                    <input
                        type="text"
                        value={pageTitle}
                        onChange={(e) => setPageTitle(e.target.value)}
                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                        placeholder="请输入页面标题"
                    />
                </div>
                <div className="flex-1 p-0 relative overflow-y-auto">
                    <RichEditor
                        value={content}
                        onChange={setContent}
                        placeholder="请输入页面内容..."
                        style={{ height: 'calc(100% - 42px)', marginBottom: 0 }}
                    />
                </div>
                <div className="p-2 text-xs text-slate-400 bg-slate-50 border-t border-slate-100 text-right">
                    支持所见即所得 (Rich Text)
                </div>
            </div>
        </div>
    );
}
