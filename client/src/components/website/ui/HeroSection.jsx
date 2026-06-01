import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/**
 * HeroSection Component
 * 
 * Standard subpage header with background image, title, and breadcrumbs.
 * Replaces PageHeader for consistent usage in new pages.
 * 
 * @param {string} title - Page title
 * @param {string} subtitle - Page subtitle
 * @param {string} backgroundImage - URL of background image
 * @param {Array} breadcrumbs - [{ label, link }] (Home is included by default)
 */
const HeroSection = ({ title, subtitle, backgroundImage, breadcrumbs = [], compact = false }) => {
    return (
        <div className={`relative ${compact ? 'h-[300px]' : 'h-[400px]'} flex items-center justify-center overflow-hidden transition-all duration-300`}>
            {/* Background with Overlay */}
            <div className="absolute inset-0 z-0">
                <img
                    src={backgroundImage || "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=2070&auto=format&fit=crop"}
                    alt={title}
                    className="w-full h-full object-cover"
                />
                {/* Unified Home Page Masking Style */}
                <div className="absolute inset-0 bg-gradient-to-r from-blue-900/90 via-emerald-800/80 to-transparent mix-blend-multiply" />
                <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent opacity-20" />
                <div className="absolute inset-0" style={{ backgroundImage: `linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px)`, backgroundSize: '80px 80px', maskImage: 'linear-gradient(to right, black, transparent)' }} />
            </div>

            {/* Content */}
            {/* Content */}
            {/* Content */}
            <div className="relative z-10 max-w-[1440px] mx-auto px-4 md:px-8 w-full text-left text-white h-full flex flex-col justify-center">
                <motion.h1
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4 tracking-tight"
                >
                    {title}
                </motion.h1>

                {subtitle && (
                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="text-lg md:text-xl text-blue-100 max-w-3xl leading-relaxed font-light mb-6"
                    >
                        {subtitle}
                    </motion.p>
                )}

                {/* Breadcrumbs - Moved to Bottom Below Title & Subtitle */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="flex items-center justify-start space-x-2 text-sm text-blue-200 font-medium tracking-wide"
                >
                    <Link to="/website" className="hover:text-amber-400 transition-colors flex items-center gap-1">
                        首页
                    </Link>
                    <ChevronRight className="w-3.5 h-3.5 text-blue-400/70" />
                    {breadcrumbs.map((crumb, index) => (
                        <React.Fragment key={index}>
                            {crumb.link ? (
                                <Link to={crumb.link} className="hover:text-amber-400 transition-colors">{crumb.label}</Link>
                            ) : (
                                <span className="text-white">{crumb.label}</span>
                            )}
                            {index < breadcrumbs.length - 1 && <ChevronRight className="w-3.5 h-3.5 text-blue-400/70" />}
                        </React.Fragment>
                    ))}
                </motion.div>
            </div>
        </div>
    );
};

export default HeroSection;
