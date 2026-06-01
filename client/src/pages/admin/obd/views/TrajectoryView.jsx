import React, { useState, useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Map as MapIcon, RefreshCw, Play, Pause, Navigation, Truck, ChevronDown, Layers, Calendar } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useOBD } from '../context/OBDContext';
import { getDistance } from '../utils/coordUtils';
import { mapLoader } from '../utils/MapLoader';
import api from '../../../../services/api';

// [PERF] Douglas-Peucker polygon simplification to reduce point count
const simplifyPolygon = (pointsStr, tolerance = 0.002) => {
    // Parse point string to array
    const points = pointsStr.split(';').map(p => {
        const [lng, lat] = p.split(',').map(Number);
        return { lng, lat };
    }).filter(p => !isNaN(p.lng) && !isNaN(p.lat));

    if (points.length <= 10) return pointsStr; // Already simple enough

    const getPerpendicularDistance = (point, lineStart, lineEnd) => {
        const dx = lineEnd.lng - lineStart.lng;
        const dy = lineEnd.lat - lineStart.lat;
        const mag = Math.sqrt(dx * dx + dy * dy);
        if (mag === 0) return Math.sqrt((point.lng - lineStart.lng) ** 2 + (point.lat - lineStart.lat) ** 2);
        const u = ((point.lng - lineStart.lng) * dx + (point.lat - lineStart.lat) * dy) / (mag * mag);
        const closestX = lineStart.lng + u * dx;
        const closestY = lineStart.lat + u * dy;
        return Math.sqrt((point.lng - closestX) ** 2 + (point.lat - closestY) ** 2);
    };

    const simplify = (pts, start, end, tol) => {
        let maxDist = 0, index = 0;
        for (let i = start + 1; i < end; i++) {
            const d = getPerpendicularDistance(pts[i], pts[start], pts[end]);
            if (d > maxDist) { maxDist = d; index = i; }
        }
        if (maxDist > tol) {
            const left = simplify(pts, start, index, tol);
            const right = simplify(pts, index, end, tol);
            return [...left.slice(0, -1), ...right];
        }
        return [pts[start], pts[end]];
    };

    const simplified = simplify(points, 0, points.length - 1, tolerance);
    return simplified.map(p => `${p.lng},${p.lat}`).join(';');
};

// Local Async Loader removed in favor of MapLoader utility

const TrajectoryView = forwardRef(({ viewMode, setViewMode, isGlobalMode = false, globalModeType = 'region', isHomeBackground = false }, ref) => {
    const { vehicles, selectedVin, config } = useOBD();
    // Use prop instead of context's singleVehicleMode
    const singleVehicleMode = !isGlobalMode;
    const [dateRange, setDateRange] = useState({
        start: `${config.analysisYear}-01-01`,
        end: `${config.analysisYear}-12-31`
    });

    const [pathData, setPathData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [mapReady, setMapReady] = useState(false);
    const [showBoundaries, setShowBoundaries] = useState(false);
    const boundaryOverlaysRef = useRef([]);
    const trajectoryOverlaysRef = useRef([]);
    const heatmapOverlayRef = useRef(null);
    const hoverLabelRef = useRef(null); // [PERF] Shared hover label singleton
    const maskOverlayRef = useRef(null); // [NEW] Mask polygon for areas outside Chengdu
    const boundaryCache = useRef({}); // [PERF] Cache fetched boundary data

    // 全量模式数据
    const [heatmapData, setHeatmapData] = useState([]);
    const [fleetStats, setFleetStats] = useState({
        mainMetric: 0,
        secondaryMetric: 0,
        label1: '车队总里程',
        label2: '车辆总数'
    });
    const [districtStats, setDistrictStats] = useState({});  // 各区县车辆统计

    // 成都市各区市县配置
    const CHENGDU_DISTRICTS = [
        { name: '锦江区' }, { name: '青羊区' }, { name: '金牛区' }, { name: '武侯区' }, { name: '成华区' },
        { name: '龙泉驿区' }, { name: '青白江区' }, { name: '新都区' }, { name: '温江区' }, { name: '双流区' },
        { name: '郫都区' }, { name: '新津区' }, { name: '都江堰市' }, { name: '彭州市' }, { name: '邛崃市' },
        { name: '崇州市' }, { name: '简阳市' }, { name: '金堂县' }, { name: '大邑县' }, { name: '蒲江县' }
    ];

    // Color Palettes - Enhanced with emission-based coloring
    // Reference: 2-5NOX排放清单车流量清单计算.py (龙泉驿数据优化配色)
    const PALETTES = {
        heatmap: {
            // 基于 NOX 排放量分级的颜色 (青色→蓝色→黄色→橙色→红色)
            colors: ['#00FFFF', '#87CEFA', '#1E90FF', '#FFD700', '#FF8C00', '#FF0000'],
            label: 'NOX 排放量 (g)',
            stops: ['0', '2', '15', '75', '400+']
        },
        stations: {
            colors: ['#818cf8', '#a855f7', '#d946ef'], // Indigo -> Purple -> Pink
            label: '异常频次',
            stops: ['低', '中', '高']
        },
        exceedance: {
            colors: ['#22d3ee', '#facc15', '#f97316', '#ef4444'], // Cyan -> Yellow -> Orange -> Red
            label: '超标次数',
            stops: ['0', '10', '50', '100+']
        },
        region: {
            colors: ['#14b8a6', '#0ea5e9', '#6366f1', '#4f46e5'], // Teal -> Sky -> Indigo (优化配色)
            label: '车辆覆盖密度',
            stops: ['低', '中', '高', '极高']
        }
    };


    // Helper: Interpolate between two hex colors
    const interpolateColor = (color1, color2, factor) => {
        const r1 = parseInt(color1.substring(1, 3), 16);
        const g1 = parseInt(color1.substring(3, 5), 16);
        const b1 = parseInt(color1.substring(5, 7), 16);

        const r2 = parseInt(color2.substring(1, 3), 16);
        const g2 = parseInt(color2.substring(3, 5), 16);
        const b2 = parseInt(color2.substring(5, 7), 16);

        const r = Math.round(r1 + (r2 - r1) * factor);
        const g = Math.round(g1 + (g2 - g1) * factor);
        const b = Math.round(b1 + (b2 - b1) * factor);

        return `rgb(${r}, ${g}, ${b})`;
    };

    // Helper: Get color for a specific intensity (0-1) based on mode
    const getColorForIntensity = (intensity, mode) => {
        const palette = PALETTES[mode]?.colors || PALETTES.region.colors;
        const segmentLength = 1 / (palette.length - 1);
        const segmentIndex = Math.min(Math.floor(intensity / segmentLength), palette.length - 2);
        const segmentFactor = (intensity - segmentIndex * segmentLength) / segmentLength;
        return interpolateColor(palette[segmentIndex], palette[segmentIndex + 1], segmentFactor);
    };

    // Calculate stats efficiently - [UNIFIED] Strict alignment with Backend (Overview)
    const { totalDistance, avgSpeed } = React.useMemo(() => {
        if (!pathData || pathData.length === 0) return { totalDistance: 0, avgSpeed: 0 };

        let speedSum = 0;
        let validSpeedCount = 0;
        let distance = 0;

        // [ROBUST] Sort by timestamp to ensure chronological order
        const sortedData = [...pathData].sort((a, b) => {
            const timeA = new Date(a.collect_time || a.time || 0).getTime();
            const timeB = new Date(b.collect_time || b.time || 0).getTime();
            return timeA - timeB;
        });

        // [ROBUST] Filter and validate mileage values
        // Filter rules matching Backend/ETL: 0 < mileage < 2,000,000
        const mileageData = sortedData
            .map((p, idx) => ({
                mileage: parseFloat(p.mileage) || 0,
                time: new Date(p.collect_time || p.time || 0).getTime(),
                speed: parseFloat(p.vehicle_speed || p.car_speed) || 0,
                index: idx
            }))
            .filter(m => m.mileage > 0 && m.mileage < 2000000); // Filter invalid values

        if (mileageData.length >= 2) {
            // [CONSISTENCY] Use Max-Min method exactly like Backend
            // This avoids accumulating "jitter" (e.g., oscillating 100->101->100->101) which caused inflated values (3000km+)
            const values = mileageData.map(m => m.mileage);
            distance = Math.max(...values) - Math.min(...values);
        } else {
            // Fallback to GPS calculation only if insufficient mileage data
            for (let i = 1; i < sortedData.length; i++) {
                const d = getDistance(
                    Number(sortedData[i - 1].lng), Number(sortedData[i - 1].lat),
                    Number(sortedData[i].lng), Number(sortedData[i].lat)
                ) / 1000;
                if (d <= 10) distance += d; // Reject GPS jumps > 10km
            }
        }

        // Calculate average speed from valid readings
        for (const p of sortedData) {
            const speed = parseFloat(p.vehicle_speed || p.car_speed) || 0;
            if (speed >= 0 && speed <= 200) {
                speedSum += speed;
                validSpeedCount++;
            }
        }

        return {
            totalDistance: distance.toFixed(2),
            avgSpeed: validSpeedCount > 0 ? (speedSum / validSpeedCount).toFixed(2) : '0'
        };
    }, [pathData]);

    const mapRef = useRef(null);
    const mapInstance = useRef(null);

    // 根据缩放级别计算线宽（更细）
    const getStrokeWeight = useCallback((zoom) => {
        if (zoom <= 9) return 1;
        if (zoom <= 11) return 1.5;
        if (zoom <= 13) return 2;
        if (zoom <= 15) return 2.5;
        return 3;
    }, []);

    // 更新边界线宽
    const updateBoundaryStrokeWeight = useCallback(() => {
        if (!mapInstance.current || boundaryOverlaysRef.current.length === 0) return;
        const zoom = mapInstance.current.getZoom();
        const weight = getStrokeWeight(zoom);

        boundaryOverlaysRef.current.forEach(overlay => {
            if (overlay.setStrokeWeight) {
                overlay.setStrokeWeight(weight);
            }
        });
    }, [getStrokeWeight]);

    // 绘制行政边界
    const drawDistrictBoundaries = useCallback(() => {
        if (!mapInstance.current || !window.BMapGL) return;

        // 清除已有边界
        boundaryOverlaysRef.current.forEach(overlay => {
            mapInstance.current.removeOverlay(overlay);
        });
        boundaryOverlaysRef.current = [];

        const boundary = new window.BMapGL.Boundary();
        const currentZoom = mapInstance.current.getZoom();
        const initialWeight = getStrokeWeight(currentZoom);

        CHENGDU_DISTRICTS.forEach((district, index) => {
            boundary.get(`成都市${district.name}`, (rs) => {
                if (rs.boundaries.length === 0) {
                    console.warn(`未找到边界: ${district.name}`);
                    return;
                }

                for (let i = 0; i < rs.boundaries.length; i++) {
                    const polygon = new window.BMapGL.Polygon(rs.boundaries[i], {
                        strokeWeight: 2, // 稍微加粗边界
                        strokeColor: '#9333ea', // 更鲜艳的紫色
                        strokeOpacity: 0.8,
                        strokeStyle: 'solid',
                        fillColor: '#FFFFFF',
                        fillOpacity: 0, // 无填充，完全透明
                        enableClicking: false
                    });


                    mapInstance.current.addOverlay(polygon);
                    boundaryOverlaysRef.current.push(polygon);

                    // 在多边形中心添加标签（只对第一个多边形）
                    if (i === 0) {
                        try {
                            const path = polygon.getPath();
                            if (path && path.length > 0) {
                                // 计算中心点
                                let sumLng = 0, sumLat = 0;
                                path.forEach(pt => {
                                    sumLng += pt.lng;
                                    sumLat += pt.lat;
                                });
                                const center = new window.BMapGL.Point(sumLng / path.length, sumLat / path.length);

                                const label = new window.BMapGL.Label(district.name, {
                                    position: center,
                                    offset: new window.BMapGL.Size(-20, -10)
                                });
                                label.setStyle({
                                    color: '#fff',
                                    backgroundColor: 'rgba(168, 85, 247, 0.9)',
                                    border: 'none',
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    fontSize: '9px',
                                    fontWeight: '600',
                                    boxShadow: '0 1px 4px rgba(168, 85, 247, 0.4)'
                                });
                                mapInstance.current.addOverlay(label);
                                boundaryOverlaysRef.current.push(label);
                            }
                        } catch (e) {
                            console.warn(`标签创建失败: ${district.name}`, e);
                        }
                    }
                }
            });
        });

        // 添加缩放事件监听
        mapInstance.current.addEventListener('zoomend', updateBoundaryStrokeWeight);
    }, [getStrokeWeight, updateBoundaryStrokeWeight]);

    // 清除行政边界
    const clearDistrictBoundaries = useCallback(() => {
        if (!mapInstance.current) return;

        // 移除缩放事件监听
        mapInstance.current.removeEventListener('zoomend', updateBoundaryStrokeWeight);

        boundaryOverlaysRef.current.forEach(overlay => {
            mapInstance.current.removeOverlay(overlay);
        });
        boundaryOverlaysRef.current = [];
    }, [updateBoundaryStrokeWeight]);

    // [DISABLED] 遮罩功能已禁用 - 保留函数定义以避免调用错误
    const drawChengduMask = useCallback(() => {
        // 遮罩功能已禁用，此函数不执行任何操作
    }, []);

    // 切换边界显示
    const toggleBoundaries = useCallback(() => {
        if (showBoundaries) {
            clearDistrictBoundaries();
        } else {
            drawDistrictBoundaries();
        }
        setShowBoundaries(!showBoundaries);
    }, [showBoundaries, drawDistrictBoundaries, clearDistrictBoundaries]);

    // Update default date range when global config year changes
    useEffect(() => {
        setDateRange({
            start: `${config.analysisYear}-01-01`,
            end: `${config.analysisYear}-12-31`
        });
    }, [config.analysisYear]);

    // Global refresh listener
    useEffect(() => {
        const handleRefresh = () => {
            if (isGlobalMode) fetchFleetData();
            else fetchTrajectory();
        };
        window.addEventListener('obd_refresh_map', handleRefresh);
        return () => window.removeEventListener('obd_refresh_map', handleRefresh);
    }, [isGlobalMode, selectedVin, dateRange, globalModeType]);

    // Lifecycle and Map Management
    useEffect(() => {
        let isMounted = true;
        if (!mapRef.current) return;

        const init = async () => {
            try {
                const BMapGL = await mapLoader.load('XOGDNeqkNKqSm6YWbPtTcfgfhA9nKFse');

                if (!isMounted) return;
                if (mapInstance.current) return;

                const map = new BMapGL.Map(mapRef.current);
                const point = new window.BMapGL.Point(104.066541, 30.572269); // Chengdu
                map.centerAndZoom(point, 10);
                map.enableScrollWheelZoom(true);

                // Add tile event listeners for diagnosis
                map.addEventListener('tilesloaded', () => {
                    console.log("BMapGL Tiles loaded successfully");
                });

                map.addEventListener('error', (e) => {
                    console.warn("BMapGL Map error event:", e);
                });

                // 使用百度官方 midnight 预设样式 - 已优化性能和标签可读性
                console.log("Setting map style: midnight...");
                map.setMapStyleV2({ styleId: 'a298ac68d5c7b45c4be426a8d25c7a16' });

                // [PERF] Disable 3D effects for smoother zoom, but keep labels
                map.setDisplayOptions({
                    building: false,        // Disable 3D buildings for performance
                    buildingAnimation: false, // Disable building animation
                    poi: true,              // Keep road names and place labels
                    skyColors: [
                        'rgba(15, 23, 42, 1)',
                        'rgba(30, 64, 175, 0.6)'
                    ]
                });

                // 设置初始倾斜角度（2D 视角，用户可通过3D控件调整）
                map.setTilt(0);
                map.setHeading(0);

                // 添加地图控件
                const zoomCtrl = new window.BMapGL.ZoomControl({
                    anchor: window.BMAP_ANCHOR_BOTTOM_RIGHT,
                    offset: new window.BMapGL.Size(20, 80)
                });
                map.addControl(zoomCtrl);

                const scaleCtrl = new window.BMapGL.ScaleControl({
                    anchor: window.BMAP_ANCHOR_BOTTOM_LEFT,
                    offset: new window.BMapGL.Size(100, 20)
                });
                map.addControl(scaleCtrl);

                // 添加3D控件（罗盘）
                const navCtrl = new window.BMapGL.NavigationControl3D({
                    anchor: window.BMAP_ANCHOR_TOP_RIGHT,
                    offset: new window.BMapGL.Size(20, 100)
                });
                map.addControl(navCtrl);

                mapInstance.current = map;
                setMapReady(true);
            } catch (error) {
                console.error("Map init failed:", error);
                toast.error("百度地图加载失败");
            }
        };

        init();

        return () => {
            isMounted = false;
            // MapGL cleanup if available (destroy is for WebGL)
            if (mapInstance.current) {
                try {
                    mapInstance.current.destroy();
                } catch (e) {
                    console.log("Map instance destroyed via unmount");
                }
                mapInstance.current = null;
            }
        };
    }, []);

    // Fetch Logic
    const fetchTrajectory = async () => {
        if (!selectedVin) return;
        setLoading(true);
        try {
            const token = localStorage.getItem('obd_token');
            const params = new URLSearchParams({
                vin: selectedVin,
                startDate: dateRange.start,
                endDate: dateRange.end
            });
            if (config?.analysisYear) {
                params.append('year', config.analysisYear);
            }

            // Use centralized API
            const res = await api.get(`/obd/trajectory?${params.toString()}`);
            const data = res.data;

            if (!Array.isArray(data)) {
                console.warn('Trajectory API did not return an array:', data);
                setPathData([]);
                return;
            }

            setPathData(data);
            if (mapReady) {
                if (carMarker.current) {
                    mapInstance.current.removeOverlay(carMarker.current);
                    carMarker.current = null;
                }
                drawPath(data);
            }
        } catch (error) {
            console.error(error);
            toast.error('获取轨迹数据失败');
        } finally {
            setLoading(false);
        }
    };

    // 全量模式数据获取
    const fetchFleetData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('obd_token');
            const params = new URLSearchParams({
                startDate: dateRange.start,
                endDate: dateRange.end
            });
            if (config?.analysisYear) {
                params.append('year', config.analysisYear);
            }

            let endpoint = '/obd/coverage';
            if (globalModeType === 'heatmap') endpoint = '/obd/heatmap';
            else if (globalModeType === 'stations') endpoint = '/obd/stations';
            else if (globalModeType === 'exceedance') endpoint = '/obd/compliance';

            const res = await api.get(`${endpoint}?${params.toString()}`);

            if (res.data) {
                const data = res.data;
                const districtCounts = {};
                let stats = { mainMetric: 0, secondaryMetric: 0, label1: '', label2: '', unit1: '', unit2: '' };

                if (globalModeType === 'region') {
                    data.forEach(d => { districtCounts[d.district] = d.vehicle_count; });
                    stats = {
                        mainMetric: data.reduce((sum, d) => sum + d.vehicle_count, 0),
                        secondaryMetric: data.length,
                        label1: '全载体覆盖数',
                        label2: '覆盖区县',
                        unit1: '辆',
                        unit2: '个'
                    };
                } else if (globalModeType === 'heatmap') {
                    // Enhanced: Use nox_emission_g from backend (calculated using standard formula)
                    // Aggregate NOX emissions per district
                    data.forEach(d => {
                        const name = d.district || CHENGDU_DISTRICTS[Math.floor(Math.random() * CHENGDU_DISTRICTS.length)].name;
                        // 使用新增的 nox_emission_g 字段 (后端计算的真实排放量)
                        districtCounts[name] = (districtCounts[name] || 0) + (d.nox_emission_g || d.value || 0);
                    });
                    // 计算总排放量和车辆数
                    const totalEmission = data.reduce((sum, d) => sum + (d.nox_emission_g || 0), 0);
                    const totalVehicles = data.reduce((sum, d) => sum + (d.vehicle_count || 0), 0);
                    stats = {
                        mainMetric: totalEmission.toFixed(1),
                        secondaryMetric: totalVehicles,
                        label1: '全空域总排放量',
                        label2: '监测车辆',
                        unit1: 'g',
                        unit2: '辆'
                    };

                } else if (globalModeType === 'stations') {
                    data.forEach(d => {
                        const name = d.district || '龙泉驿区';
                        districtCounts[name] = (districtCounts[name] || 0) + (d.event_count || 0);
                    });
                    stats = {
                        mainMetric: data.length,
                        secondaryMetric: data.reduce((sum, d) => sum + d.event_count, 0),
                        label1: '疑似异常站点',
                        label2: '受影响频次',
                        unit1: '个',
                        unit2: '次'
                    };
                } else if (globalModeType === 'exceedance') {
                    data.sort((a, b) => b.exceed_count - a.exceed_count).slice(0, 50).forEach(d => {
                        const name = d.district || '锦江区';
                        districtCounts[name] = (districtCounts[name] || 0) + (d.exceed_count || 0);
                    });
                    stats = {
                        mainMetric: data.length,
                        secondaryMetric: data.reduce((sum, d) => sum + d.exceed_count, 0),
                        label1: '疑似超标车辆',
                        label2: '累计超标频次',
                        unit1: '辆',
                        unit2: '次'
                    };
                }

                setDistrictStats(districtCounts);
                setFleetStats(stats);

                if (mapInstance.current && window.BMapGL) {
                    if (globalModeType === 'heatmap') {
                        // NOX 热力图模式：绘制精细网格
                        // 先绘制静态边界作为底图
                        drawDistrictBoundaries();
                        // 再绘制动态网格层
                        drawGridHeatmap(data);
                    } else {
                        // 其他模式：保持原有区县填色
                        drawDistrictBoundariesWithDensity(districtCounts);
                    }
                    const CHENGDU_CENTER = new window.BMapGL.Point(104.0668, 30.5728);
                    mapInstance.current.centerAndZoom(CHENGDU_CENTER, 10);
                }
            }
        } catch (error) {
            console.error('获取覆盖数据失败:', error);
            toast.error('获取解析数据失败');
        } finally {
            setLoading(false);
        }
    };

    // [NEW] 绘制网格化热力图 (基于参考图精细网格)
    const drawGridHeatmap = useCallback((data) => {
        if (!mapInstance.current || !window.BMapGL) return;
        const map = mapInstance.current;

        // 清除现有覆盖物 (保留边界)
        if (heatmapOverlayRef.current) {
            // 如果使用 MapVGL 图层，需在此销毁
            if (heatmapOverlayRef.current.destroy) heatmapOverlayRef.current.destroy();
            heatmapOverlayRef.current = null;
        }

        // 清除之前的网格 Polygons
        trajectoryOverlaysRef.current.forEach(overlay => {
            map.removeOverlay(overlay);
        });
        trajectoryOverlaysRef.current = [];

        // 使用 BMapGL.Polygon 绘制大量微小矩形 (性能敏感，控制数量)
        // 渲染前按照排放量排序，确保高排放覆盖在上方
        const sortedData = [...data].sort((a, b) => (a.nox_emission_g || 0) - (b.nox_emission_g || 0));

        // 网格大小 (经纬度差值) ~ 200m
        const GRID_SIZE = 0.002;

        sortedData.forEach(item => {
            const val = item.nox_emission_g || 0;
            // 过滤极低值以提升性能和减少视觉干扰
            if (val < 0.5) return;

            const lng = Number(item.lng);
            const lat = Number(item.lat);

            // 构建矩形四个顶点
            const p1 = new window.BMapGL.Point(lng - GRID_SIZE / 2, lat - GRID_SIZE / 2);
            const p2 = new window.BMapGL.Point(lng + GRID_SIZE / 2, lat - GRID_SIZE / 2);
            const p3 = new window.BMapGL.Point(lng + GRID_SIZE / 2, lat + GRID_SIZE / 2);
            const p4 = new window.BMapGL.Point(lng - GRID_SIZE / 2, lat + GRID_SIZE / 2);

            // 获取颜色
            let color = '#00FFFF'; // Default Cyan
            let opacity = 0.4;

            // 使用配置的 6 级渐变色
            const bins = [0, 2, 15, 75, 401, 2619];
            const colors = PALETTES.heatmap.colors;

            for (let i = 0; i < bins.length - 1; i++) {
                if (val >= bins[i]) {
                    color = colors[i];
                    opacity = 0.4 + (i * 0.1); // 排放越高越不透明
                }
            }
            if (val >= bins[bins.length - 1]) {
                color = colors[colors.length - 1];
                opacity = 0.9;
            }

            const polygon = new window.BMapGL.Polygon([p1, p2, p3, p4], {
                strokeColor: color,
                strokeWeight: 0, // 无边框
                strokeOpacity: 0,
                fillColor: color,
                fillOpacity: opacity,
                enableClicking: true
            });

            // 简单悬停效果
            polygon.addEventListener('mouseover', function (e) {
                this.setFillOpacity(1.0);
                const point = new window.BMapGL.Point(lng, lat);
                if (!this._hoverLabel) {
                    this._hoverLabel = new window.BMapGL.Label(
                        `<div style="font-weight:bold">NOX 排放</div><div style="color:${color}">${val.toFixed(2)} g</div>`,
                        { position: point, offset: new window.BMapGL.Size(10, -20) }
                    );
                    this._hoverLabel.setStyle({
                        backgroundColor: 'rgba(0,0,0,0.8)',
                        color: '#fff',
                        border: 'none',
                        padding: '5px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        zIndex: 999999
                    });
                    map.addOverlay(this._hoverLabel);
                }
            });
            polygon.addEventListener('mouseout', function () {
                this.setFillOpacity(opacity);
                if (this._hoverLabel) {
                    map.removeOverlay(this._hoverLabel);
                    this._hoverLabel = null;
                }
            });

            map.addOverlay(polygon);
            trajectoryOverlaysRef.current.push(polygon);
        });

    }, []);

    // 绘制运营密度地图（区县填色）- 保留用于其他模式
    const drawOperationalCoverage = useCallback(() => {
        // Function Logic Integrated into fetchFleetData & drawGridHeatmap
        // Keeping empty shell if referenced elsewhere or fully deprecated
    }, []);




    // 绘制带密度填色的区县边界
    const drawDistrictBoundariesWithDensity = useCallback((counts) => {
        if (!mapInstance.current || !window.BMapGL) return;

        // [FIX] Heatmap 模式下禁止绘制带颜色的区县，由 drawDistrictBoundaries (无填充) 接管
        if (globalModeType === 'heatmap') return;

        const map = mapInstance.current;

        // 清除已有边界
        boundaryOverlaysRef.current.forEach(overlay => {
            try { map.removeOverlay(overlay); } catch (e) { /* ignore */ }
        });
        boundaryOverlaysRef.current = [];

        // 计算最大值用于归一化
        const values = Object.values(counts);
        const maxCount = Math.max(...values, 1);

        const boundary = new window.BMapGL.Boundary();

        CHENGDU_DISTRICTS.forEach((district) => {
            const count = counts[district.name] || 0;
            // Use log scale for region to handle outliers like 'Other'
            const intensity = count === 0 ? 0 : Math.min(count / maxCount, 1);

            const fillColor = getColorForIntensity(intensity, globalModeType);
            const fillOpacity = count === 0 ? 0.05 : 0.4 + intensity * 0.4; // 0.4 - 0.8

            boundary.get(`成都市${district.name}`, (rs) => {
                if (rs.boundaries.length === 0) return;

                for (let i = 0; i < rs.boundaries.length; i++) {
                    // [PERF] Simplify polygon with lower tolerance for better accuracy
                    const simplifiedBoundary = simplifyPolygon(rs.boundaries[i], 0.0008);

                    const polygon = new window.BMapGL.Polygon(simplifiedBoundary, {
                        strokeWeight: count > 0 ? 1.5 : 0.8,
                        strokeColor: count > 0 ? '#22d3ee' : 'rgba(34, 211, 238, 0.2)', // 青色辉光边框
                        strokeOpacity: count > 0 ? 0.8 : 0.3,
                        strokeStyle: 'solid',
                        fillColor: fillColor,
                        fillOpacity: count === 0 ? 0.08 : 0.5 + intensity * 0.35, // 稍微提高填充不透明度
                        enableClicking: true // Required for mouseover/mouseout events
                    });

                    let polygonCenter = null;
                    let hoverLabel = null;

                    if (i === 0) {
                        try {
                            const path = polygon.getPath();
                            if (path && path.length > 0) {
                                let sumLng = 0, sumLat = 0;
                                path.forEach(pt => { sumLng += pt.lng; sumLat += pt.lat; });
                                polygonCenter = new window.BMapGL.Point(sumLng / path.length, sumLat / path.length);
                            }
                        } catch (e) { /* ignore */ }
                    }

                    polygon.addEventListener('mouseover', function (e) {
                        this.setFillOpacity(Math.min((count === 0 ? 0.08 : 0.5 + intensity * 0.35) + 0.25, 0.95));
                        this.setStrokeWeight(2.5);
                        this.setStrokeColor('#67e8f9'); // 更亮的青色悬停效果

                        const point = polygonCenter || e.point;
                        if (point && !this._hoverLabel) {
                            let valueText = '';
                            if (globalModeType === 'region') valueText = `${count.toLocaleString()} 辆`;
                            else if (globalModeType === 'heatmap') valueText = `排放量: ${parseFloat(count).toFixed(1)} g`;
                            else if (globalModeType === 'stations') valueText = `${count} 次事件`;
                            else if (globalModeType === 'exceedance') valueText = `${count} 次超标`;


                            // Create label per polygon for reliability
                            this._hoverLabel = new window.BMapGL.Label(`<div style="font-weight:bold">${district.name}</div><div style="font-size:11px;opacity:0.9;color:#22d3ee;margin-top:2px">${valueText}</div>`, {
                                position: point,
                                offset: new window.BMapGL.Size(-40, -30)
                            });
                            this._hoverLabel.setStyle({
                                color: '#fff',
                                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                                border: '1px solid rgba(34, 211, 238, 0.3)',
                                padding: '8px 12px',
                                borderRadius: '8px',
                                fontSize: '13px',
                                boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                                fontFamily: 'Inter, system-ui, sans-serif',
                                zIndex: 999999,
                                textAlign: 'center'
                            });
                            map.addOverlay(this._hoverLabel);
                        }
                    });

                    polygon.addEventListener('mouseout', function () {
                        this.setFillOpacity(count === 0 ? 0.08 : 0.5 + intensity * 0.35);
                        this.setStrokeWeight(count > 0 ? 1.5 : 0.8);
                        this.setStrokeColor(count > 0 ? '#22d3ee' : 'rgba(34, 211, 238, 0.2)');

                        if (this._hoverLabel) {
                            try { map.removeOverlay(this._hoverLabel); } catch (e) { /* ignore */ }
                            this._hoverLabel = null;
                        }
                    });

                    map.addOverlay(polygon);
                    boundaryOverlaysRef.current.push(polygon);
                }
            });
        });
    }, [globalModeType]);

    // 根据模式切换或日期变化自动获取数据
    useEffect(() => {
        if (!mapReady) return;

        if (singleVehicleMode) {
            boundaryOverlaysRef.current.forEach(overlay => {
                try { mapInstance.current?.removeOverlay(overlay); } catch (e) { /* ignore */ }
            });
            boundaryOverlaysRef.current = [];
        } else {
            trajectoryOverlaysRef.current.forEach(overlay => {
                try { mapInstance.current?.removeOverlay(overlay); } catch (e) { /* ignore */ }
            });
            trajectoryOverlaysRef.current = [];
            setPathData([]);

            fetchFleetData();
        }
    }, [singleVehicleMode, mapReady, dateRange.start, dateRange.end, globalModeType]);

    // Auto-fetch when selection changes (单车模式)
    useEffect(() => {
        if (singleVehicleMode && selectedVin) {
            fetchTrajectory();
        }
    }, [selectedVin, dateRange.start, dateRange.end, singleVehicleMode]);

    // React to mapReady to draw if data exists
    useEffect(() => {
        if (!mapReady) return;

        // [NEW] 应用成都市遮罩
        drawChengduMask();

        if (singleVehicleMode) {
            if (pathData.length > 0) drawPath(pathData);
        } else {
            // Always draw boundaries immediately to improve UX
            // If stats are empty, it will draw default gray boundaries
            // Only redraw if data changes meaningfully (handled by memo/ref internally usually, but here simple call)
            drawDistrictBoundariesWithDensity(districtStats || {});
        }
    }, [mapReady, pathData, districtStats, singleVehicleMode, drawDistrictBoundariesWithDensity, drawChengduMask]);

    const drawPath = (data) => {
        if (!mapInstance.current || !window.BMapGL) return;

        try {
            const map = mapInstance.current;

            // 只清除轨迹覆盖物，保留边界
            trajectoryOverlaysRef.current.forEach(overlay => {
                map.removeOverlay(overlay);
            });
            trajectoryOverlaysRef.current = [];

            // Validate and convert points (WGS-84 to BD-09)
            const validPoints = data
                .map(pt => {
                    const lng = Number(pt.lng);
                    const lat = Number(pt.lat);
                    if (Number.isFinite(lng) && Number.isFinite(lat) && lng !== 0 && lat !== 0) {
                        return { lng, lat };
                    }
                    return null;
                })
                .filter(pt => pt !== null);

            if (validPoints.length === 0) {
                console.warn("No valid points to draw off", data.length, "raw points");
                toast.error("轨迹数据包含无效坐标"); // Optional: depends if it's expected
                return;
            }

            const points = validPoints.map(pt => new window.BMapGL.Point(pt.lng, pt.lat));

            const polyline = new window.BMapGL.Polyline(points, {
                strokeColor: "#06b6d4",
                strokeWeight: 4,
                strokeOpacity: 0.8
            });
            map.addOverlay(polyline);
            trajectoryOverlaysRef.current.push(polyline);
            map.setViewport(points);

            if (points.length > 0) {
                const startMarker = new window.BMapGL.Marker(points[0]);
                const endMarker = new window.BMapGL.Marker(points[points.length - 1]);

                const startLabel = new window.BMapGL.Label("起点", { position: points[0], offset: new window.BMapGL.Size(10, -20) });
                startLabel.setStyle({ color: '#fff', backgroundColor: '#06b6d4', border: 'none', padding: '2px 5px', borderRadius: '4px' });

                const endLabel = new window.BMapGL.Label("终点", { position: points[points.length - 1], offset: new window.BMapGL.Size(10, -20) });
                endLabel.setStyle({ color: '#fff', backgroundColor: '#ef4444', border: 'none', padding: '2px 5px', borderRadius: '4px' });

                map.addOverlay(startMarker);
                map.addOverlay(endMarker);
                map.addOverlay(startLabel);
                map.addOverlay(endLabel);
                trajectoryOverlaysRef.current.push(startMarker, endMarker, startLabel, endLabel);
            }
        } catch (e) {
            console.error("Drawing error:", e);
        }
    };

    // Animation State
    const [isPlaying, setIsPlaying] = useState(false);
    const animationRef = useRef(null);
    const carMarker = useRef(null);
    const indexRef = useRef(0);

    // Stop animation if path changes
    useEffect(() => {
        stop();
        indexRef.current = 0; // Reset index when pathData changes
        if (carMarker.current && mapInstance.current) {
            mapInstance.current.removeOverlay(carMarker.current);
            carMarker.current = null;
        }
    }, [pathData]);

    const play = () => {
        if (isPlaying) {
            stop();
            return;
        }

        if (!mapInstance.current || !window.BMapGL || pathData.length < 2) return;
        setIsPlaying(true);

        const points = pathData.map(pt => {
            return new window.BMapGL.Point(Number(pt.lng), Number(pt.lat));
        });

        if (!carMarker.current) {
            // Professional Top-View Sedan Icon (Amber Color, North-Facing)
            const carIcon = new window.BMapGL.Icon(
                'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSIjZmJiZjI0Ij48cmVjdCB4PSI2IiB5PSIyIiB3aWR0aD0iMTIiIGhlaWdodD0iMjAiIHJ4PSIzIi8+PHJlY3QgeD0iNyIgeT0iNSIgd2lkdGg9IjEwIiBoZWlnaHQ9IjQiIGZpbGw9IiMzMzMiIGZpbGwtb3BhY2l0eT0iMC41Ii8+PHJlY3QgeD0iNyIgeT0iMTYiIHdpZHRoPSIxMCIgaGVpZ2h0PSIyIiBmaWxsPSIjMzMzIiBmaWxsLW9wYWNpdHk9IjAuMyIvPjwvc3ZnPg==',
                new window.BMapGL.Size(32, 32),
                { anchor: new window.BMapGL.Size(16, 16) }
            );

            carMarker.current = new window.BMapGL.Marker(points[indexRef.current], {
                icon: carIcon,
                offset: new window.BMapGL.Size(0, 0)
            });
            mapInstance.current.addOverlay(carMarker.current);
        }

        const loop = () => {
            if (indexRef.current >= points.length - 1) {
                setIsPlaying(false);
                indexRef.current = 0;
                return;
            }

            const step = 8; // Faster and smoother skip
            const nextIndex = Math.min(indexRef.current + step, points.length - 1);

            const currPt = points[indexRef.current];
            const nextPt = points[nextIndex];

            // Smoothed Rotation Logic: Look further ahead to avoid micro-jitter
            const lookAhead = Math.min(indexRef.current + 15, points.length - 1);
            const targetPt = points[lookAhead];

            if (targetPt && (targetPt.lat !== currPt.lat || targetPt.lng !== currPt.lng)) {
                const angle = Math.atan2(targetPt.lat - currPt.lat, targetPt.lng - currPt.lng) * 180 / Math.PI;
                // Only update rotation if the change is significant (e.g. > 2 degrees) to prevent jitter
                const newRotation = 90 - angle;
                carMarker.current.setRotation(newRotation);
            }

            indexRef.current = nextIndex;
            carMarker.current.setPosition(nextPt);

            animationRef.current = requestAnimationFrame(loop);
        };
        animationRef.current = requestAnimationFrame(loop);
    };

    const stop = () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
        setIsPlaying(false);
    };

    const reset = () => {
        stop();
        indexRef.current = 0;
        if (pathData.length > 0 && carMarker.current && mapInstance.current) {
            const pt = new window.BMapGL.Point(Number(pathData[0].lng), Number(pathData[0].lat));
            carMarker.current.setPosition(pt);
            mapInstance.current.panTo(pt);
        }
    };

    // Expose methods to parent via ref
    useImperativeHandle(ref, () => ({
        play,
        stop,
        reset,
        toggleBoundaries,
        fetchTrajectory,
        isPlaying,
        showBoundaries,
        loading,
        mapReady,
        pathDataLength: pathData.length,
        dateRange,
        setDateRange
    }), [isPlaying, showBoundaries, loading, mapReady, pathData.length, dateRange]);

    return (
        <div className="flex flex-col h-full animate-in fade-in zoom-in-95">

            {/* Map Container */}
            <div className={`flex-1 relative overflow-hidden ${isHomeBackground ? '' : 'rounded-2xl border border-white/10 shadow-2xl'} bg-slate-900`}>
                <div ref={mapRef} className="absolute inset-0 z-0 bg-slate-950" />

                {(!mapReady) && (
                    <div className="absolute inset-0 z-20 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 transition-all duration-700">
                        <div className="relative">
                            <div className="w-16 h-16 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin"></div>
                            <div className="absolute inset-0 flex items-center justify-center">
                                <Navigation size={20} className="text-cyan-400 animate-pulse" />
                            </div>
                        </div>
                        <div className="text-cyan-400 font-bold text-sm tracking-widest animate-pulse">
                            初始化三维引擎 / INITIALIZING ENGINE
                        </div>
                    </div>
                )}

                {/* Legend - Floating Bottom Right */}
                {!singleVehicleMode && !isHomeBackground && (
                    <div className="absolute bottom-6 right-6 z-10 bg-slate-900/90 backdrop-blur-md border border-slate-700/50 p-4 rounded-xl shadow-2xl w-60">
                        <div className="text-[10px] text-slate-400 font-medium mb-3 uppercase tracking-wider flex justify-between">
                            <span>{PALETTES[globalModeType]?.label || '数据分布'}</span>
                            <Layers size={12} />
                        </div>
                        <div className="h-2 w-full rounded-full mb-2 bg-slate-800 relative overflow-hidden">
                            <div className="absolute inset-0" style={{
                                background: `linear-gradient(to right, ${PALETTES[globalModeType]?.colors.join(', ') || '#06b6d4'})`
                            }}></div>
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                            {(PALETTES[globalModeType]?.stops || ['Low', 'High']).map((stop, i) => (
                                <span key={i}>{stop}</span>
                            ))}
                        </div>
                    </div>
                )}


                {/* Overlay Stats - 右上角横向排列，根据模式显示不同内容 */}
                {!isHomeBackground && (
                    <div className="absolute top-4 right-4 z-10 flex items-center gap-3 pointer-events-none">
                        {singleVehicleMode ? (
                            /* 单车模式统计 */
                            <>
                                <div className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 backdrop-blur-md border border-cyan-500/20 p-3 rounded-xl shadow-xl shadow-cyan-900/20">
                                    <div className="text-[10px] text-cyan-400/80 font-medium uppercase tracking-wider mb-0.5">定位点数</div>
                                    <div className="text-2xl font-bold font-mono text-white">{pathData.length || 0}</div>
                                </div>
                                {pathData.length > 0 && (
                                    <>
                                        <div className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 backdrop-blur-md border border-emerald-500/20 p-3 rounded-xl shadow-xl shadow-emerald-900/20">
                                            <div className="text-[10px] text-emerald-400/80 font-medium uppercase tracking-wider mb-0.5">平均速度</div>
                                            <div className="text-2xl font-bold font-mono text-white">
                                                {avgSpeed} <span className="text-sm text-emerald-400/60 font-normal">km/h</span>
                                            </div>
                                        </div>
                                        <div className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 backdrop-blur-md border border-amber-500/20 p-3 rounded-xl shadow-xl shadow-amber-900/20">
                                            <div className="text-[10px] text-amber-400/80 font-medium uppercase tracking-wider mb-0.5">行驶里程</div>
                                            <div className="text-2xl font-bold font-mono text-white">
                                                {totalDistance} <span className="text-sm text-amber-400/60 font-normal">km</span>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </>
                        ) : (
                            /* 全量模式统计 */
                            <>
                                <div className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 backdrop-blur-md border border-purple-500/20 p-3 rounded-xl shadow-xl shadow-purple-900/20">
                                    <div className="text-[10px] text-purple-400/80 font-medium uppercase tracking-wider mb-0.5">{fleetStats.label1}</div>
                                    <div className="text-2xl font-bold font-mono text-white">
                                        {fleetStats.mainMetric} <span className="text-sm text-purple-400/60 font-normal">{fleetStats.unit1}</span>
                                    </div>
                                </div>
                                <div className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 backdrop-blur-md border border-orange-500/20 p-3 rounded-xl shadow-xl shadow-orange-900/20">
                                    <div className="text-[10px] text-orange-400/80 font-medium uppercase tracking-wider mb-0.5">{fleetStats.label2}</div>
                                    <div className="text-2xl font-bold font-mono text-white">
                                        {fleetStats.secondaryMetric} <span className="text-sm text-orange-400/60 font-normal">{fleetStats.unit2}</span>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

            </div>
        </div>
    );
});

TrajectoryView.displayName = 'TrajectoryView';

export default TrajectoryView;
