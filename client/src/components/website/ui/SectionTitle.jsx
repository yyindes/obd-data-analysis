import React from 'react';
import { motion } from 'framer-motion';

/**
 * Standard Section Title Component
 * 
 * @param {string} title - Main title text
 * @param {string} subtitle - Subtitle text (optional)
 * @param {string} align - 'left' | 'center' | 'right' (default: 'center')
 * @param {boolean} light - If true, text color is white (for dark backgrounds)
 */
const SectionTitle = ({
    title,
    subtitle,
    tag,
    align = 'center',
    light = false,
    italic = false,
    decorativeLine = false,
    className = ''
}) => {
    const alignmentClass = {
        left: 'text-left items-start',
        center: 'text-center items-center',
        right: 'text-right items-end'
    }[align];

    // 如果有 tag，使用行内布局
    if (tag) {
        return (
            <div className={`mb-12 ${className}`}>
                <div className={`flex flex-wrap items-center gap-4 ${align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : ''}`}>
                    {/* Tag */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                    >
                        <div className="bg-gradient-to-r from-blue-700 to-blue-600 text-white px-6 py-2 rounded-lg transform skew-x-[-10deg] shadow-lg shadow-blue-900/20">
                            <span className="block transform skew-x-[10deg] font-black tracking-widest text-sm whitespace-nowrap">
                                {tag}
                            </span>
                        </div>
                    </motion.div>

                    {/* Title */}
                    <motion.h2
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1 }}
                        className={`text-3xl md:text-4xl font-bold ${italic ? 'italic tracking-wider' : ''} ${light ? 'text-white' : 'text-slate-800'}`}
                    >
                        {title}
                    </motion.h2>

                    {/* Decorative Line */}
                    {decorativeLine && (
                        <motion.div
                            initial={{ scaleX: 0 }}
                            whileInView={{ scaleX: 1 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.2 }}
                            className="h-px w-16 bg-gradient-to-r from-blue-200 to-transparent hidden md:block"
                        />
                    )}
                </div>
            </div>
        );
    }

    // 默认垂直布局（无 tag 时）
    return (
        <div className={`flex flex-col mb-12 ${alignmentClass} ${className}`}>
            {/* Subtitle */}
            {subtitle && (
                <motion.span
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="text-blue-500 font-medium tracking-wider uppercase mb-2"
                >
                    {subtitle}
                </motion.span>
            )}

            {/* Title */}
            <div className={`relative flex items-center gap-4 ${align === 'center' ? 'justify-center' : ''}`}>
                <motion.h2
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1 }}
                    className={`text-3xl md:text-4xl font-bold ${italic ? 'italic tracking-wider' : ''} ${light ? 'text-white' : 'text-slate-800'}`}
                >
                    {title}
                </motion.h2>
            </div>

            {/* Standard Underline */}
            <motion.div
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2, duration: 0.5 }}
                className="w-20 h-1.5 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full mt-4"
            />
        </div>
    );
};

export default SectionTitle;
