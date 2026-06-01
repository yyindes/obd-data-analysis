
import React from 'react';
import { Target } from 'lucide-react';

/**
 * PageHeader Component
 * 
 * A unified banner component for all main pages.
 * 
 * Props:
 * - title: string
 * - icon: ReactNode (Lucide icon)
 * - gradient: string (optional, Tailwind gradient classes)
 * - stats: Array<{ label: string, value: string|number, icon: Icon, color?: string }>
 * - actions: ReactNode (Buttons on the right)
 * - className: string (optional, extra wrapper classes)
 */
export default function PageHeader({
    title,
    icon = <Target size={20} />,
    gradient = "from-purple-600 via-pink-600 to-red-600",
    stats = [],
    actions,
    className = ""
}) {
    return (
        <div className={`relative overflow-hidden bg-gradient-to-r ${gradient} rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 ${className}`}>
            {/* Background Decor */}
            <div className="absolute inset-0 bg-grid-white/10 pointer-events-none" />
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />

            {/* Left Area: Icon + Title + Stats */}
            <div className="relative flex items-center gap-4 z-10 w-full md:w-auto">
                {/* Large Icon Box */}
                <div className="p-3 bg-white/20 backdrop-blur-md rounded-xl flex items-center justify-center flex-shrink-0">
                    <div className="text-white drop-shadow-sm">
                        {React.cloneElement(icon, { size: 32, className: "md:w-8 md:h-8 w-6 h-6" })}
                    </div>
                </div>

                {/* Text Content */}
                <div className="flex flex-col text-white min-w-0 flex-1">
                    <h1 className="text-2xl font-bold tracking-tight">{title}</h1>

                    {/* Stats Row */}
                    {stats.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-3 text-sm text-white/80 mt-1">
                            {stats.map((item, idx) => (
                                <div key={idx} className="flex items-center gap-1.5 opacity-90 hover:opacity-100 transition-opacity whitespace-nowrap">
                                    {item.icon && <item.icon size={14} className="opacity-80" />}
                                    <span className="opacity-80 text-xs md:text-sm">{item.label}</span>
                                    <span className="font-bold text-white md:text-base">{item.value}</span>
                                    {idx < stats.length - 1 && (
                                        <div className="hidden md:block w-px h-3 bg-white/30 ml-2"></div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Right: Actions */}
            {actions && (
                <div className="relative flex items-center gap-3 z-10 w-full md:w-auto justify-end mt-2 md:mt-0">
                    {actions}
                </div>
            )}
        </div>
    );
}
