import React from 'react';
import { motion } from 'framer-motion';

/**
 * GlassCard Component
 * 
 * Provides a standard glassmorphism container with hover effects.
 * 
 * @param {ReactNode} children - Content
 * @param {string} className - Additional classes
 * @param {boolean} hoverEffect - Whether to enable hover lift and shadow (default: true)
 * @param {number} delay - Animation delay index (for staggered lists)
 */
const GlassCard = ({ children, className = '', hoverEffect = true, delay = 0, onClick }) => {
    const hoverStyles = hoverEffect ? 'hover:shadow-xl hover:-translate-y-1 transition-all duration-300' : '';

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: delay * 0.1, duration: 0.5 }}
            onClick={onClick}
            className={`bg-white/80 backdrop-blur-md rounded-2xl shadow-lg border border-white/20 p-6 ${hoverStyles} ${className} ${onClick ? 'cursor-pointer' : ''}`}
        >
            {children}
        </motion.div>
    );
};

export default GlassCard;
