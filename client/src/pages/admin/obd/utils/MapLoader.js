/**
 * Singleton Map Loader to ensure Baidu Map script is only loaded once
 * Updated: Use MapVGL for heatmap support (official BMapGL heatmap library)
 */
class MapLoader {
    constructor() {
        this.promise = null;
        this.heatmapAvailable = false;
    }

    load(ak = 'XOGDNeqkNKqSm6YWbPtTcfgfhA9nKFse') {
        if (this.promise) return this.promise;

        this.promise = new Promise((resolve, reject) => {
            if (window.BMapGL && window.mapvgl) {
                this.heatmapAvailable = true;
                resolve(window.BMapGL);
                return;
            }

            // Load main BMapGL first
            const loadMainScript = () => {
                return new Promise((res, rej) => {
                    if (window.BMapGL) {
                        res();
                        return;
                    }

                    window.initBMapGLCallback = () => {
                        console.log("[MapLoader] BMapGL Loaded");
                        delete window.initBMapGLCallback;
                        res();
                    };

                    const script = document.createElement('script');
                    script.id = 'baidu-map-script';
                    script.type = 'text/javascript';
                    script.src = `https://api.map.baidu.com/api?type=webgl&v=1.0&ak=${ak}&callback=initBMapGLCallback`;
                    script.onerror = rej;
                    document.head.appendChild(script);
                });
            };

            // Load MapVGL for heatmap support (official library for BMapGL)
            const loadMapVGL = () => {
                return new Promise((res) => {
                    if (window.mapvgl) {
                        console.log("[MapLoader] MapVGL already available");
                        this.heatmapAvailable = true;
                        res();
                        return;
                    }

                    const script = document.createElement('script');
                    script.id = 'mapvgl-script';
                    script.type = 'text/javascript';
                    script.src = 'https://unpkg.com/mapvgl/dist/mapvgl.min.js';
                    script.onload = () => {
                        console.log("[MapLoader] MapVGL Loaded (heatmap support enabled)");
                        this.heatmapAvailable = true;
                        res();
                    };
                    script.onerror = () => {
                        console.warn("[MapLoader] MapVGL failed to load, trying backup CDN...");
                        // Try backup CDN
                        const backup = document.createElement('script');
                        backup.id = 'mapvgl-script-backup';
                        backup.type = 'text/javascript';
                        backup.src = 'https://cdn.jsdelivr.net/npm/mapvgl@1.0.0/dist/mapvgl.min.js';
                        backup.onload = () => {
                            console.log("[MapLoader] MapVGL Loaded from backup CDN");
                            this.heatmapAvailable = true;
                            res();
                        };
                        backup.onerror = () => {
                            console.warn("[MapLoader] All MapVGL CDNs failed, continuing without heatmap");
                            this.heatmapAvailable = false;
                            res(); // Don't reject, allow fallback
                        };
                        document.head.appendChild(backup);
                    };
                    document.head.appendChild(script);
                });
            };

            loadMainScript()
                .then(() => loadMapVGL())
                .then(() => {
                    console.log("[MapLoader] All libraries loaded, MapVGL:", !!window.mapvgl);
                    resolve(window.BMapGL);
                })
                .catch((err) => {
                    this.promise = null;
                    reject(err);
                });
        });

        return this.promise;
    }

    // Check if heatmap functionality is available
    isHeatmapAvailable() {
        return this.heatmapAvailable && !!window.mapvgl;
    }

    loadBMap(ak = 'XOGDNeqkNKqSm6YWbPtTcfgfhA9nKFse') {
        if (this.bmapPromise) return this.bmapPromise;

        this.bmapPromise = new Promise((resolve, reject) => {
            if (window.BMap) {
                resolve(window.BMap);
                return;
            }

            window.initBMapCallback = () => {
                console.log("[MapLoader] BMap (Classic) Loaded");
                delete window.initBMapCallback;
                resolve(window.BMap);
            };

            const script = document.createElement('script');
            script.type = 'text/javascript';
            script.src = `https://api.map.baidu.com/api?v=3.0&ak=${ak}&callback=initBMapCallback`;
            script.onerror = reject;
            document.head.appendChild(script);
        });

        return this.bmapPromise;
    }
}

export const mapLoader = new MapLoader();
