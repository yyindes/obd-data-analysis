/**
 * Common Utility Functions
 * Extracted from repeated patterns across the codebase
 */

/**
 * Parse pagination parameters from request query
 * @param {Object} query - Request query object
 * @param {Object} defaults - Default values
 * @returns {Object} { page, limit, offset }
 */
function parsePagination(query, defaults = { page: 1, limit: 20, maxLimit: 100 }) {
    const page = Math.max(1, parseInt(query.page) || defaults.page);
    const limit = Math.min(
        defaults.maxLimit,
        Math.max(1, parseInt(query.limit) || defaults.limit)
    );
    const offset = (page - 1) * limit;

    return { page, limit, offset };
}

/**
 * Build pagination response object
 * @param {number} total - Total number of items
 * @param {Object} pagination - Pagination params from parsePagination
 * @returns {Object} Pagination response object
 */
function buildPaginationResponse(total, { page, limit }) {
    return {
        page,
        limit,
        total: parseInt(total) || 0,
        totalPages: Math.ceil((parseInt(total) || 0) / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1
    };
}

/**
 * Format date to Chinese locale string
 * @param {string|Date} date - Date to format
 * @param {Object} options - Intl.DateTimeFormat options
 * @returns {string} Formatted date string
 */
function formatDateCN(date, options = {}) {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';

    const defaultOptions = {
        year: 'numeric',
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
function formatDateTimeCN(date) {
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
 * Format relative time (e.g., "3 hours ago", "2 days ago")
 * @param {string|Date} date - Date to format
 * @returns {string} Relative time string
 */
function formatRelativeTime(date) {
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
 * Validate UUID format
 * @param {string} id - ID to validate
 * @returns {boolean} True if valid UUID
 */
function isValidUUID(id) {
    if (!id || typeof id !== 'string') return false;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
}

/**
 * Sanitize search query for SQL ILIKE
 * @param {string} query - Search query
 * @returns {string} Sanitized query
 */
function sanitizeSearchQuery(query) {
    if (!query || typeof query !== 'string') return '';
    // Escape special characters for ILIKE
    return query.replace(/[%_\\]/g, '\\$&').trim();
}

/**
 * Build WHERE clause conditions dynamically
 * @param {Object} filters - Filter object { field: value }
 * @param {number} startIndex - Starting parameter index
 * @returns {Object} { conditions: string[], params: any[], nextIndex: number }
 */
function buildWhereConditions(filters, startIndex = 1) {
    const conditions = [];
    const params = [];
    let idx = startIndex;

    for (const [field, value] of Object.entries(filters)) {
        if (value === undefined || value === null || value === '') continue;

        if (Array.isArray(value)) {
            const placeholders = value.map((_, i) => `$${idx + i}`).join(',');
            conditions.push(`${field} IN (${placeholders})`);
            params.push(...value);
            idx += value.length;
        } else {
            conditions.push(`${field} = $${idx}`);
            params.push(value);
            idx++;
        }
    }

    return { conditions, params, nextIndex: idx };
}

/**
 * Sleep for specified milliseconds
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {number} maxRetries - Maximum number of retries
 * @param {number} baseDelay - Base delay in ms
 * @returns {Promise<any>}
 */
async function retry(fn, maxRetries = 3, baseDelay = 1000) {
    let lastError;
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;
            if (i < maxRetries - 1) {
                await sleep(baseDelay * Math.pow(2, i));
            }
        }
    }
    throw lastError;
}

module.exports = {
    parsePagination,
    buildPaginationResponse,
    formatDateCN,
    formatDateTimeCN,
    formatRelativeTime,
    isValidUUID,
    sanitizeSearchQuery,
    buildWhereConditions,
    sleep,
    retry
};
