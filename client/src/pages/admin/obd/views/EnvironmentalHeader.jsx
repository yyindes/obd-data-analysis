import React from 'react';
import { Map, Flame, Activity, AlertTriangle, Fuel, Calendar } from 'lucide-react';
import { useOBD } from '../context/OBDContext';

/**
 * Consolidated header for Environmental sub-views
 * P1: Enhanced with global date controls and improved styling
 */
const EnvironmentalHeader = ({ currentView, onViewChange, children, showDateControls = true }) => {
    const { globalDateRange, setGlobalDateRange, config } = useOBD();

    const tabs = [
        { id: 'trajectory', label: '行驶轨迹', icon: Map },
        { id: 'heatmap', label: '排放热力图', icon: Flame },
        { id: 'efficiency', label: '转化效率', icon: Activity },
        { id: 'compliance', label: '合规预警', icon: AlertTriangle },
        { id: 'stations', label: '黑站点识别', icon: Fuel },
    ];

    return (
        <div className="bg-slate-900/50 p-2 rounded-2xl border border-white/10 backdrop-blur-md mb-4 flex flex-wrap items-center justify-between gap-4 shrink-0 shadow-lg shadow-black/20">
            {/* Left Sides: Sub-Navigation Tabs */}
            <div className="flex gap-1 p-1 bg-slate-950/40 rounded-xl border border-white/5">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => onViewChange(tab.id)}
                        className={`
                            px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap
                            ${currentView === tab.id
                                ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-900/50 ring-1 ring-cyan-400/30'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'}
                        `}
                    >
                        <tab.icon size={14} />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Center: Global Date Controls (P1 Enhancement) */}
            {showDateControls && (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-950/40 rounded-xl border border-white/5">
                    <Calendar size={14} className="text-slate-500" />
                    <input
                        type="date"
                        value={globalDateRange.start}
                        onChange={(e) => setGlobalDateRange(prev => ({ ...prev, start: e.target.value }))}
                        className="bg-transparent text-white text-xs px-2 py-1 border-0 focus:outline-none font-mono w-28"
                    />
                    <span className="text-slate-600">~</span>
                    <input
                        type="date"
                        value={globalDateRange.end}
                        onChange={(e) => setGlobalDateRange(prev => ({ ...prev, end: e.target.value }))}
                        className="bg-transparent text-white text-xs px-2 py-1 border-0 focus:outline-none font-mono w-28"
                    />
                    {/* Quick Presets */}
                    <div className="flex gap-1 ml-2">
                        <button
                            onClick={() => setGlobalDateRange({
                                start: `${config.analysisYear}-01-01`,
                                end: `${config.analysisYear}-12-31`
                            })}
                            className="px-2 py-1 text-[10px] rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                        >
                            全年
                        </button>
                        <button
                            onClick={() => {
                                const now = new Date();
                                const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                                setGlobalDateRange({
                                    start: monthAgo.toISOString().split('T')[0],
                                    end: now.toISOString().split('T')[0]
                                });
                            }}
                            className="px-2 py-1 text-[10px] rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                        >
                            近30天
                        </button>
                    </div>
                </div>
            )}

            {/* Right Side: View-Specific Controls Slot */}
            <div className="flex items-center gap-4 flex-wrap justify-end">
                {children}
            </div>
        </div>
    );
};

export default EnvironmentalHeader;
