/**
 * 指标提取工具
 * 从周报内容中提取关键指标和结构信息
 */

// 清洗摘要文本
const cleanSummary = (text, maxLength = 200) => {
    if (!text) return '';
    let cleaned = text
        .replace(/[\d.]{10,}/g, '')
        .replace(/\d+%/g, '')
        .replace(/\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

    const sentences = cleaned.split(/[。！？!?]/).filter(s => s.trim().length > 10);
    if (sentences.length > 0) {
        cleaned = sentences.slice(0, 3).join('. ') + '.';
    }

    if (cleaned.length > maxLength) {
        cleaned = cleaned.substring(0, maxLength) + '...';
    }
    return cleaned || '暂无摘要';
};

// 提取周报结构信息
const extractReportStructure = (content, title) => {
    const structure = {
        reportType: '',
        period: '',
        totalPeriod: '',
        dateRange: '',
        sections: []
    };

    if (/活动水平分析/.test(title)) {
        structure.reportType = '移动源活动水平分析周报';
    } else if (/污染防治攻坚/.test(title)) {
        structure.reportType = '移动源污染防治攻坚工作周报';
    }

    const periodMatch = title.match(/第(\d+)期/);
    if (periodMatch) structure.period = periodMatch[1];

    const totalMatch = title.match(/总第(\d+)期/);
    if (totalMatch) structure.totalPeriod = totalMatch[1];

    return structure;
};

// 提取关键指标（扩展版本 - 支持 20+ 指标）
const extractKeyMetrics = (content) => {
    const metrics = {};
    const cleanContent = content
        .replace(/\r\n/g, ' ')
        .replace(/\n/g, ' ')
        .replace(/(\d)\s+(\d)/g, '$1$2')
        .replace(/,/g, '');

    // ============ 机动车保有量相关 ============
    // 总保有量
    const vehicleMatch = cleanContent.match(/机动车保有量[^\d]*(\d{2,4}\.?\d*)\s*万辆/);
    if (vehicleMatch) {
        metrics.vehicleCount = vehicleMatch[1] + '万辆';
    }

    // 汽车保有量
    const carMatch = cleanContent.match(/汽车保有量[^\d]*(\d{2,4}\.?\d*)\s*万辆/);
    if (carMatch) {
        metrics.carCount = carMatch[1] + '万辆';
    }

    // ============ 新能源汽车 ============
    // 新能源车数量
    const nevMatch = cleanContent.match(/新能源[^万辆]{0,20}(\d{1,4}\.?\d*)\s*万辆/);
    if (nevMatch && parseFloat(nevMatch[1]) > 1) {
        metrics.nevCount = nevMatch[1] + '万辆';
    }

    // 新能源占比
    const nevRatioMatch = cleanContent.match(/新能源[^%]{0,30}占比[^\d]*(\d{1,3}\.?\d*)%/);
    if (nevRatioMatch) {
        metrics.nevRatio = nevRatioMatch[1] + '%';
    }

    // 纯电动/插电混动
    const bevMatch = cleanContent.match(/纯电动[^\d]*(\d{1,4}\.?\d*)\s*万辆/);
    if (bevMatch) metrics.bevCount = bevMatch[1] + '万辆';

    const phevMatch = cleanContent.match(/插电[^混动]*混动[^\d]*(\d{1,4}\.?\d*)\s*万辆/);
    if (phevMatch) metrics.phevCount = phevMatch[1] + '万辆';

    // ============ 排放标准分布 ============
    // 国IV及以下
    const g4Match = cleanContent.match(/国IV及以下[^\d]*(\d{1,4}\.?\d*)\s*万辆/);
    if (g4Match) {
        metrics.guo4BelowCount = g4Match[1] + '万辆';
    }

    // 国V
    const g5Match = cleanContent.match(/国V[^\d国]*(\d{1,4}\.?\d*)\s*万辆/);
    if (g5Match) {
        metrics.guo5Count = g5Match[1] + '万辆';
    }

    // 国VI
    const g6Match = cleanContent.match(/国VI[^\d]*(\d{1,4}\.?\d*)\s*万辆/);
    if (g6Match) {
        metrics.guo6Count = g6Match[1] + '万辆';
    }

    // 国VI占比
    const g6RatioMatch = cleanContent.match(/国VI[^%]*占比[^\d]*(\d{1,3}\.?\d*)%/);
    if (g6RatioMatch) {
        metrics.guo6Ratio = g6RatioMatch[1] + '%';
    }

    // ============ 老旧车辆 ============
    const oldCarMatch = cleanContent.match(/老旧车[^\d]*(\d{1,4}\.?\d*)\s*万辆/);
    if (oldCarMatch) {
        metrics.oldCarCount = oldCarMatch[1] + '万辆';
    }

    // 柴油货车
    const dieselMatch = cleanContent.match(/柴油货车[^\d]*(\d{1,4}\.?\d*)\s*万辆/);
    if (dieselMatch) {
        metrics.dieselTruckCount = dieselMatch[1] + '万辆';
    }

    // 老旧柴油货车
    const oldDieselMatch = cleanContent.match(/老旧柴油货车[^\d]*(\d{1,4}\.?\d*)\s*万辆/);
    if (oldDieselMatch) {
        metrics.oldDieselTruckCount = oldDieselMatch[1] + '万辆';
    }

    // ============ 监管数据 ============
    // 加油站数量
    const gasStationMatch = cleanContent.match(/加油站[^\d]*(\d{2,5})\s*座/);
    if (gasStationMatch) {
        metrics.gasStationCount = gasStationMatch[1] + '座';
    }

    // 油气回收检测
    const oilRecoveryMatch = cleanContent.match(/油气回收[^检测]*检[测查][^\d]*(\d{1,5})\s*[座次]/);
    if (oilRecoveryMatch) {
        metrics.oilRecoveryCheckCount = oilRecoveryMatch[1] + '次';
    }

    // 路检路查
    const roadCheckMatch = cleanContent.match(/路检路查[^\d]*(\d{1,6})\s*辆?次?/);
    if (roadCheckMatch) {
        metrics.roadCheckCount = roadCheckMatch[1] + '辆次';
    }

    // 超标车辆
    const exceedMatch = cleanContent.match(/超标[^\d]*(\d{1,5})\s*辆/);
    if (exceedMatch) {
        metrics.exceedCount = exceedMatch[1] + '辆';
    }

    // 超标率
    const exceedRateMatch = cleanContent.match(/超标率[^\d]*(\d{1,3}\.?\d*)%/);
    if (exceedRateMatch) {
        metrics.exceedRate = exceedRateMatch[1] + '%';
    }

    // 遥感监测
    const remoteMonitorMatch = cleanContent.match(/遥感监测[^\d]*(\d{1,6})\s*辆?次?/);
    if (remoteMonitorMatch) {
        metrics.remoteMonitorCount = remoteMonitorMatch[1] + '辆次';
    }

    // ============ 非道路移动机械 ============
    const nonRoadMatch = cleanContent.match(/非道路移动机械[^\d]*(\d{1,6})\s*台/);
    if (nonRoadMatch) {
        metrics.nonRoadMachineryCount = nonRoadMatch[1] + '台';
    }

    // 备案登记
    const registrationMatch = cleanContent.match(/[登记备案][备案登记][^\d]*(\d{1,6})\s*台/);
    if (registrationMatch) {
        metrics.machineryRegistrationCount = registrationMatch[1] + '台';
    }

    // ============ 增长/变化数据 ============
    // 环比增长
    const hbGrowthMatch = cleanContent.match(/环比增长[^\d]*(\d{1,3}\.?\d*)%/);
    if (hbGrowthMatch) {
        metrics.monthOnMonthGrowth = '+' + hbGrowthMatch[1] + '%';
    }

    // 环比下降
    const hbDeclineMatch = cleanContent.match(/环比下降[^\d]*(\d{1,3}\.?\d*)%/);
    if (hbDeclineMatch) {
        metrics.monthOnMonthDecline = '-' + hbDeclineMatch[1] + '%';
    }

    // 同比增长
    const tbGrowthMatch = cleanContent.match(/同比增长[^\d]*(\d{1,3}\.?\d*)%/);
    if (tbGrowthMatch) {
        metrics.yearOnYearGrowth = '+' + tbGrowthMatch[1] + '%';
    }

    // 同比下降
    const tbDeclineMatch = cleanContent.match(/同比下降[^\d]*(\d{1,3}\.?\d*)%/);
    if (tbDeclineMatch) {
        metrics.yearOnYearDecline = '-' + tbDeclineMatch[1] + '%';
    }

    // ============ 周报特有指标 ============
    // 老旧车合计（含国III及以下）
    const oldVehicleTotalMatch = cleanContent.match(/老旧车合计[^\d]*(\d{1,3}\.?\d*)\s*万辆/);
    if (oldVehicleTotalMatch) {
        metrics.oldVehicleTotal = oldVehicleTotalMatch[1] + '万辆';
    }

    // 企业门禁联网率
    const gatewayRateMatch = cleanContent.match(/联网率[^\d%]*(\d{1,3}\.?\d*)\s*%/);
    if (gatewayRateMatch) {
        metrics.gatewayNetworkRate = gatewayRateMatch[1] + '%';
    }

    // 黑烟车检测数
    const blackSmokeMatch = cleanContent.match(/黑烟车[^\d]*检测[^\d]*(\d{1,6})/);
    if (blackSmokeMatch) {
        metrics.blackSmokeDetection = blackSmokeMatch[1] + '辆次';
    }

    // 处罚金额（元）
    const penaltyAmountMatch = cleanContent.match(/处罚金额[^\d]*(\d{1,9})\s*(万?元)/);
    if (penaltyAmountMatch) {
        metrics.penaltyAmount = penaltyAmountMatch[1] + penaltyAmountMatch[2];
    }

    // 处罚率
    const penaltyRateMatch = cleanContent.match(/处罚率[^\d]*(\d{1,2}\.?\d*)/);
    if (penaltyRateMatch) {
        metrics.penaltyRate = penaltyRateMatch[1] + '%';
    }

    // 定期检验情况
    const periodicCheckMatch = cleanContent.match(/定期[排放]*检验[^\d]*(\d{1,6})\s*辆?次?/);
    if (periodicCheckMatch) {
        metrics.periodicInspection = periodicCheckMatch[1] + '辆次';
    }

    // 入户场检次数
    const onSiteCheckMatch = cleanContent.match(/入户[场检]*[^\d]*(\d{1,6})\s*次?/);
    if (onSiteCheckMatch) {
        metrics.onSiteInspection = onSiteCheckMatch[1] + '次';
    }

    // 活动水平 - 中心城区出行量
    const centralCityTripMatch = cleanContent.match(/中心城区[^\d]*出行量?[^\d]*(\d{1,4}\.?\d*)\s*万?/);
    if (centralCityTripMatch) {
        metrics.centralCityTrips = centralCityTripMatch[1] + '万';
    }

    // 重型柴油车出行
    const heavyDieselMatch = cleanContent.match(/重型柴油车[^\d]*(\d{1,4}\.?\d*)/);
    if (heavyDieselMatch) {
        metrics.heavyDieselTrips = heavyDieselMatch[1];
    }

    // 排放标准分布百分比（从表格提取）
    const emissionDistMatch = cleanContent.match(/占汽车比例[^\d]*(\d{1,2}\.?\d*)%[^\d]*(\d{1,2}\.?\d*)%[^\d]*(\d{1,2}\.?\d*)%[^\d]*(\d{1,2}\.?\d*)%[^\d]*(\d{1,2}\.?\d*)%[^\d]*(\d{1,2}\.?\d*)%/);
    if (emissionDistMatch) {
        metrics.emissionDistribution = {
            guo2Below: emissionDistMatch[1] + '%',
            guo3: emissionDistMatch[2] + '%',
            guo4: emissionDistMatch[3] + '%',
            guo5: emissionDistMatch[4] + '%',
            guo6: emissionDistMatch[5] + '%',
            nev: emissionDistMatch[6] + '%'
        };
    }

    // ============ 日期范围 ============
    const dateRangeMatch = cleanContent.match(/(\d{4})年(\d{1,2})月(\d{1,2})日[至到](\d{1,2})月?(\d{1,2})日/);
    if (dateRangeMatch) {
        metrics.dateRange = `${dateRangeMatch[1]}年${dateRangeMatch[2]}月${dateRangeMatch[3]}日至${dateRangeMatch[4]}月${dateRangeMatch[5]}日`;
    }

    // 期数提取
    const periodMatch = cleanContent.match(/第(\d{1,3})期/);
    if (periodMatch) {
        metrics.period = parseInt(periodMatch[1]);
    }

    // 总第期数
    const totalPeriodMatch = cleanContent.match(/总第(\d{1,3})期/);
    if (totalPeriodMatch) {
        metrics.totalPeriod = parseInt(totalPeriodMatch[1]);
    }

    return metrics;
};

module.exports = {
    cleanSummary,
    extractReportStructure,
    extractKeyMetrics
};
