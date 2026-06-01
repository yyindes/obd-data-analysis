/**
 * OBD 数据分析算法常量与函数
 * 基于 GB17691-2018《重型柴油车污染物排放限值（国六）》
 */

// ===== NOx 排放阈值 (ppm) =====
const NOX_THRESHOLDS = {
    LIMIT_GB6: 500,        // 国六PEMS限值
    OBD_THRESHOLD: 1250,   // 2.5倍OBD触发阈值
    WARNING: 400,          // 预警阈值
    CRITICAL: 700,         // 严重超标
    EXTREME: 900           // 极端超标
};

// ===== SCR 系统阈值 =====
const SCR_THRESHOLDS = {
    MIN_TEMP: 200,         // 起活温度 ℃
    OPTIMAL_TEMP: 350,     // 最佳效率温度 ℃
    MAX_TEMP: 550,         // 最高安全温度 ℃
    MIN_EFFICIENCY: 50,    // 最低合格效率 %
    GOOD_EFFICIENCY: 80    // 良好效率 %
};

// ===== DPF 阈值 (kPa) =====
const DPF_THRESHOLDS = {
    NORMAL_PRESSURE: 15,   // 正常背压
    WARNING_PRESSURE: 30,  // 警告背压
    CRITICAL_PRESSURE: 45, // 堵塞风险
    REGEN_TEMP: 550        // 再生温度 ℃
};

// ===== 尿素消耗阈值 =====
const UREA_THRESHOLDS = {
    MIN_LEVEL: 10,         // 最低液位 %
    NORMAL_CONSUMPTION: 0.06, // 正常消耗率 (相对柴油)
    LOW_CONSUMPTION: 0.03  // 异常低消耗（可能作弊）
};

// ===== 风险等级枚举 =====
const RISK_LEVELS = {
    CRITICAL: { code: 'CRITICAL', label: '严重超标', color: 'rose', priority: 1 },
    HIGH: { code: 'HIGH', label: '高风险', color: 'red', priority: 2 },
    MEDIUM: { code: 'MEDIUM', label: '中风险', color: 'orange', priority: 3 },
    WARNING: { code: 'WARNING', label: '预警', color: 'yellow', priority: 4 },
    NORMAL: { code: 'NORMAL', label: '正常', color: 'green', priority: 5 }
};

// ===== NOX 排放量计算参数 (基于标准公式) =====
// 参考: 2-5NOX排放清单车流量清单计算.py
const NOX_EMISSION_PARAMS = {
    RHO_FUEL: 0.85,      // 燃料密度 (kg/L)
    M_NOX: 46.0,         // NOx 摩尔质量 (g/mol)
    K_LOSS: 0.05,        // 质量损失系数 (5%)
    M_EXHAUST: 29.0,     // 排气平均摩尔质量 (g/mol)
    ALPHA: 25.0          // 空燃比 (典型柴油机)
};

// ===== 热力图颜色配置 (参考龙泉驿数据优化) =====
const HEATMAP_CONFIG = {
    // NOX 排放量分级 (单位: g)
    NOX_BINS: [0, 2, 15, 75, 401, 2619],
    NOX_COLORS: ['#00FFFF', '#87CEFA', '#1E90FF', '#FFD700', '#FF8C00', '#FF0000'],
    // 车流量分级
    TRAFFIC_BINS: [0, 57, 185, 487, 1151, 4096],
    TRAFFIC_COLORS: ['#E0FFFF', '#87CEEB', '#4169E1', '#8A2BE2', '#9400D3', '#FF1493'],
    // 网格精度 (约 220m × 190m)
    GRID_SIZE: 0.002
};

/**
 * 计算 NOX 瞬时排放速率 (g/s)
 * 公式: E_NOx = (P_NOx × (Q_aM + Q_fM) × M_NOx × (1 - k_loss)) / (M_exhaust × 3.6 × 10^6)
 * 
 * @param {number} scrNoxOutput - SCR 下游 NOx 浓度 (ppm)
 * @param {number} airInflow - 进气质量流量 (kg/h)
 * @param {number} engineFlowRate - 发动机燃油流量 (L/h)
 * @returns {number} NOx 排放速率 (g/s)
 */
function calculateNoxEmissionRate(scrNoxOutput, airInflow, engineFlowRate) {
    // 参数验证
    if (!scrNoxOutput || scrNoxOutput <= 0) return 0;

    const { RHO_FUEL, M_NOX, K_LOSS, M_EXHAUST } = NOX_EMISSION_PARAMS;

    // 计算燃料质量流量 (kg/h)
    const fuelMassFlow = (engineFlowRate || 0) * RHO_FUEL;

    // 总排气质量流量 (kg/h)
    const exhaustMassFlow = (airInflow || 0) + fuelMassFlow;

    if (exhaustMassFlow <= 0) return 0;

    // 计算 NOx 排放速率 (g/s)
    const eNox = (scrNoxOutput * 1e-6) * exhaustMassFlow * (M_NOX / M_EXHAUST) * (1 - K_LOSS) / 3.6;

    return Math.max(eNox, 0);
}

/**
 * NOx 合规分类算法
 * @param {number} avgNox - 平均 NOx ppm
 * @param {number} maxNox - 最大 NOx ppm
 * @param {number} exceedCount - 超标次数
 * @param {number} totalPoints - 总数据点
 */
function classifyNoxCompliance(avgNox, maxNox, exceedCount, totalPoints) {
    const exceedRate = totalPoints > 0 ? exceedCount / totalPoints : 0;

    // 严重超标：平均值远超国六限值 或 超标率>30%
    if (avgNox > NOX_THRESHOLDS.CRITICAL || exceedRate > 0.3) {
        return RISK_LEVELS.CRITICAL;
    }
    // 高风险：超过国六限值
    if (avgNox > NOX_THRESHOLDS.LIMIT_GB6 || exceedRate > 0.15) {
        return RISK_LEVELS.HIGH;
    }
    // 中风险：接近限值
    if (avgNox > NOX_THRESHOLDS.WARNING || exceedRate > 0.08) {
        return RISK_LEVELS.MEDIUM;
    }
    // 预警：轻微超标
    if (maxNox > NOX_THRESHOLDS.LIMIT_GB6 || exceedRate > 0.03) {
        return RISK_LEVELS.WARNING;
    }
    return RISK_LEVELS.NORMAL;
}

/**
 * SCR 效率计算算法
 */
function calculateSCREfficiency(noxInput, noxOutput, scrTemp, ureaLevel) {
    if (!noxInput || noxInput <= 0) return null;

    const rawEfficiency = ((noxInput - noxOutput) / noxInput) * 100;

    // 温度修正因子
    let tempFactor = 1.0;
    if (scrTemp < SCR_THRESHOLDS.MIN_TEMP) {
        tempFactor = 0.3; // 低温未起活
    } else if (scrTemp < SCR_THRESHOLDS.OPTIMAL_TEMP) {
        tempFactor = 0.5 + 0.5 * (scrTemp - SCR_THRESHOLDS.MIN_TEMP) /
            (SCR_THRESHOLDS.OPTIMAL_TEMP - SCR_THRESHOLDS.MIN_TEMP);
    } else if (scrTemp > SCR_THRESHOLDS.MAX_TEMP) {
        tempFactor = 0.5; // 过热降效
    }

    // 尿素修正因子
    const ureaFactor = ureaLevel >= UREA_THRESHOLDS.MIN_LEVEL ? 1.0 :
        Math.max(0.3, ureaLevel / UREA_THRESHOLDS.MIN_LEVEL);

    const adjustedEfficiency = rawEfficiency * tempFactor * ureaFactor;

    let status = 'GOOD';
    if (adjustedEfficiency < SCR_THRESHOLDS.MIN_EFFICIENCY) status = 'FAILURE';
    else if (adjustedEfficiency < SCR_THRESHOLDS.GOOD_EFFICIENCY) status = 'DEGRADED';

    return { rawEfficiency, adjustedEfficiency, tempFactor, ureaFactor, status };
}

/**
 * DPF 状态评估
 */
function evaluateDPFStatus(avgPressure, maxPressure) {
    if (maxPressure > DPF_THRESHOLDS.CRITICAL_PRESSURE) {
        return { status: 'BLOCKED', action: '立即维护', risk: RISK_LEVELS.CRITICAL };
    }
    if (avgPressure > DPF_THRESHOLDS.WARNING_PRESSURE) {
        return { status: 'NEEDS_REGEN', action: '建议主动再生', risk: RISK_LEVELS.WARNING };
    }
    if (avgPressure < DPF_THRESHOLDS.NORMAL_PRESSURE) {
        return { status: 'GOOD', action: '状态良好', risk: RISK_LEVELS.NORMAL };
    }
    return { status: 'MONITOR', action: '持续监控', risk: RISK_LEVELS.MEDIUM };
}

/**
 * 综合合规评分
 */
function calculateComplianceScore(noxScore, scrScore, dpfScore, historyScore) {
    const weights = { nox: 0.40, scr: 0.30, dpf: 0.20, history: 0.10 };

    const total = noxScore * weights.nox +
        scrScore * weights.scr +
        dpfScore * weights.dpf +
        historyScore * weights.history;

    let grade = 'D';
    if (total >= 85) grade = 'A';
    else if (total >= 70) grade = 'B';
    else if (total >= 55) grade = 'C';

    return { score: Math.round(total), grade };
}

module.exports = {
    NOX_THRESHOLDS,
    SCR_THRESHOLDS,
    DPF_THRESHOLDS,
    UREA_THRESHOLDS,
    RISK_LEVELS,
    NOX_EMISSION_PARAMS,
    HEATMAP_CONFIG,
    classifyNoxCompliance,
    calculateSCREfficiency,
    evaluateDPFStatus,
    calculateComplianceScore,
    calculateNoxEmissionRate
};

