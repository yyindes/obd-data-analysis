import { useState, useEffect } from 'react';
import {
    Terminal, Maximize2, RefreshCw, ExternalLink, X,
    Activity, ShieldCheck, Database, Cpu, HardDrive, Zap
} from 'lucide-react';

export default function LogDashboard() {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [loadProgress, setLoadProgress] = useState(0);
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);

        // 模拟加载效果以增加科技感
        const loading = setInterval(() => {
            setLoadProgress(prev => (prev >= 100 ? 100 : prev + 5));
        }, 50);

        return () => {
            clearInterval(timer);
            clearInterval(loading);
        };
    }, []);

    const toggleFullscreen = () => {
        setIsFullscreen(!isFullscreen);
    };

    const handleRefresh = () => {
        setLoadProgress(0);
        const iframe = document.getElementById('dozzle-iframe');
        if (iframe) iframe.src = iframe.src;
    };

    return (
        <div className={`flex flex-col h-[calc(100vh-115px)] min-h-[750px] bg-[#0a0a0f] text-cyan-400 font-mono transition-all duration-500 rounded-2xl overflow-hidden border border-cyan-900/50 shadow-[0_0_50px_rgba(0,183,255,0.1)] ${isFullscreen ? 'fixed inset-0 z-50 rounded-none h-screen' : 'relative'}`}>

            {/* 背景动态装饰：扫描线 */}
            <div className="absolute inset-0 pointer-events-none opacity-5 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-0" style={{ backgroundSize: '100% 2px, 3px 100%' }}></div>

            {/* 炫酷顶部栏 */}
            <div className="flex items-center justify-between px-6 py-4 bg-black/40 backdrop-blur-xl border-b border-cyan-900/30 relative z-10">
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <div className="p-2 bg-cyan-500/10 rounded-lg border border-cyan-500/30">
                            <Terminal size={24} className="animate-pulse" />
                        </div>
                        <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-[#0a0a0f] animate-ping"></div>
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-xl font-black tracking-tighter uppercase italic">Cyber-Log Center</h2>
                            <span className="text-[10px] bg-cyan-500/20 px-1.5 py-0.5 rounded border border-cyan-500/50 text-cyan-300">v1.2.0-PRO</span>
                        </div>
                        <p className="text-[10px] text-cyan-500/60 uppercase tracking-widest mt-0.5">Real-time Cluster Surveillance System</p>
                    </div>
                </div>

                {/* 模拟状态数值 */}
                <div className="hidden lg:flex items-center gap-8 text-xs">
                    <div className="flex flex-col items-end">
                        <span className="text-cyan-500/40 uppercase text-[9px]">Uptime</span>
                        <span className="font-bold">∞ 108:42:12</span>
                    </div>
                    <div className="flex flex-col items-end">
                        <span className="text-cyan-500/40 uppercase text-[9px]">System Clock</span>
                        <span className="font-bold text-cyan-200">{currentTime.toLocaleTimeString()}</span>
                    </div>
                    <div className="w-[1px] h-8 bg-cyan-900/30"></div>
                    <div className="flex gap-4">
                        <div className="flex flex-col items-center">
                            <Activity size={14} className="text-green-500 mb-0.5" />
                            <span className="text-[9px] opacity-60">CPU OK</span>
                        </div>
                        <div className="flex flex-col items-center">
                            <ShieldCheck size={14} className="text-blue-500 mb-0.5" />
                            <span className="text-[9px] opacity-60">AUTH SEC</span>
                        </div>
                        <div className="flex flex-col items-center">
                            <Database size={14} className="text-purple-500 mb-0.5" />
                            <span className="text-[9px] opacity-60">SYNCING</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={handleRefresh}
                        className="p-2 hover:bg-cyan-500/10 rounded-lg transition-colors border border-transparent hover:border-cyan-500/30 group"
                        title="重置连接"
                    >
                        <RefreshCw size={18} className="group-hover:rotate-180 transition-transform duration-700" />
                    </button>
                    <button
                        onClick={toggleFullscreen}
                        className="p-2 hover:bg-cyan-500/10 rounded-lg transition-colors border border-transparent hover:border-cyan-500/30"
                        title={isFullscreen ? "退出全屏" : "全屏指挥模式"}
                    >
                        <Maximize2 size={18} />
                    </button>
                    <a
                        href="/dozzle/"
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 hover:bg-cyan-500/10 rounded-lg transition-colors border border-transparent hover:border-cyan-500/30 text-cyan-400"
                        title="新窗口打开"
                    >
                        <ExternalLink size={18} />
                    </a>
                </div>
            </div>

            {/* 进度条装饰 */}
            <div className="h-[2px] w-full bg-cyan-950 relative z-10 overflow-hidden">
                <div
                    className="h-full bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_10px_#00e5ff] transition-all duration-300"
                    style={{ width: `${loadProgress}%` }}
                ></div>
            </div>

            {/* 主内容区（带流光边框动画） */}
            <div className={`flex-1 relative z-10 p-1 flex flex-col bg-black/20`}>

                {/* 装饰边角 */}
                <div className="absolute top-2 left-2 w-8 h-8 border-t-2 border-l-2 border-cyan-500/30 pointer-events-none"></div>
                <div className="absolute bottom-2 right-2 w-8 h-8 border-b-2 border-r-2 border-cyan-500/30 pointer-events-none"></div>

                <div className="flex-1 rounded-xl overflow-hidden border border-cyan-900/20 shadow-inner">
                    <iframe
                        id="dozzle-iframe"
                        src="/dozzle/"
                        className="w-full h-full border-none opacity-90 hover:opacity-100 transition-opacity duration-300"
                        title="Dozzle Logs"
                    ></iframe>
                </div>

                {/* 底部信息栏 */}
                <div className="px-4 py-2 flex items-center justify-between text-[10px] text-cyan-500/40 uppercase tracking-tighter">
                    <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1"><Zap size={10} /> Edge Tunnel: Active</span>
                        <span className="flex items-center gap-1"><Cpu size={10} /> 56 Cores Engaged</span>
                        <span className="flex items-center gap-1"><HardDrive size={10} /> 767GB Memory Pool</span>
                    </div>
                    <div>
                        Connection Status: <span className="text-green-500/70 font-bold italic">Encrypted (AES-256)</span>
                    </div>
                </div>
            </div>

            {/* 全屏退出按钮（仅在全屏模式下显示） */}
            {isFullscreen && (
                <button
                    onClick={toggleFullscreen}
                    className="fixed bottom-8 right-8 p-4 bg-cyan-600/20 backdrop-blur-md border border-cyan-400 text-cyan-400 rounded-full hover:bg-cyan-600/40 transition-all z-[60] shadow-[0_0_20px_rgba(0,183,255,0.4)]"
                >
                    <X size={24} />
                </button>
            )}

            <style jsx>{`
                @keyframes flux {
                    0%, 100% { text-shadow: 0 0 5px #00e5ff, 0 0 10px #00e5ff; }
                    50% { text-shadow: 0 0 2px #00e5ff, 0 0 5px #00e5ff; }
                }
                .tracking-tighter { animation: flux 2s infinite; }
            `}</style>
        </div>
    );
}
