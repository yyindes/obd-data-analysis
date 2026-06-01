import React from 'react';

/**
 * FeatureGrid Component
 * 
 * Standard responsive grid layout.
 * 
 * @param {Array} items - Array of data items
 * @param {Function} renderItem - Render prop for each item (item, index) => ReactNode
 * @param {number} columns - Number of columns on desktop (2, 3, or 4)
 */
const FeatureGrid = ({ items = [], renderItem, columns = 3, className = '' }) => {
    const gridCols = {
        2: 'md:grid-cols-2',
        3: 'md:grid-cols-3',
        4: 'md:grid-cols-2 lg:grid-cols-4'
    }[columns] || 'md:grid-cols-3';

    return (
        <div className={`grid grid-cols-1 ${gridCols} gap-8 ${className}`}>
            {items.map((item, index) => (
                <React.Fragment key={item.id || index}>
                    {renderItem(item, index)}
                </React.Fragment>
            ))}
        </div>
    );
};

export default FeatureGrid;
