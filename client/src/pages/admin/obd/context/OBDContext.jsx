import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';

import api from '../../../../services/api';

const OBDContext = createContext();

export const useOBD = () => {
    const context = useContext(OBDContext);
    if (!context) {
        throw new Error('useOBD must be used within an OBDProvider');
    }
    return context;
};

export const OBDProvider = ({ children }) => {
    const [vehicles, setVehicles] = useState([]);
    const [selectedVin, setSelectedVin] = useState('');
    const [dateRange, setDateRange] = useState('24h'); // '24h', '7d', '30d', 'all', 'custom'
    const [customDateRange, setCustomDateRange] = useState({ startDate: null, endDate: null });
    const [config, setConfig] = useState(() => {
        const saved = localStorage.getItem('obd_config');
        return saved ? JSON.parse(saved) : { analysisYear: '2024' };
    });
    const [globalLoading, setGlobalLoading] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [showBenchmark, setShowBenchmark] = useState(true);
    const [singleVehicleMode, setSingleVehicleMode] = useState(false); // false = 全量分析, true = 单车分析

    // P1: 统一全局日期范围
    const [globalDateRange, setGlobalDateRange] = useState(() => ({
        start: `${localStorage.getItem('obd_config') ? JSON.parse(localStorage.getItem('obd_config')).analysisYear : '2024'}-01-01`,
        end: `${localStorage.getItem('obd_config') ? JSON.parse(localStorage.getItem('obd_config')).analysisYear : '2024'}-12-31`
    }));

    const updateConfig = (newConfig) => {
        const updated = { ...config, ...newConfig };
        setConfig(updated);
        localStorage.setItem('obd_config', JSON.stringify(updated));

        // When year changes, update custom range default and switch to custom mode
        if (newConfig.analysisYear) {
            setCustomDateRange({
                startDate: `${newConfig.analysisYear}-01-01`,
                endDate: `${newConfig.analysisYear}-12-31`
            });
            setDateRange('custom'); // Auto-switch to custom range to show the selected year
        }
    };

    // Initialize custom date range based on analysis year if not set
    useEffect(() => {
        if (!customDateRange.startDate) {
            setCustomDateRange({
                startDate: `${config.analysisYear}-01-01`,
                endDate: `${config.analysisYear}-12-31`
            });
        }
    }, [config.analysisYear, customDateRange.startDate]);

    const triggerRefresh = () => {
        setRefreshKey(prev => prev + 1);
        toast.success('正在同步数据...');
    };

    // Fetch Vehicle List
    const fetchVehicles = useCallback(async () => {
        setGlobalLoading(true);
        try {
            const res = await api.get('/obd/vehicles');
            const data = res.data;
            const vinList = data.map(v => v.vin);
            setVehicles(vinList);

            if (vinList.length > 0 && !selectedVin) {
                setSelectedVin(vinList[0]);
            }
        } catch (error) {
            console.error('Failed to fetch vehicles:', error);
            // Don't show toast if it's 401 because we redirect
            if (error.response?.status !== 401) {
                toast.error('无法获取车辆列表');
            }
        } finally {
            setGlobalLoading(false);
        }
    }, [selectedVin]);

    // Initial Load
    useEffect(() => {
        fetchVehicles();
    }, [fetchVehicles]);

    const value = React.useMemo(() => ({
        vehicles,
        selectedVin,
        setSelectedVin,
        dateRange,
        setDateRange,
        customDateRange,
        setCustomDateRange,
        config,
        updateConfig,
        globalLoading,
        triggerRefresh,
        refreshVehicles: fetchVehicles,
        showBenchmark,
        setShowBenchmark,
        singleVehicleMode,
        setSingleVehicleMode,
        globalDateRange,
        setGlobalDateRange
    }), [
        vehicles, selectedVin, dateRange, customDateRange,
        config, globalLoading, showBenchmark, singleVehicleMode, globalDateRange, fetchVehicles
    ]);

    return (
        <OBDContext.Provider value={value}>
            {children}
        </OBDContext.Provider>
    );
};
