/**
 * Frontend Common Utility Functions
 * Extracted from repeated patterns across components
 */

/**
 * Format date to Chinese locale string
 * @param {string|Date} date - Date to format
 * @param {Object} options - Additional options
 * @returns {string} Formatted date string
 */
export function formatDate(date, options = {}) {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';

    const defaultOptions = {
        month: 'short',
        day: 'numeric',
        ...options
    };

    return d.toLocaleDateString('zh-CN', defaultOptions);
}

/**
 * Format datetime to Chinese locale string
 * @param {string|Date} date - Date to format
 * @returns {string} Formatted datetime string
 */
export function formatDateTime(date) {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';

    return d.toLocaleString('zh-CN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * Format relative time (e.g., "3小时前", "2天前")
 * @param {string|Date} date - Date to format
 * @returns {string} Relative time string
 */
export function formatRelativeTime(date) {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';

    const now = new Date();
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return '刚刚';
    if (diffMins < 60) return `${diffMins}分钟前`;
    if (diffHours < 24) return `${diffHours}小时前`;
    if (diffDays < 7) return `${diffDays}天前`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}周前`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)}个月前`;
    return `${Math.floor(diffDays / 365)}年前`;
}

/**
 * Get status color class based on status value
 * @param {string} status - Status value
 * @returns {string} Tailwind color class
 */
export function getStatusColor(status) {
    const colors = {
        // Task statuses
        'todo': 'bg-gray-100 text-gray-700',
        'pending': 'bg-amber-100 text-amber-700',
        'in_progress': 'bg-blue-100 text-blue-700',
        'completed': 'bg-green-100 text-green-700',
        'cancelled': 'bg-red-100 text-red-700',
        'reviewing': 'bg-purple-100 text-purple-700',

        // Workflow statuses
        'approved': 'bg-green-100 text-green-700',
        'rejected': 'bg-red-100 text-red-700',
        'withdrawn': 'bg-gray-100 text-gray-700',

        // Priority
        'urgent': 'bg-red-500 text-white',
        'high': 'bg-orange-100 text-orange-700',
        'medium': 'bg-blue-100 text-blue-700',
        'low': 'bg-gray-100 text-gray-600'
    };

    return colors[status] || 'bg-gray-100 text-gray-700';
}

/**
 * Get status display text
 * @param {string} status - Status value
 * @returns {string} Display text
 */
export function getStatusText(status) {
    const texts = {
        'todo': '待处理',
        'pending': '待审核',
        'in_progress': '进行中',
        'completed': '已完成',
        'cancelled': '已取消',
        'reviewing': '审核中',
        'approved': '已通过',
        'rejected': '已驳回',
        'withdrawn': '已撤回',
        'urgent': '紧急',
        'high': '高',
        'medium': '中',
        'low': '低'
    };

    return texts[status] || status;
}

/**
 * Get priority display info
 * @param {string} priority - Priority value
 * @returns {Object} { text, color, icon }
 */
export function getPriorityInfo(priority) {
    const info = {
        'urgent': { text: '紧急', color: 'text-red-600', bgColor: 'bg-red-100', order: 1 },
        'high': { text: '高', color: 'text-orange-600', bgColor: 'bg-orange-100', order: 2 },
        'medium': { text: '中', color: 'text-blue-600', bgColor: 'bg-blue-100', order: 3 },
        'low': { text: '低', color: 'text-gray-500', bgColor: 'bg-gray-100', order: 4 }
    };

    return info[priority] || info['medium'];
}

/**
 * Truncate text with ellipsis
 * @param {string} text - Text to truncate
 * @param {number} maxLength - Maximum length
 * @returns {string} Truncated text
 */
export function truncateText(text, maxLength = 50) {
    if (!text || text.length <= maxLength) return text || '';
    return text.substring(0, maxLength) + '...';
}

/**
 * Debounce function
 * @param {Function} fn - Function to debounce
 * @param {number} delay - Delay in ms
 * @returns {Function} Debounced function
 */
export function debounce(fn, delay = 300) {
    let timeoutId;
    return (...args) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn(...args), delay);
    };
}

/**
 * Format file size
 * @param {number} bytes - File size in bytes
 * @returns {string} Formatted file size
 */
export function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
}

/**
 * Copy text to clipboard
 * @param {string} text - Text to copy
 * @returns {Promise<boolean>} Success status
 */
export async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (error) {
        console.error('Failed to copy:', error);
        return false;
    }
}

/**
 * Generate a simple unique ID
 * @returns {string} Unique ID
 */
export function generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Check if user has specific position
 * @param {Object} user - User object
 * @param {Array<string>} positions - Positions to check
 * @returns {boolean}
 */
export function hasPosition(user, positions) {
    if (!user?.position) return false;
    return positions.some(p => user.position.includes(p));
}

/**
 * Check if user is executive (董事长/总经理/副总经理)
 * @param {Object} user - User object
 * @returns {boolean}
 */
export function isExecutive(user) {
    return hasPosition(user, ['董事长', '总经理', '副总经理']) ||
        ['admin', 'superadmin'].includes(user?.role);
}

/**
 * Check if user is department head
 * @param {Object} user - User object
 * @returns {boolean}
 */
export function isDepartmentHead(user) {
    return hasPosition(user, ['部长', '主任', '经理']);
}
