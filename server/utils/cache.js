/**
 * Simple In-Memory Cache
 * 
 * Replaces node-cache to avoid extra dependencies for now.
 * Supports set, get, del, flush.
 */
class SimpleCache {
    constructor(ttlSeconds = 300) {
        this.cache = new Map();
        this.ttl = ttlSeconds * 1000;
    }

    get(key) {
        const item = this.cache.get(key);
        if (!item) return null;
        if (Date.now() > item.expire) {
            this.cache.delete(key);
            return null;
        }
        return item.data;
    }

    set(key, data, ttl = null) {
        this.cache.set(key, {
            data,
            expire: Date.now() + (ttl ? ttl * 1000 : this.ttl)
        });
    }

    del(key) {
        this.cache.delete(key);
    }

    // Delete keys matching a simplified pattern (substring)
    invalidatePattern(pattern) {
        for (const key of this.cache.keys()) {
            if (key.includes(pattern)) {
                this.cache.delete(key);
            }
        }
    }

    flush() {
        this.cache.clear();
    }
}

module.exports = new SimpleCache(300); // Default 5 min TTL
