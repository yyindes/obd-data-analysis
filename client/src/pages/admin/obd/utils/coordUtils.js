/**
 * Coordinate conversion utilities for OBD dashboard.
 * Supports WGS-84 (GPS), GCJ-02 (Mars), and BD-09 (Baidu).
 */

const x_PI = 3.14159265358979324 * 3000.0 / 180.0;
const PI = 3.1415926535897932384626;
const a = 6378245.0;
const ee = 0.00669342162296594323;

/**
 * WGS-84 to GCJ-02
 * @param {number} lng
 * @param {number} lat
 * @returns {[number, number]} [lng, lat]
 */
export function wgs84_to_gcj02(lng, lat) {
    if (out_of_china(lng, lat)) {
        return [lng, lat];
    }
    let dlat = transformlat(lng - 105.0, lat - 35.0);
    let dlng = transformlng(lng - 105.0, lat - 35.0);
    let radlat = lat / 180.0 * PI;
    let magic = Math.sin(radlat);
    magic = 1 - ee * magic * magic;
    let sqrtmagic = Math.sqrt(magic);
    dlat = (dlat * 180.0) / ((a * (1 - ee)) / (magic * sqrtmagic) * PI);
    dlng = (dlng * 180.0) / (a / sqrtmagic * Math.cos(radlat) * PI);
    let mglat = lat + dlat;
    let mglng = lng + dlng;
    return [mglng, mglat];
}

/**
 * GCJ-02 to BD-09
 * @param {number} lng
 * @param {number} lat
 * @returns {[number, number]} [lng, lat]
 */
export function gcj02_to_bd09(lng, lat) {
    let z = Math.sqrt(lng * lng + lat * lat) + 0.00002 * Math.sin(lat * x_PI);
    let theta = Math.atan2(lat, lng) + 0.000003 * Math.cos(lng * x_PI);
    let bdlng = z * Math.cos(theta) + 0.0065;
    let bdlat = z * Math.sin(theta) + 0.006;
    return [bdlng, bdlat];
}

/**
 * WGS-84 to BD-09 (OBD standard to Baidu Map standard)
 * @param {number} lng
 * @param {number} lat
 * @returns {[number, number]} [lng, lat]
 */
export function wgs84_to_bd09(lng, lat) {
    const gcj = wgs84_to_gcj02(lng, lat);
    return gcj02_to_bd09(gcj[0], gcj[1]);
}

function transformlat(lng, lat) {
    let ret = -100.0 + 2.0 * lng + 3.0 * lat + 0.2 * lat * lat + 0.1 * lng * lat + 0.2 * Math.sqrt(Math.abs(lng));
    ret += (20.0 * Math.sin(6.0 * lng * PI) + 20.0 * Math.sin(2.0 * lng * PI)) * 2.0 / 3.0;
    ret += (20.0 * Math.sin(lat * PI) + 40.0 * Math.sin(lat / 3.0 * PI)) * 2.0 / 3.0;
    ret += (160.0 * Math.sin(lat / 12.0 * PI) + 320 * Math.sin(lat * PI / 30.0)) * 2.0 / 3.0;
    return ret;
}

function transformlng(lng, lat) {
    let ret = 300.0 + lng + 2.0 * lat + 0.1 * lng * lng + 0.1 * lng * lat + 0.1 * Math.sqrt(Math.abs(lng));
    ret += (20.0 * Math.sin(6.0 * lng * PI) + 20.0 * Math.sin(2.0 * lng * PI)) * 2.0 / 3.0;
    ret += (20.0 * Math.sin(lng * PI) + 40.0 * Math.sin(lng / 3.0 * PI)) * 2.0 / 3.0;
    ret += (150.0 * Math.sin(lng / 12.0 * PI) + 300.0 * Math.sin(lng / 30.0 * PI)) * 2.0 / 3.0;
    return ret;
}

/**
 * Check if the coordinate is out of China
 * @param {number} lng
 * @param {number} lat
 * @returns {boolean}
 */
/**
 * Calculate distance between two points in meters using Haversine formula
 * @param {number} lng1 
 * @param {number} lat1 
 * @param {number} lng2 
 * @param {number} lat2 
 * @returns {number} distance in meters
 */
export function getDistance(lng1, lat1, lng2, lat2) {
    const R = 6378137; // Earth radius in meters
    const dLat = (lat2 - lat1) * PI / 180;
    const dLng = (lng2 - lng1) * PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * PI / 180) * Math.cos(lat2 * PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

export function out_of_china(lng, lat) {
    if (lng < 72.004 || lng > 135.05) return true;
    if (lat < 0.8293 || lat > 55.8271) return true;
    return false;
}
