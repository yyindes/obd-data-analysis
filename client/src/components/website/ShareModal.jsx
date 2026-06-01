import { useState, useEffect } from 'react';
import { X, Copy, Check, MessageCircle, Link as LinkIcon, Smartphone } from 'lucide-react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';

export default function ShareModal({ isOpen, onClose, url, title }) {
    const [qrCode, setQrCode] = useState('');
    const [activeTab, setActiveTab] = useState('wechat'); // 'wechat' | 'link'
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (isOpen && url) {
            generateQR(url);
        }
    }, [isOpen, url]);

    const generateQR = async (text) => {
        try {
            const dataUrl = await QRCode.toDataURL(text, {
                width: 200,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#ffffff'
                }
            });
            setQrCode(dataUrl);
        } catch (err) {
            console.error(err);
        }
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(`${title}\n${url}`);
            setCopied(true);
            toast.success('链接已复制到剪贴板');
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            toast.error('复制失败');
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity" onClick={onClose} />

            <div className="relative bg-white rounded-2xl w-full max-w-sm shadow-2xl animate-fade-in-up overflow-hidden">
                {/* Header */}
                <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-slate-50/50">
                    <h3 className="font-bold text-slate-800">分享此内容</h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-slate-200/50 text-slate-400 hover:text-slate-600 transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-100">
                    <button
                        onClick={() => setActiveTab('wechat')}
                        className={`flex-1 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${activeTab === 'wechat' ? 'text-emerald-600 border-b-2 border-emerald-500 bg-emerald-50/30' : 'text-slate-500 hover:bg-slate-50'
                            }`}
                    >
                        <MessageCircle size={16} /> 微信分享
                    </button>
                    <button
                        onClick={() => setActiveTab('link')}
                        className={`flex-1 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${activeTab === 'link' ? 'text-blue-600 border-b-2 border-blue-500 bg-blue-50/30' : 'text-slate-500 hover:bg-slate-50'
                            }`}
                    >
                        <LinkIcon size={16} /> 复制链接
                    </button>
                </div>

                {/* Content */}
                <div className="p-8 min-h-[280px] flex flex-col items-center justify-center text-center">
                    {activeTab === 'wechat' ? (
                        <div className="animate-fade-in space-y-4">
                            <div className="w-48 h-48 bg-white border border-slate-200 rounded-xl p-2 shadow-sm mx-auto">
                                {qrCode ? (
                                    <img src={qrCode} alt="QR Code" className="w-full h-full" />
                                ) : (
                                    <div className="w-full h-full bg-slate-100 animate-pulse rounded"></div>
                                )}
                            </div>
                            <p className="text-sm text-slate-500">打开微信 "扫一扫" 分享到朋友圈</p>
                        </div>
                    ) : (
                        <div className="animate-fade-in w-full space-y-6">
                            <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-2xl flex items-center justify-center mx-auto mb-2">
                                <LinkIcon size={32} />
                            </div>
                            <div className="space-y-2">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">页面链接</p>
                                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm text-slate-600 break-all text-left font-mono leading-relaxed select-all">
                                    {url}
                                </div>
                            </div>
                            <button
                                onClick={handleCopy}
                                className={`w-full py-2.5 rounded-lg font-bold flex items-center justify-center gap-2 shadow-sm transition-all transform active:scale-95 ${copied
                                        ? 'bg-emerald-500 text-white shadow-emerald-200'
                                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-200'
                                    }`}
                            >
                                {copied ? <><Check size={18} /> 已复制</> : <><Copy size={18} /> 复制链接</>}
                            </button>
                        </div>
                    )}
                </div>

                {/* Footer quick links (optional) */}
                <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-center gap-6">
                    <div className="text-center group cursor-pointer" onClick={() => setActiveTab('wechat')}>
                        <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-emerald-600 mb-1 group-hover:scale-110 transition-transform shadow-sm">
                            <MessageCircle size={20} />
                        </div>
                        <span className="text-[10px] text-slate-500">微信</span>
                    </div>
                    <div className="text-center group cursor-pointer relative">
                        {/* QQ Link usually works on mobile or if PC client protocols are registered */}
                        <a
                            href={`http://connect.qq.com/widget/shareqq/index.html?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-blue-500 mb-1 group-hover:scale-110 transition-transform shadow-sm"
                        >
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8 0-4.41 3.59-8 8-8s8 3.59 8 8-3.59 8-8 8zm4.32-6.1c-.81 1.74-2.45 2.1-4.32 2.1-1.87 0-3.51-.36-4.32-2.1-.14-.29.13-.57.42-.48.97.29 2.52.58 3.9.58 1.39 0 2.94-.29 3.91-.58.29-.09.56.19.41.48z" /></svg>
                        </a>
                        <span className="text-[10px] text-slate-500">QQ</span>
                    </div>
                    <div className="text-center group cursor-pointer" onClick={() => { setActiveTab('link'); handleCopy(); }}>
                        <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-blue-400 mb-1 group-hover:scale-110 transition-transform shadow-sm">
                            <Smartphone size={20} />
                        </div>
                        <span className="text-[10px] text-slate-500">钉钉</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
