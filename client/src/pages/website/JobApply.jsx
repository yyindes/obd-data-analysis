import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import { websiteAPI, jobApplyAPI, uploadAPI } from '../../services/api';
import { ArrowLeft, Send, User, Phone, Mail, DollarSign, FileText, Upload, Loader2, CheckCircle, Paperclip, X } from 'lucide-react';
import toast from 'react-hot-toast';

export default function JobApply() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [disclosure, setDisclosure] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        email: '',
        expectedSalary: '',
        introduction: ''
    });

    const [resumeFile, setResumeFile] = useState(null);
    const [uploadProgress, setUploadProgress] = useState(0);

    useEffect(() => {
        window.scrollTo(0, 0);
        fetchDisclosure();
    }, [id]);

    const fetchDisclosure = async () => {
        try {
            setLoading(true);
            const res = await websiteAPI.getDisclosureDetail(id);
            const data = res.data || res;
            setDisclosure(data);
            document.title = `投递简历：${data.title} - 成都机动车环保技术有限公司`;
        } catch (error) {
            console.error('Fetch disclosure error:', error);
            toast.error('无法获取招聘信息');
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // 验证文件类型和大小
        const validTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ];
        const maxSize = 10 * 1024 * 1024; // 10MB

        if (!validTypes.includes(file.type)) {
            toast.error('请上传 PDF 或 Word 文档');
            return;
        }

        if (file.size > maxSize) {
            toast.error('文件大小不能超过 10MB');
            return;
        }

        setResumeFile(file);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.name.trim()) return toast.error('请输入姓名');
        if (!/^1[3-9]\d{9}$/.test(formData.phone)) return toast.error('请输入正确的手机号');
        if (!resumeFile) return toast.error('请上传您的简历附件');

        setSubmitting(true);
        try {
            // 1. 上传文件
            let resumeUrl = '';
            const uploadRes = await uploadAPI.uploadFile(resumeFile);
            resumeUrl = uploadRes.data.url;

            // 2. 提交申请
            await jobApplyAPI.submit({
                disclosureId: id,
                ...formData,
                resumeUrl,
                resumeFilename: resumeFile.name
            });

            setSuccess(true);
            toast.success('投递成功！');

            // 3秒后自动返回
            setTimeout(() => {
                navigate(`/website/disclosure/recruitment/${id}`);
            }, 3000);

        } catch (error) {
            console.error('Submit error:', error);
            toast.error(error.response?.data?.error || '投递失败，请稍后重试');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return (
        <WebsiteLayout>
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="animate-spin text-emerald-500" size={40} />
            </div>
        </WebsiteLayout>
    );

    if (!disclosure) return (
        <WebsiteLayout>
            <div className="min-h-screen flex flex-col items-center justify-center gap-4">
                <h2 className="text-2xl font-bold text-slate-800">招聘信息不存在</h2>
                <Link to="/website/disclosure" className="text-blue-600 hover:underline">返回列表</Link>
            </div>
        </WebsiteLayout>
    );

    if (success) return (
        <WebsiteLayout>
            <div className="min-h-screen flex items-center justify-center bg-slate-50 py-20 px-4">
                <div className="bg-white max-w-lg w-full rounded-3xl shadow-xl p-10 text-center space-y-6">
                    <div className="w-20 h-20 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mx-auto">
                        <CheckCircle size={40} />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800">投递成功！</h2>
                    <p className="text-slate-500">
                        我们已收到您投递给 <span className="text-emerald-600 font-bold">{disclosure.title}</span> 的简历。<br />
                        HR 将尽快进行筛选，请保持电话畅通。
                    </p>
                    <div className="pt-4">
                        <Link
                            to={`/website/disclosure/recruitment/${id}`}
                            className="inline-flex items-center justify-center px-8 py-3 bg-emerald-500 text-white rounded-xl font-medium hover:bg-emerald-600 transition-colors"
                        >
                            返回公告页
                        </Link>
                    </div>
                </div>
            </div>
        </WebsiteLayout>
    );

    return (
        <WebsiteLayout>
            <div className="min-h-screen bg-slate-50 py-12 md:py-20 px-4">
                <div className="max-w-3xl mx-auto">
                    {/* Header */}
                    <div className="mb-8">
                        <Link
                            to={`/website/disclosure/recruitment/${id}`}
                            className="inline-flex items-center gap-2 text-slate-500 hover:text-emerald-600 mb-4 transition-colors"
                        >
                            <ArrowLeft size={16} />
                            返回公告详情
                        </Link>
                        <h1 className="text-3xl font-black text-slate-900 mb-2">简历投递</h1>
                        <p className="text-slate-500 text-lg">
                            正在申请：<span className="text-emerald-600 font-bold">{disclosure.title}</span>
                        </p>
                    </div>

                    {/* Form Card */}
                    <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-100">
                        <div className="h-2 bg-gradient-to-r from-emerald-400 to-teal-500"></div>

                        <div className="p-8 md:p-12">
                            <form onSubmit={handleSubmit} className="space-y-8">
                                {/* 基本信息组 */}
                                <div className="space-y-6">
                                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 pb-2 border-b border-slate-100">
                                        <User className="text-emerald-500" size={20} />
                                        基本信息
                                    </h3>

                                    <div className="grid md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <label className="block text-sm font-medium text-slate-700">姓名 <span className="text-red-500">*</span></label>
                                            <input
                                                type="text"
                                                value={formData.name}
                                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                                                placeholder="您的真实姓名"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="block text-sm font-medium text-slate-700">手机号 <span className="text-red-500">*</span></label>
                                            <input
                                                type="tel"
                                                value={formData.phone}
                                                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                                                placeholder="用于接收面试通知"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="block text-sm font-medium text-slate-700">电子邮箱</label>
                                            <div className="relative">
                                                <Mail className="absolute left-4 top-3.5 text-slate-400" size={18} />
                                                <input
                                                    type="email"
                                                    value={formData.email}
                                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                                    className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                                                    placeholder="接收Offer或相关资料（选填）"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="block text-sm font-medium text-slate-700">期望薪资</label>
                                            <div className="relative">
                                                <DollarSign className="absolute left-4 top-3.5 text-slate-400" size={18} />
                                                <input
                                                    type="text"
                                                    value={formData.expectedSalary}
                                                    onChange={e => setFormData({ ...formData, expectedSalary: e.target.value })}
                                                    className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                                                    placeholder="例如：8k-12k"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* 附件上传组 */}
                                <div className="space-y-6">
                                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 pb-2 border-b border-slate-100">
                                        <Paperclip className="text-emerald-500" size={20} />
                                        简历附件
                                    </h3>

                                    <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center hover:border-emerald-400 transition-colors relative group">
                                        <input
                                            type="file"
                                            onChange={handleFileChange}
                                            accept=".pdf,.doc,.docx"
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                        />

                                        {!resumeFile ? (
                                            <div className="space-y-3">
                                                <div className="w-16 h-16 bg-white rounded-full shadow-sm flex items-center justify-center mx-auto text-emerald-500 group-hover:scale-110 transition-transform">
                                                    <Upload size={32} />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-slate-700 text-lg">点击上传或拖拽文件至此</p>
                                                    <p className="text-sm text-slate-500 mt-1">支持 PDF, Word (doc, docx) 格式，大小不超过 10MB</p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-center gap-4 bg-white p-4 rounded-xl shadow-sm border border-emerald-100 max-w-md mx-auto relative z-20">
                                                <div className="w-12 h-12 bg-red-50 text-red-500 rounded-lg flex items-center justify-center shrink-0">
                                                    <FileText size={24} />
                                                </div>
                                                <div className="text-left flex-1 min-w-0">
                                                    <p className="font-bold text-slate-800 truncate">{resumeFile.name}</p>
                                                    <p className="text-xs text-slate-500">{(resumeFile.size / 1024 / 1024).toFixed(2)} MB</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        setResumeFile(null);
                                                    }}
                                                    className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-red-500 transition-colors"
                                                >
                                                    <X size={20} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    <p className="text-xs text-red-500 text-center">* 必须上传简历附件才能提交申请</p>
                                </div>

                                {/* 自我介绍组 */}
                                <div className="space-y-6">
                                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 pb-2 border-b border-slate-100">
                                        <FileText className="text-emerald-500" size={20} />
                                        自我介绍 (选填)
                                    </h3>
                                    <textarea
                                        value={formData.introduction}
                                        onChange={e => setFormData({ ...formData, introduction: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all resize-none"
                                        rows={5}
                                        placeholder="简要描述您的核心优势..."
                                    ></textarea>
                                </div>

                                {/* 提交按钮 */}
                                <div className="pt-6">
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-lg py-4 rounded-xl shadow-lg shadow-emerald-200 hover:shadow-emerald-300 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none transition-all flex items-center justify-center gap-2"
                                    >
                                        {submitting ? (
                                            <>
                                                <Loader2 className="animate-spin" />
                                                提交中...
                                            </>
                                        ) : (
                                            <>
                                                <Send size={20} />
                                                确认投递简历
                                            </>
                                        )}
                                    </button>
                                    <p className="text-center text-xs text-slate-400 mt-4">
                                        点击提交即表示您同意我们存储和处理您的个人信息用于招聘流程
                                    </p>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </WebsiteLayout>
    );
}
