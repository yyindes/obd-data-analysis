/**
 * 地理位置服务 - 浏览器定位 + 缓存
 */

const LOCATION_CACHE_KEY = 'user_location';
const LOCATION_CACHE_EXPIRY = 30 * 24 * 60 * 60 * 1000; // 30天过期
const DEFAULT_CITY = '成都'; // 默认城市

/**
 * 初始化默认位置（如果没有缓存）
 */
export const initDefaultLocation = () => {
    const cached = getCachedLocation();
    if (!cached?.city) {
        cacheLocation(DEFAULT_CITY);
        console.log('📍 Initialized default location:', DEFAULT_CITY);
        return DEFAULT_CITY;
    }
    return cached.city;
};

/**
 * 获取缓存的位置信息
 */
export const getCachedLocation = () => {
    try {
        const cached = localStorage.getItem(LOCATION_CACHE_KEY);
        if (!cached) return null;

        const data = JSON.parse(cached);
        // 检查是否过期
        if (Date.now() - data.timestamp > LOCATION_CACHE_EXPIRY) {
            localStorage.removeItem(LOCATION_CACHE_KEY);
            return null;
        }
        return data;
    } catch (e) {
        console.error('Failed to get cached location:', e);
        return null;
    }
};

/**
 * 缓存位置信息
 */
export const cacheLocation = (city, coords = null) => {
    try {
        const data = {
            city,
            coords,
            timestamp: Date.now()
        };
        localStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify(data));
        return true;
    } catch (e) {
        console.error('Failed to cache location:', e);
        return false;
    }
};

/**
 * 清除位置缓存
 */
export const clearLocationCache = () => {
    localStorage.removeItem(LOCATION_CACHE_KEY);
};

/**
 * 通过浏览器 Geolocation API 获取经纬度
 */
export const getBrowserLocation = () => {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('浏览器不支持地理定位'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy
                });
            },
            (error) => {
                let message = '获取位置失败';
                switch (error.code) {
                    case error.PERMISSION_DENIED:
                        message = '用户拒绝了定位请求';
                        break;
                    case error.POSITION_UNAVAILABLE:
                        message = '位置信息不可用';
                        break;
                    case error.TIMEOUT:
                        message = '定位超时';
                        break;
                }
                reject(new Error(message));
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 300000 // 5分钟内的缓存位置可用
            }
        );
    });
};

/**
 * 通过高德地图 API 将经纬度转换为城市名（逆地理编码）
 * 注意：生产环境需要替换为真实的 API Key
 */
export const reverseGeocode = async (latitude, longitude) => {
    // 使用免费的 API 进行逆地理编码
    // 这里使用 BigDataCloud 的免费服务作为示例
    try {
        const response = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=zh`
        );

        if (!response.ok) throw new Error('逆地理编码失败');

        const data = await response.json();
        // 返回城市名
        return data.city || data.locality || data.principalSubdivision || '未知城市';
    } catch (error) {
        console.error('Reverse geocode error:', error);
        // 降级：返回粗略位置
        return null;
    }
};

/**
 * 智能获取用户位置
 * 1. 先检查缓存
 * 2. 如果没有缓存，请求浏览器定位
 * 3. 将城市名缓存起来
 */
export const getUserLocation = async (forceRefresh = false) => {
    // 1. 检查缓存
    if (!forceRefresh) {
        const cached = getCachedLocation();
        if (cached?.city) {
            console.log('📍 Using cached location:', cached.city);
            return cached;
        }
    }

    // 2. 请求浏览器定位
    try {
        console.log('📍 Requesting browser location...');
        const coords = await getBrowserLocation();

        // 3. 逆地理编码获取城市名
        const city = await reverseGeocode(coords.latitude, coords.longitude);

        if (city) {
            // 4. 缓存结果
            cacheLocation(city, coords);
            console.log('📍 Location detected and cached:', city);
            return { city, coords, timestamp: Date.now() };
        }
    } catch (error) {
        console.warn('Location detection failed:', error.message);
    }

    return null;
};

/**
 * 从消息中提取位置信息
 * 匹配 "我在XX" "我住在XX" "位于XX" 等模式
 */
export const extractLocationFromMessage = (message) => {
    const patterns = [
        /我(?:现在)?在(\p{Script=Han}+)/u,
        /我住在(\p{Script=Han}+)/u,
        /(?:位于|坐标)(\p{Script=Han}+)/u,
        /来自(\p{Script=Han}+)/u,
        /(\p{Script=Han}+(?:市|区|县|镇))的?天气/u
    ];

    for (const pattern of patterns) {
        const match = message.match(pattern);
        if (match && match[1]) {
            const city = match[1].replace(/(?:市|区|县|镇)$/, '');
            if (city.length >= 2 && city.length <= 10) {
                return city;
            }
        }
    }
    return null;
};

export default {
    getCachedLocation,
    cacheLocation,
    clearLocationCache,
    getBrowserLocation,
    reverseGeocode,
    getUserLocation,
    extractLocationFromMessage,
    initDefaultLocation
};
