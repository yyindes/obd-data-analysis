/**
 * AI 智能体工具服务
 * 包含所有可供 AI 调用的工具定义
 */



const { query, queryOne, run, isPostgres } = require('../../db');
const rag = require('../rag');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const clickhouseService = require('../clickhouse'); // AI4 Fusion


// ============ 动态代理协作 ============
// 允许 Agent 将任务委派给其他专家 Agent
const { getAgentProfile } = require('../agents/registry');
// Note: runReActLoop will be required dynamically to avoid circular dependency loop if reactAgent requires aiTools
// reactAgent -> aiTools -> reactAgent


// ============ SQL 兼容辅助函数 ============

// 日期转换（PostgreSQL用::date，SQLite用date()）
const dateColumn = (col) => isPostgres ? `${col}::date` : `date(${col})`;

// 当前日期
const currentDate = () => isPostgres ? 'CURRENT_DATE' : "date('now')";

// 时间间隔
const interval = (days) => isPostgres ? `NOW() - INTERVAL '${days} days'` : `datetime('now', '-${days} days')`;

// ILIKE 兼容（SQLite 不支持 ILIKE）
const ilike = (col, paramNum) => isPostgres ? `${col} ILIKE $${paramNum}` : `${col} LIKE $${paramNum}`;

// ============ 辅助函数 ============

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

  // ============ 周报特有指标（基于第26/27期结构分析）============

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


// ============ 工具权限配置 ============
const TOOL_PERMISSIONS = {
  get_equipment_stats: 'equipment:access',
  search_equipment: 'equipment:access',
  get_equipment_detail: 'equipment:access',
};

// 检查用户权限
const checkUserPermission = async (userId, requiredPermission) => {
  const user = await queryOne('SELECT role, permissions FROM users WHERE id = $1', [userId]);
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'superadmin') return true;

  const permissions = user.permissions || '';
  if (permissions === '*') return true;

  const permList = permissions.split(',').map(p => p.trim());
  for (const perm of permList) {
    if (perm === requiredPermission) return true;
    if (perm.endsWith(':*')) {
      const prefix = perm.slice(0, -1);
      if (requiredPermission.startsWith(prefix)) return true;
    }
  }
  return false;
};

// ============ 工具定义 ============
const TOOLS = {
  // 搜索文档
  search_documents: {
    description: '搜索知识库文档，支持语义搜索和关键词搜索',
    parameters: ['keyword'],
    execute: async (params, userId) => {
      try {
        const searchQuery = params.keyword || '';
        let results = [];

        // 尝试 RAG 搜索
        try {
          const { hybridSearch, getIndexStatus } = require('../rag');
          const status = await getIndexStatus();

          if (status.indexed > 0) {
            const ragResults = await hybridSearch(searchQuery, 5);
            if (ragResults && ragResults.length > 0) {
              const docIds = [...new Set(ragResults.map(r => r.doc_id))];
              const placeholders = docIds.map((_, i) => `$${i + 1}`).join(',');
              const docs = await query(`
                SELECT d.id, d.title, d.content, d.tags, c.name as category_name, u.username as author,
                       d.created_at
                FROM documents d
                LEFT JOIN categories c ON d.category_id = c.id
                LEFT JOIN users u ON d.author_id = u.id
                WHERE d.id IN (${placeholders})
              `, docIds);

              const docMap = new Map(docs.map(d => [d.id, d]));
              results = ragResults
                .filter(r => docMap.has(r.doc_id))
                .map(r => {
                  const doc = docMap.get(r.doc_id);
                  return {
                    id: doc.id,
                    title: doc.title,
                    summary: cleanSummary(r.chunk_text, 500),
                    category: doc.category_name,
                    author: doc.author,
                    score: r.score
                  };
                });
            }
          }
        } catch (e) {
          console.log('[search_documents] RAG搜索失败:', e.message);
        }

        // 回退到关键词搜索
        if (results.length === 0) {
          const keyword = `%${searchQuery}%`;
          const docs = await query(`
            SELECT d.id, d.title, d.content, d.tags, c.name as category_name, u.username as author,
                   d.created_at
            FROM documents d
            LEFT JOIN categories c ON d.category_id = c.id
            LEFT JOIN users u ON d.author_id = u.id
            WHERE d.title ILIKE $1 OR d.content ILIKE $1 OR d.tags ILIKE $1
            ORDER BY d.updated_at DESC
            LIMIT 5
          `, [keyword]);

          results = docs.map(d => ({
            id: d.id,
            title: d.title,
            summary: cleanSummary(d.content, 500),
            category: d.category_name,
            author: d.author
          }));
        }

        return {
          success: true,
          data: results,
          message: results.length > 0 ? `找到 ${results.length} 篇相关文档` : '未找到相关文档'
        };
      } catch (error) {
        console.error('search_documents error:', error);
        return { success: false, message: '搜索文档时出错: ' + error.message };
      }
    }
  },

  // 保存记忆
  // Phase 2: Memory
  save_memory: {
    description: '保存关于用户的关键信息',
    parameters: ['content', 'category'],
    execute: async (params, userId) => {
      try {
        const { addMemory } = require('../memory');
        const { content, category } = params;
        if (!content) return { success: false, message: '内容不能为空' };

        await addMemory(userId, content, category || 'fact');
        return { success: true, message: `已记住: ${content}` };
      } catch (error) {
        return { success: false, message: '记忆保存失败: ' + error.message };
      }
    }
  },

  add_watcher_rule: {
    description: '添加动态监控规则',
    parameters: ['name', 'description', 'condition', 'action_type', 'action_payload'],
    execute: async (params, userId) => {
      try {
        const { addRule } = require('../dynamicWatcher');
        const { name, description, condition, action_type, action_payload } = params;

        // 简单的安全检查
        if (/require|process|exec|eval|import/.test(condition)) {
          return { success: false, message: '规则表达式包含非法关键字' };
        }

        const id = await addRule(userId, name, description, condition, action_type, action_payload);
        return { success: true, message: `规则 "${name}" 已添加 (ID: ${id})` };
      } catch (error) {
        return { success: false, message: '添加规则失败: ' + error.message };
      }
    }
  },

  // Phase 2: Multi-Agent Collaboration
  transfer_to_agent: {
    description: '【高级】将特定子任务委派给更专业的 Agent 处理。例如：遇到需要查数据库的问题，转交给 DATA_ANALYST；需要写周报，转给 CONTENT_WRITER。',
    parameters: ['target_agent', 'task_description', 'context'],
    execute: async (params, userId, options = {}) => {
      try {
        const { target_agent, task_description, context } = params;
        const { onStep, conversationId } = options; // Get streaming callback & conversationId

        // 1. 验证目标角色
        const profile = getAgentProfile(target_agent);
        if (!profile || profile.name === 'Generalist' && target_agent !== 'GENERALIST') {
          // Fallback or error handling
        }

        console.log(`🔀 [Agent Handoff] Transferring to ${profile.name} (${target_agent})`);

        // 1.5 全程接管模式：更新数据库中的 agent_id，这样前端刷新后会显示为新角色
        if (conversationId) {
          // 只有当明确是转接给另一个角色时才更新
          // 使用 run() 避免循环依赖 (db module is safe)
          const { run } = require('../../db');
          try {
            await run('UPDATE conversations SET agent_id = $1, updated_at = NOW() WHERE id = $2', [target_agent, conversationId]);
            console.log(`[Agent Handoff] Updated conversation ${conversationId} owner to ${target_agent}`);
          } catch (dbError) {
            console.error('[Agent Handoff] Failed to update conversation owner:', dbError);
          }
        }

        // 2. 动态加载 ReAct 引擎 (避免循环依赖)
        const { runReActLoop } = require('../reactAgent');

        // 3. 构造子任务的上下文
        // 我们将父 Agent 的 context 作为 memory 传入，或者直接拼接在 Prompt 里
        const subTaskPrompt = `
        [System: 来自上级 Agent 的委派任务]
        
        背景上下文: ${context || '无'}
        
        任务目标: ${task_description}
        
        请作为 ${profile.name} 完成此任务，并直接返回结果。
        `;

        // 4. 执行子循环
        const result = await runReActLoop(userId, subTaskPrompt, [], {
          maxSteps: 5,
          onStep: (step) => {
            // Forward sub-agent steps to parent stream
            if (onStep) {
              if (step.type === 'thought') {
                // Prefix thought with Agent Name
                onStep({
                  ...step,
                  thought: `[${profile.name}] ${step.thought}`
                });
              } else {
                onStep(step);
              }
            }
          }
        }, profile);

        return {
          success: true,
          data: result.answer,
          message: `[${profile.name} 执行完毕] 结果已返回。`
        };

      } catch (error) {
        console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
        console.error('Transfer failed CRITICAL ERROR:', error);
        console.error('Stack:', error.stack);
        console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
        return { success: false, message: 'Delegation failed: ' + error.message };
      }
    }
  },

  // ==================== OBD Analysis (AI4) ====================
  analyze_obd_data: {
    description: '深度分析 OBD 车辆数据。支持实时诊断 (Real-time) 和 统计分析 (Analysis) 两种模式。',
    parameters: ['metric', 'aggregation', 'time_range', 'vin', 'dimension', 'scope'],
    execute: async (params, userId) => {
      try {
        const { metric, aggregation, time_range = '24h', vin, dimension = 'day', scope = 'fleet' } = params;

        // Time Range Map
        const rangeMap = {
          '24h': 'INTERVAL 24 HOUR',
          '7d': 'INTERVAL 7 DAY',
          '30d': 'INTERVAL 30 DAY',
          'all': 'INTERVAL 3650 DAY'
        };
        const interval = rangeMap[time_range] || 'INTERVAL 24 HOUR';

        // 1. Multi-Dimensional Analysis (New Feature)
        if (metric === 'analysis' || dimension) {
          let timeFunc = 'toStartOfDay';
          let format = '%Y-%m-%d';

          if (dimension === 'month') {
            timeFunc = 'toStartOfMonth';
            format = '%Y-%m';
          } else if (dimension === 'year') {
            timeFunc = 'toStartOfYear';
            format = '%Y';
          }

          let whereClause = `collect_time > now() - ${interval}`;
          let queryParams = {};

          if (scope === 'single' && vin) {
            whereClause += ' AND vin = {vin:String}';
            queryParams.vin = vin;
          }

          const query = `
                SELECT 
                    formatDateTime(${timeFunc}(collect_time), '${format}') as time_key,
                    max(mileage) - min(mileage) as total_distance,
                    avg(engine_flow_rate) as avg_fuel_rate,
                    avg(scr_nox_output) as avg_nox_out,
                    avg(engine_coolant) as avg_coolant,
                    count(DISTINCT vin) as active_vehicles
                FROM obd_data.obd_raw_data
                WHERE ${whereClause}
                GROUP BY time_key
                ORDER BY time_key ASC
            `;

          const resultSet = await clickhouseService.client.query({
            query,
            query_params: queryParams,
            format: 'JSONEachRow',
          });
          const result = await resultSet.json();

          return {
            success: true,
            data: result,
            message: `已完成 ${scope === 'single' ? vin : '车队'} 的 ${dimension} 维度分析`
          };
        }

        // 2. Original Real-time/Trend Logic
        // Metric Column Map
        const colMap = {
          'speed': 'car_speed',
          'rpm': 'engine_speed',
          'torque': 'engine_torque',
          'fuel_rate': 'engine_flow_rate',
          'coolant': 'engine_coolant',
          'nox_in': 'scr_nox_input',
          'nox_out': 'scr_nox_output',
          'dpf_pressure': 'dpf_pressure'
        };
        const col = colMap[metric] || 'car_speed';

        let query = '';
        let queryParams = {};

        if (metric === 'overview') {
          // General Overview
          query = `
                        SELECT 
                            count(DISTINCT vin) as distinct_vehicles,
                            avg(car_speed) as avg_speed,
                            avg(engine_flow_rate) as avg_fuel_rate,
                            avg(scr_nox_output) as avg_nox,
                            avg(dpf_pressure) as avg_dpf
                        FROM obd_data.obd_raw_data
                        WHERE collect_time > now() - ${interval}
                        ${vin ? `AND vin = {vin:String}` : ''}
                    `;
          queryParams = vin ? { vin } : {};
        } else if (aggregation === 'trend') {
          // Trend Analysis
          query = `
                        SELECT 
                            toStartOfHour(collect_time) as time,
                            avg(${col}) as value
                        FROM obd_data.obd_raw_data
                        WHERE collect_time > now() - ${interval}
                        ${vin ? `AND vin = {vin:String}` : ''}
                        GROUP BY time
                        ORDER BY time ASC
                    `;
          queryParams = vin ? { vin } : {};
        } else {
          // Scalar Aggregation
          const aggFunc = aggregation === 'max' ? 'max' : (aggregation === 'min' ? 'min' : 'avg');
          query = `
                        SELECT ${aggFunc}(${col}) as value
                        FROM obd_data.obd_raw_data
                        WHERE collect_time > now() - ${interval}
                        ${vin ? `AND vin = {vin:String}` : ''}
                    `;
          queryParams = vin ? { vin } : {};
        }

        const resultSet = await clickhouseService.client.query({
          query,
          query_params: queryParams,
          format: 'JSONEachRow',
        });
        const result = await resultSet.json();

        return {
          success: true,
          data: result,
          message: `已完成 ${metric} 的 ${aggregation || '概览'} 分析 (${time_range})`
        };

      } catch (error) {
        return { success: false, message: 'OBD Analysis Failed: ' + error.message };
      }
    }
  },

  // ==================== 系统工程 (高危) ====================
  // Phase 4: Self-Evolution (Dynamic Tool Creation)
  create_new_tool: {
    description: '【高级】创建一个新的 AI 工具。仅限 TOOL_BUILDER 角色使用。用于扩展系统能力。',
    parameters: ['name', 'description', 'code'],
    execute: async (params, userId) => {
      // [Security] Human-in-the-loop Approval
      if (!params._approved) {
        const { createApprovalRequest } = require('../approvalService');
        const req = createApprovalRequest(userId, 'create_new_tool', params);
        return {
          success: false,
          requires_approval: true,
          approval_id: req.id,
          message: `Security Alert: This action requires human approval. Request ID: ${req.id}. Please approve via system instructions.`
        };
      }

      try {
        const { createCustomTool } = require('../dynamicTools');
        const { name, description, code } = params;

        if (!name || !description || !code) {
          return { success: false, message: 'Missing parameters: name, description, or code' };
        }

        const result = await createCustomTool(name, description, code);

        // 重新加载工具列表 (Hot Reload)
        // 注意：这需要 updateGlobalTools 能够被访问，或者我们在 dynamicTools 里做
        // 简单起见，我们在 createCustomTool 成功后提示用户重启，或者在这里手动触发合并
        const { loadCustomTools } = require('../dynamicTools');
        const { tools: newTools } = loadCustomTools();
        Object.assign(TOOLS, newTools); // 动态注入当前进程

        return { success: true, message: `工具 ${name} 创建成功并已热加载！现在可以立即调用它了。` };
      } catch (error) {
        return { success: false, message: '创建工具失败: ' + error.message };
      }
    }
  },

  // Phase 5: Self-Healing
  read_file: {
    description: '【系统工程】读取服务器文件内容。仅用于调试和修复 Bug。限制在 server/ 目录下。',
    parameters: ['filePath'],
    execute: async (params, userId) => {
      try {
        const fs = require('fs');
        const path = require('path');
        // 安全限制：只能访问 server 目录
        const ROOT_DIR = path.resolve(__dirname, '..');
        let targetPath = path.resolve(ROOT_DIR, params.filePath);

        if (!targetPath.startsWith(ROOT_DIR)) {
          // 尝试相对于 server/ 解析
          targetPath = path.resolve(ROOT_DIR, params.filePath.replace(/^\//, ''));
          if (!targetPath.startsWith(ROOT_DIR)) {
            return { success: false, message: 'Access Denied: Path outside server directory.' };
          }
        }

        if (!fs.existsSync(targetPath)) return { success: false, message: 'File not found' };

        const content = fs.readFileSync(targetPath, 'utf-8');
        // 截断过长的文件，避免撑爆 Context
        if (content.length > 10000) {
          return { success: true, message: 'File read (partial)', data: content.substring(0, 10000) + '\n...[Truncated]' };
        }
        return { success: true, data: content };
      } catch (error) {
        return { success: false, message: 'Read failed: ' + error.message };
      }
    }
  },

  patch_code: {
    description: '【系统工程】修改文件代码。必须谨慎使用。',
    parameters: ['filePath', 'oldContent', 'newContent'],
    execute: async (params, userId) => {
      // [Security] Human-in-the-loop Approval
      if (!params._approved) {
        const { createApprovalRequest } = require('../approvalService'); // Dynamic require to avoid circular dependency
        const req = createApprovalRequest(userId, 'patch_code', params);
        return {
          success: false,
          requires_approval: true,
          approval_id: req.id,
          message: `Security Alert: Code modification requires human approval. Request ID: ${req.id}. Please approve via system instructions.`
        };
      }

      try {
        const fs = require('fs');
        const path = require('path');
        const ROOT_DIR = path.resolve(__dirname, '..');

        let targetPath = path.resolve(ROOT_DIR, params.filePath);
        if (!targetPath.startsWith(ROOT_DIR)) {
          // 尝试相对于 server/ 解析
          targetPath = path.resolve(ROOT_DIR, params.filePath.replace(/^\//, ''));
          if (!targetPath.startsWith(ROOT_DIR)) {
            return { success: false, message: 'Access Denied: Path outside server directory.' };
          }
        }

        if (!fs.existsSync(targetPath)) return { success: false, message: 'File not found' };

        const content = fs.readFileSync(targetPath, 'utf-8');
        const { oldContent, newContent } = params;

        if (!oldContent || !newContent) return { success: false, message: 'Missing oldContent or newContent' };

        // 简单的字符串替换 (更高级的可以用 Diff Patch)
        // 为了提高成功率，建议让 AI 替换整块函数
        if (!content.includes(oldContent)) {
          return { success: false, message: 'Patch failed: oldContent not found in file directly. Ensure exact match (including whitespace).' };
        }

        const patchedContent = content.replace(oldContent, newContent);
        fs.writeFileSync(targetPath, patchedContent, 'utf-8');

        return { success: true, message: `Successfully patched ${path.basename(targetPath)}` };
      } catch (error) {
        return { success: false, message: 'Patch failed: ' + error.message };
      }
    }
  },

  // 获取文档内容
  get_document_content: {
    description: '获取指定文档的完整内容',
    parameters: ['doc_id', 'title'],
    execute: async (params, userId) => {
      try {
        let doc = null;

        if (params.doc_id) {
          doc = await queryOne(`
            SELECT d.id, d.title, d.content, d.tags, c.name as category_name, d.created_at
            FROM documents d
            LEFT JOIN categories c ON d.category_id = c.id
            WHERE d.id = $1
          `, [params.doc_id]);
        } else if (params.title) {
          doc = await queryOne(`
            SELECT d.id, d.title, d.content, d.tags, c.name as category_name, d.created_at
            FROM documents d
            LEFT JOIN categories c ON d.category_id = c.id
            WHERE d.title ILIKE $1
            ORDER BY d.created_at DESC
            LIMIT 1
          `, [`%${params.title}%`]);
        }

        if (!doc) {
          return { success: false, message: '未找到该文档' };
        }

        return {
          success: true,
          data: {
            id: doc.id,
            title: doc.title,
            category: doc.category_name,
            content: (doc.content || '').substring(0, 8000)
          },
          message: `已获取文档「${doc.title}」的内容`
        };
      } catch (error) {
        console.error('get_document_content error:', error);
        return { success: false, message: '获取文档内容时出错: ' + error.message };
      }
    }
  },

  // 获取文档/周报统计信息
  get_documents_stats: {
    description: '统计知识库文档数量，包括周报期数、文档总数、分类统计等',
    parameters: ['type'],
    execute: async (params, userId) => {
      try {
        // 获取总文档数
        const totalDocs = await queryOne('SELECT COUNT(*) as count FROM documents');

        // 按分类统计
        const byCategory = await query(`
          SELECT c.name as category, COUNT(d.id) as count
          FROM documents d
          LEFT JOIN categories c ON d.category_id = c.id
          GROUP BY c.name
          ORDER BY count DESC
        `);

        // 统计周报期数（根据标题中的"第X期"提取）
        const reports = await query(`
          SELECT title FROM documents
          WHERE title LIKE '%周报%' OR title LIKE '%第%期%'
          ORDER BY created_at DESC
        `);

        // 提取期数信息
        const periods = [];
        for (const r of reports) {
          const match = r.title.match(/第(\d+)期/);
          const totalMatch = r.title.match(/总第(\d+)期/);
          if (match) {
            periods.push({
              period: parseInt(match[1]),
              totalPeriod: totalMatch ? parseInt(totalMatch[1]) : null,
              title: r.title
            });
          }
        }

        // 按报告类型分类
        const activityReports = periods.filter(p => /活动水平/.test(p.title));
        const pollutionReports = periods.filter(p => /污染防治|攻坚/.test(p.title));

        // 获取期数范围
        const activityPeriods = activityReports.map(p => p.period).sort((a, b) => a - b);
        const pollutionPeriods = pollutionReports.map(p => p.period).sort((a, b) => a - b);

        const stats = {
          total_documents: parseInt(totalDocs?.count || 0),
          by_category: byCategory,
          weekly_reports: {
            total: reports.length,
            activity_reports: {
              count: activityReports.length,
              periods: activityPeriods.length > 0
                ? `第${activityPeriods[0]}期-第${activityPeriods[activityPeriods.length - 1]}期`
                : '无',
              list: activityReports.slice(0, 5).map(p => p.title)
            },
            pollution_reports: {
              count: pollutionReports.length,
              periods: pollutionPeriods.length > 0
                ? `第${pollutionPeriods[0]}期-第${pollutionPeriods[pollutionPeriods.length - 1]}期`
                : '无',
              list: pollutionReports.slice(0, 5).map(p => p.title)
            }
          }
        };

        let message = `知识库共有 ${stats.total_documents} 篇文档`;
        if (reports.length > 0) {
          message += `，其中周报 ${reports.length} 篇`;
          if (activityReports.length > 0) {
            message += `（活动水平分析周报 ${activityReports.length} 期`;
          }
          if (pollutionReports.length > 0) {
            message += `，污染防治攻坚周报 ${pollutionReports.length} 期`;
          }
          message += '）';
        }

        return {
          success: true,
          data: stats,
          message: message
        };
      } catch (error) {
        console.error('get_documents_stats error:', error);
        return { success: false, message: '统计文档时出错: ' + error.message };
      }
    }
  },

  // 获取 Watcher 分析的智能洞察
  get_document_insights: {
    description: '获取文档的AI分析结果(关键指标/摘要/异常分)。用于快速回答趋势或统计问题，无需重新阅读全文。',
    parameters: ['doc_id', 'title_keyword', 'min_anomaly_score', 'limit'],
    execute: async (params, userId) => {
      try {
        const { doc_id, title_keyword, min_anomaly_score, limit = 5 } = params;
        let sql = `
          SELECT di.id, di.doc_id, di.analysis_json, di.summary, di.anomaly_score, di.created_at,
                 d.title, d.created_at as doc_created_at
          FROM document_insights di
          JOIN documents d ON di.doc_id::text = d.id::text
          WHERE 1=1
        `;
        const args = [];

        if (doc_id) {
          args.push(doc_id);
          sql += ` AND di.doc_id = $${args.length}`;
        }

        if (title_keyword) {
          args.push(`%${title_keyword}%`);
          sql += ` AND d.title ILIKE $${args.length}`;
        }

        if (min_anomaly_score) {
          args.push(min_anomaly_score);
          sql += ` AND di.anomaly_score >= $${args.length}`;
        }

        sql += ` ORDER BY d.created_at DESC LIMIT ${limit}`;

        const insights = await query(sql, args);

        if (insights.length === 0) {
          return { success: false, message: '未找到相关的智能分析记录。可能文档尚未被 Watcher 巡检。' };
        }

        return {
          success: true,
          data: insights.map(i => ({
            title: i.title,
            summary: i.summary,
            score: i.anomaly_score,
            metrics: i.analysis_json?.metrics || {},
            key_findings: i.analysis_json?.key_findings || []
          })),
          message: `获取 ${insights.length} 条智能洞察数据`
        };
      } catch (error) {
        return { success: false, message: '查询洞察失败: ' + error.message };
      }
    }
  },

  // 获取最新一期周报数据（用于查询具体数据）
  // 直接数据库查询+期数排序，不依赖向量搜索
  get_latest_report: {
    description: '获取周报的完整内容。默认获取最新一期，也可以指定期数如period_number=27获取第27期',
    parameters: ['report_type', 'period_number'],
    execute: async (params, userId) => {
      try {
        // report_type: 'activity' (活动水平) 或 'pollution' (污染防治) 或 'all' (所有)
        const reportType = params.report_type || 'all';
        const periodNumber = params.period_number;

        // 如果指定了期数，直接按期数查询
        if (periodNumber) {
          const doc = await queryOne(`
            SELECT id, title, content 
            FROM documents 
            WHERE title ILIKE $1 AND content IS NOT NULL AND LENGTH(content) > 100
            ORDER BY created_at DESC 
            LIMIT 1
          `, [`%第${periodNumber}期%`]);

          if (doc && doc.content) {
            const metrics = extractKeyMetrics(doc.content);
            console.log(`[get_latest_report] Found period ${periodNumber}: ${doc.title}`);
            return {
              success: true,
              data: {
                doc_id: doc.id,
                title: doc.title,
                period: metrics.period || periodNumber,
                totalPeriod: metrics.totalPeriod,
                content_length: doc.content.length,
                metrics: metrics,
                summary: `第${periodNumber}期周报`
              },
              message: `成功获取第${periodNumber}期周报`
            };
          } else {
            return { success: false, message: `未找到第${periodNumber}期周报，请确认期数是否正确` };
          }
        }

        // 未指定期数，获取最新一期
        let whereClause = "(title LIKE '%周报%' OR title LIKE '%第%期%')";
        if (reportType === 'activity') {
          whereClause += " AND title LIKE '%活动水平%'";
        } else if (reportType === 'pollution') {
          whereClause += " AND (title LIKE '%污染防治%' OR title LIKE '%攻坚%')";
        }
        // reportType === 'all' 时不添加额外条件，查询所有周报

        console.log(`\n========== get_latest_report 调试 ==========`);
        console.log(`[get_latest_report] 数据库查询, 类型: ${reportType}`);
        console.log(`[get_latest_report] SQL条件: ${whereClause}`);

        const allReports = await query(`
          SELECT id, title, content, created_at
          FROM documents
          WHERE ${whereClause} AND content IS NOT NULL AND content != ''
        `);

        if (!allReports || allReports.length === 0) {
          return { success: false, message: '未找到相关周报' };
        }

        // 从标题中提取期数，并尝试从内容中提取日期进行验证
        const reportsWithPeriod = allReports.map(r => {
          const periodMatch = r.title.match(/第(\d+)期/);
          const totalMatch = r.title.match(/总第(\d+)期/);
          // 尝试从标题或内容中提取日期
          const dateMatch = (r.title + ' ' + (r.content || '').substring(0, 500)).match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);

          return {
            ...r,
            periodNum: periodMatch ? parseInt(periodMatch[1]) : 0,
            totalPeriodNum: totalMatch ? parseInt(totalMatch[1]) : 0,
            extractedDate: dateMatch ? new Date(parseInt(dateMatch[1]), parseInt(dateMatch[2]) - 1, parseInt(dateMatch[3])) : null
          };
        });

        // 按期数降序排列（优先用总期数，因为总期数是跨年度累计的，更准确）
        reportsWithPeriod.sort((a, b) => {
          // 优先按总期数比较
          if (b.totalPeriodNum !== a.totalPeriodNum) return b.totalPeriodNum - a.totalPeriodNum;
          // 总期数相同，按期数比较
          if (b.periodNum !== a.periodNum) return b.periodNum - a.periodNum;
          // 都相同，按日期比较
          if (a.extractedDate && b.extractedDate) {
            return b.extractedDate.getTime() - a.extractedDate.getTime();
          }
          return 0;
        });

        const latestReport = reportsWithPeriod[0];

        console.log(`[get_latest_report] 共查询到 ${allReports.length} 篇周报`);
        console.log('[get_latest_report] 排序后前5条:');
        reportsWithPeriod.slice(0, 5).forEach((r, i) => {
          console.log(`  ${i + 1}. ${r.title} (期:${r.periodNum}, 总第:${r.totalPeriodNum})`);
        });
        console.log(`[get_latest_report] 选中最新: ${latestReport.title}`);
        console.log(`========== 调试结束 ==========\n`);

        // 提取关键指标
        const metrics = extractKeyMetrics(latestReport.content || '');
        const structure = extractReportStructure(latestReport.content || '', latestReport.title);

        return {
          success: true,
          data: {
            title: latestReport.title,
            period: structure.period || latestReport.periodNum.toString(),
            totalPeriod: structure.totalPeriod || latestReport.totalPeriodNum.toString(),
            reportType: structure.reportType,
            content: (latestReport.content || '').substring(0, 10000),
            metrics: metrics
          },
          message: `已获取最新周报「${latestReport.title}」（第${latestReport.periodNum}期，总第${latestReport.totalPeriodNum}期）`
        };
      } catch (error) {
        console.error('get_latest_report error:', error);
        return { success: false, message: '获取最新周报时出错: ' + error.message };
      }
    }
  },

  // 查询今日日程
  get_today_schedules: {
    description: '获取今天的日程安排',
    parameters: [],
    execute: async (params, userId) => {
      try {
        const schedules = await query(`
          SELECT id, title, description, start_time, end_time, location, type
          FROM schedules
          WHERE creator_id = $1 AND ${dateColumn('start_time')} = ${currentDate()}
          ORDER BY start_time ASC
        `, [userId]);

        return {
          success: true,
          data: schedules,
          message: schedules.length > 0 ? `今天有 ${schedules.length} 个日程` : '今天没有日程安排'
        };
      } catch (error) {
        console.error('get_today_schedules error:', error);
        return { success: false, message: '获取日程时出错: ' + error.message };
      }
    }
  },

  // 创建日程
  create_schedule: {
    description: '创建新的日程安排',
    parameters: ['title', 'start_time', 'end_time', 'description', 'location', 'type'],
    execute: async (params, userId) => {
      try {
        const id = uuidv4();

        if (!params.title || !params.start_time) {
          return { success: false, message: '请提供日程标题和开始时间' };
        }

        await run(`
          INSERT INTO schedules (id, creator_id, title, description, start_time, end_time, location, type, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
        `, [
          id, userId, params.title, params.description || '',
          params.start_time, params.end_time || params.start_time,
          params.location || '', params.type || 'meeting'
        ]);

        return {
          success: true,
          data: { id, title: params.title, start_time: params.start_time },
          message: `日程「${params.title}」已创建成功`
        };
      } catch (error) {
        console.error('create_schedule error:', error);
        return { success: false, message: '创建日程时出错: ' + error.message };
      }
    }
  },

  // 查询任务
  get_my_tasks: {
    description: '获取我的任务列表',
    parameters: ['status'],
    execute: async (params, userId) => {
      try {
        let sql = `
          SELECT t.id, t.title, t.description, t.priority, t.status, t.due_date, t.created_at
          FROM tasks t
          WHERE (t.assignee_id = $1 OR t.creator_id = $1)`;
        const queryParams = [userId];

        if (params.status && params.status !== 'all') {
          sql += ` AND t.status = $2`;
          queryParams.push(params.status);
        }
        sql += ` ORDER BY t.due_date ASC NULLS LAST LIMIT 10`;

        const tasks = await query(sql, queryParams);
        return {
          success: true,
          data: tasks,
          message: `找到 ${tasks.length} 个任务`
        };
      } catch (error) {
        console.error('get_my_tasks error:', error);
        return { success: false, message: '获取任务时出错: ' + error.message };
      }
    }
  },

  // 创建任务
  create_task: {
    description: '创建新任务',
    parameters: ['title', 'description', 'priority', 'due_date'],
    execute: async (params, userId) => {
      try {
        const id = uuidv4();

        if (!params.title) {
          return { success: false, message: '请提供任务标题' };
        }

        await run(`
          INSERT INTO tasks (id, title, description, priority, status, due_date, creator_id, assignee_id, created_at)
          VALUES ($1, $2, $3, $4, 'pending', $5, $6, $6, NOW())
        `, [
          id, params.title, params.description || '',
          params.priority || 'medium', params.due_date || null,
          userId
        ]);

        return {
          success: true,
          data: { id, title: params.title },
          message: `任务「${params.title}」已创建成功`
        };
      } catch (error) {
        console.error('create_task error:', error);
        return { success: false, message: '创建任务时出错: ' + error.message };
      }
    }
  },

  // 更新任务状态
  update_task_status: {
    description: '更新任务状态（pending/in_progress/completed/cancelled）',
    parameters: ['task_id', 'status'],
    execute: async (params, userId) => {
      try {
        const validStatus = ['pending', 'in_progress', 'completed', 'cancelled'];

        if (!params.task_id || !params.status) {
          return { success: false, message: '请提供任务ID和新状态' };
        }
        if (!validStatus.includes(params.status)) {
          return { success: false, message: `状态必须是: ${validStatus.join(', ')}` };
        }

        const task = await queryOne(`SELECT id FROM tasks WHERE id = $1 AND assignee_id = $2`, [params.task_id, userId]);
        if (!task) {
          return { success: false, message: '任务不存在或无权修改' };
        }

        await run(`
          UPDATE tasks SET status = $1, updated_at = NOW()
          WHERE id = $2 AND assignee_id = $3
        `, [params.status, params.task_id, userId]);

        return {
          success: true,
          message: `任务状态已更新为 ${params.status}`
        };
      } catch (error) {
        console.error('update_task_status error:', error);
        return { success: false, message: '更新任务状态时出错: ' + error.message };
      }
    }
  },

  // 提交任务成果
  submit_task_result: {
    description: '提交任务成果，等待验收',
    parameters: ['task_id', 'result'],
    execute: async (params, userId) => {
      try {
        if (!params.task_id || !params.result) {
          return { success: false, message: '请提供任务ID和成果描述' };
        }

        const task = await queryOne(`SELECT id, title FROM tasks WHERE id = $1 AND assignee_id = $2`, [params.task_id, userId]);
        if (!task) {
          return { success: false, message: '任务不存在或无权操作' };
        }

        await run(`UPDATE tasks SET result = $1, status = 'submitted', progress = 100, updated_at = NOW() WHERE id = $2`,
          [params.result, params.task_id]);

        // 记录日志
        await run(`INSERT INTO task_logs (id, task_id, user_id, action, new_value) VALUES ($1, $2, $3, 'submitted', $4)`,
          [uuidv4(), params.task_id, userId, params.result.substring(0, 200)]);

        return {
          success: true,
          message: `任务「${task.title}」成果已提交，等待验收`
        };
      } catch (error) {
        console.error('submit_task_result error:', error);
        return { success: false, message: '提交成果时出错: ' + error.message };
      }
    }
  },

  // 添加任务评论
  add_task_comment: {
    description: '给任务添加评论',
    parameters: ['task_id', 'content'],
    execute: async (params, userId) => {
      try {
        if (!params.task_id || !params.content) {
          return { success: false, message: '请提供任务ID和评论内容' };
        }

        const task = await queryOne(`SELECT id, title FROM tasks WHERE id = $1 AND (assignee_id = $2 OR creator_id = $2)`, [params.task_id, userId]);
        if (!task) {
          return { success: false, message: '任务不存在或无权评论' };
        }

        await run(`INSERT INTO task_comments (id, task_id, user_id, content) VALUES ($1, $2, $3, $4)`,
          [uuidv4(), params.task_id, userId, params.content]);

        return {
          success: true,
          message: `已在任务「${task.title}」添加评论`
        };
      } catch (error) {
        console.error('add_task_comment error:', error);
        return { success: false, message: '添加评论时出错: ' + error.message };
      }
    }
  },

  // 更新任务进度
  update_task_progress: {
    description: '更新任务完成进度（0-100）',
    parameters: ['task_id', 'progress'],
    execute: async (params, userId) => {
      try {
        if (!params.task_id || params.progress === undefined) {
          return { success: false, message: '请提供任务ID和进度值' };
        }

        const progress = Math.min(100, Math.max(0, parseInt(params.progress) || 0));
        const task = await queryOne(`SELECT id, title, progress as old_progress FROM tasks WHERE id = $1 AND assignee_id = $2`, [params.task_id, userId]);
        if (!task) {
          return { success: false, message: '任务不存在或无权修改' };
        }

        await run(`UPDATE tasks SET progress = $1, updated_at = NOW() WHERE id = $2`, [progress, params.task_id]);

        // 记录日志
        await run(`INSERT INTO task_logs (id, task_id, user_id, action, old_value, new_value) VALUES ($1, $2, $3, 'progress_updated', $4, $5)`,
          [uuidv4(), params.task_id, userId, `${task.old_progress}%`, `${progress}%`]);

        return {
          success: true,
          message: `任务「${task.title}」进度已更新为 ${progress}%`
        };
      } catch (error) {
        console.error('update_task_progress error:', error);
        return { success: false, message: '更新进度时出错: ' + error.message };
      }
    }
  },

  // 搜索员工
  search_employees: {
    description: '搜索员工信息，支持按姓名、用户名、部门、职位搜索',
    parameters: ['keyword'],
    execute: async (params, userId) => {
      try {
        const keyword = `%${params.keyword || ''}%`;
        const employees = await query(`
          SELECT u.id, u.username, u.real_name, u.email, u.phone, u.position,
                 d.name as department_name, u.status
          FROM users u
          LEFT JOIN departments d ON u.department_id = d.id
          WHERE u.username ILIKE $1 OR u.real_name ILIKE $1 OR d.name ILIKE $1 OR u.position ILIKE $1
          ORDER BY u.real_name ASC
          LIMIT 10
        `, [keyword]);

        return {
          success: true,
          data: employees.map(e => ({
            id: e.id,
            username: e.username,
            real_name: e.real_name || e.username,
            email: e.email,
            phone: e.phone,
            position: e.position,
            department: e.department_name
          })),
          message: employees.length > 0 ? `找到 ${employees.length} 位员工` : '未找到匹配的员工'
        };
      } catch (error) {
        console.error('search_employees error:', error);
        return { success: false, message: '搜索员工时出错: ' + error.message };
      }
    }
  },

  // 获取设备统计
  get_equipment_stats: {
    description: '获取设备统计概览',
    parameters: [],
    execute: async (params, userId) => {
      try {
        const total = (await queryOne('SELECT COUNT(*) as count FROM equipments'))?.count || 0;
        const normal = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'normal'"))?.count || 0;
        const borrowed = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'borrowed'"))?.count || 0;
        const maintenance = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'maintenance'"))?.count || 0;

        return {
          success: true,
          data: { total, normal, borrowed, maintenance },
          message: `设备总数: ${total}，正常: ${normal}，借用中: ${borrowed}，维护中: ${maintenance}`
        };
      } catch (error) {
        console.error('get_equipment_stats error:', error);
        return { success: false, message: '获取设备统计时出错: ' + error.message };
      }
    }
  },

  // 搜索设备
  search_equipment: {
    description: '搜索设备，支持按名称、编码、型号、状态搜索',
    parameters: ['keyword', 'status', 'category_name'],
    execute: async (params, userId) => {
      try {
        let sql = `
          SELECT e.id, e.name, e.code, e.model, e.brand, e.status, e.location,
                 c.name as category_name, u.real_name as custodian_name
          FROM equipments e
          LEFT JOIN equipment_categories c ON e.category_id = c.id
          LEFT JOIN users u ON e.custodian_id = u.id
          WHERE 1=1`;
        const queryParams = [];
        let paramIndex = 1;

        if (params.keyword) {
          sql += ` AND (e.name ILIKE $${paramIndex} OR e.code ILIKE $${paramIndex} OR e.model ILIKE $${paramIndex})`;
          queryParams.push(`%${params.keyword}%`);
          paramIndex++;
        }
        if (params.status) {
          sql += ` AND e.status = $${paramIndex}`;
          queryParams.push(params.status);
          paramIndex++;
        }
        sql += ` ORDER BY e.created_at DESC LIMIT 10`;

        const equipments = await query(sql, queryParams);
        const statusLabels = { normal: '正常', borrowed: '借用中', maintenance: '维护中', scrapped: '已报废' };

        return {
          success: true,
          data: equipments.map(e => ({
            ...e,
            status_label: statusLabels[e.status] || e.status
          })),
          message: `找到 ${equipments.length} 台设备`
        };
      } catch (error) {
        console.error('search_equipment error:', error);
        return { success: false, message: '搜索设备时出错: ' + error.message };
      }
    }
  },

  // 获取公告
  get_announcements: {
    description: '获取最新的公告通知',
    parameters: ['limit'],
    execute: async (params, userId) => {
      try {
        const limit = params.limit || 5;
        const announcements = await query(`
          SELECT a.id, a.title, a.content, a.priority, a.is_top,
                 u.username as publisher, d.name as department,
                 a.created_at
          FROM announcements a
          LEFT JOIN users u ON a.author_id = u.id
          LEFT JOIN departments d ON u.department_id = d.id
          WHERE a.status = 'published'
          ORDER BY a.is_top DESC, a.created_at DESC
          LIMIT $1
        `, [limit]);

        return {
          success: true,
          data: announcements.map(a => ({
            id: a.id,
            title: a.title,
            priority: a.priority,
            publisher: a.publisher,
            department: a.department,
            created_at: a.created_at,
            summary: (a.content || '').substring(0, 150) + '...'
          })),
          message: `获取了 ${announcements.length} 条公告`
        };
      } catch (error) {
        console.error('get_announcements error:', error);
        return { success: false, message: '获取公告时出错: ' + error.message };
      }
    }
  },

  // 获取工作概览
  get_work_summary: {
    description: '获取工作概览，包括今日日程、待办任务、未读公告数量',
    parameters: [],
    execute: async (params, userId) => {
      try {
        // 今日日程数
        const scheduleResult = await queryOne(`
          SELECT COUNT(*) as count FROM schedules
          WHERE creator_id = $1 AND ${dateColumn('start_time')} = ${currentDate()}
        `, [userId]);
        const scheduleCount = scheduleResult?.count || 0;

        // 待办任务数
        const taskResult = await queryOne(`
          SELECT COUNT(*) as count FROM tasks
          WHERE assignee_id = $1 AND status IN ('pending', 'in_progress')
        `, [userId]);
        const pendingTasks = taskResult?.count || 0;

        // 近期公告数
        const announcementResult = await queryOne(`
          SELECT COUNT(*) as count FROM announcements
          WHERE status = 'published' AND created_at > ${interval(7)}
        `, []);
        const recentAnnouncements = announcementResult?.count || 0;

        return {
          success: true,
          data: {
            today_schedules: scheduleCount,
            pending_tasks: pendingTasks,
            recent_announcements: recentAnnouncements
          },
          message: '工作概览获取成功'
        };
      } catch (error) {
        console.error('get_work_summary error:', error);
        return { success: false, message: '获取工作概览时出错: ' + error.message };
      }
    }
  },

  // 获取部门员工列表
  get_department_employees: {
    description: '获取指定部门的员工列表',
    parameters: ['department_id', 'department_name'],
    execute: async (params, userId) => {
      try {
        let sql = `
          SELECT u.id, u.username, u.real_name, u.email, u.phone, u.position, u.status,
                 d.name as department_name
          FROM users u
          LEFT JOIN departments d ON u.department_id = d.id
          WHERE 1=1`;
        const queryParams = [];
        let paramIndex = 1;

        if (params.department_id) {
          sql += ` AND u.department_id = $${paramIndex}`;
          queryParams.push(params.department_id);
          paramIndex++;
        } else if (params.department_name) {
          sql += ` AND d.name ILIKE $${paramIndex}`;
          queryParams.push(`%${params.department_name}%`);
          paramIndex++;
        }
        sql += ` ORDER BY u.real_name ASC LIMIT 20`;

        const employees = await query(sql, queryParams);

        return {
          success: true,
          data: employees.map(e => ({
            id: e.id,
            username: e.username,
            real_name: e.real_name || e.username,
            email: e.email,
            phone: e.phone,
            position: e.position,
            department: e.department_name,
            status: e.status
          })),
          message: employees.length > 0 ? `部门共有 ${employees.length} 位员工` : '该部门暂无员工'
        };
      } catch (error) {
        console.error('get_department_employees error:', error);
        return { success: false, message: '获取部门员工时出错: ' + error.message };
      }
    }
  },

  // 分析周报趋势
  analyze_report_trends: {
    description: '分析周报数据趋势，支持多期对比和关键指标提取',
    parameters: ['report_type', 'period_count', 'keyword'],
    execute: async (params, userId) => {
      try {
        const reportType = params.report_type || '周报';
        const periodCount = Math.min(params.period_count || 5, 10);
        const keyword = params.keyword || '';

        let sql = `
          SELECT d.id, d.title, d.content, d.created_at, c.name as category
          FROM documents d
          LEFT JOIN categories c ON d.category_id = c.id
          WHERE d.title ILIKE $1`;
        const queryParams = [`%${reportType}%`];
        let paramIndex = 2;

        if (keyword) {
          sql += ` AND (d.title ILIKE $${paramIndex} OR d.content ILIKE $${paramIndex})`;
          queryParams.push(`%${keyword}%`);
        }
        sql += ` ORDER BY d.created_at DESC LIMIT $${queryParams.length + 1}`;
        queryParams.push(periodCount);

        const reports = await query(sql, queryParams);

        if (reports.length === 0) {
          return { success: true, data: [], message: '未找到相关周报' };
        }

        // 提取每期周报的关键指标
        const analysisResults = reports.map(report => {
          const metrics = extractKeyMetrics(report.content || '');
          const structure = extractReportStructure(report.content || '', report.title);

          return {
            id: report.id,
            title: report.title,
            period: structure.period || '未知',
            totalPeriod: structure.totalPeriod || '',
            reportType: structure.reportType || reportType,
            created_at: report.created_at,
            metrics,
            summary: cleanSummary(report.content, 300)
          };
        });

        return {
          success: true,
          data: {
            reports: analysisResults,
            trend_summary: `分析了最近 ${reports.length} 期${reportType}`,
            latest_metrics: analysisResults[0]?.metrics || {}
          },
          message: `成功分析 ${reports.length} 期${reportType}`
        };
      } catch (error) {
        console.error('analyze_report_trends error:', error);
        return { success: false, message: '分析周报趋势时出错: ' + error.message };
      }
    }
  },

  // 批量更新任务状态
  batch_update_tasks: {
    description: '批量更新多个任务的状态',
    parameters: ['task_ids', 'status'],
    execute: async (params, userId) => {
      try {
        const validStatus = ['pending', 'in_progress', 'completed', 'cancelled'];

        if (!params.task_ids || !Array.isArray(params.task_ids) || params.task_ids.length === 0) {
          return { success: false, message: '请提供任务ID列表' };
        }
        if (!validStatus.includes(params.status)) {
          return { success: false, message: `状态必须是: ${validStatus.join(', ')}` };
        }

        const placeholders = params.task_ids.map((_, i) => `$${i + 3}`).join(',');
        await run(`
          UPDATE tasks SET status = $1, updated_at = NOW()
          WHERE id IN (${placeholders}) AND assignee_id = $2
        `, [params.status, userId, ...params.task_ids]);

        return {
          success: true,
          message: `已将 ${params.task_ids.length} 个任务状态更新为 ${params.status}`
        };
      } catch (error) {
        console.error('batch_update_tasks error:', error);
        return { success: false, message: '批量更新任务时出错: ' + error.message };
      }
    }
  },

  // 获取我借用的设备
  get_my_borrowed_equipment: {
    description: '获取当前用户借用中的设备列表',
    parameters: [],
    execute: async (params, userId) => {
      try {
        const equipments = await query(`
          SELECT e.id, e.name, e.code, e.model, e.brand, e.location,
                 c.name as category_name,
                 eb.borrow_time, eb.expected_return_time, eb.purpose
          FROM equipment_borrows eb
          JOIN equipments e ON eb.equipment_id = e.id
          LEFT JOIN equipment_categories c ON e.category_id = c.id
          WHERE eb.borrower_id = $1 AND eb.status = 'borrowed'
          ORDER BY eb.borrow_time DESC
        `, [userId]);

        return {
          success: true,
          data: equipments,
          message: equipments.length > 0 ? `您当前借用了 ${equipments.length} 台设备` : '您当前没有借用中的设备'
        };
      } catch (error) {
        console.error('get_my_borrowed_equipment error:', error);
        return { success: false, message: '获取借用设备时出错: ' + error.message };
      }
    }
  },

  // ============ 日程冲突检测 ============
  check_schedule_conflict: {
    description: '检查指定时间段是否与现有日程冲突',
    parameters: ['start_time', 'end_time', 'exclude_id'],
    execute: async (params, userId) => {
      try {
        if (!params.start_time || !params.end_time) {
          return { success: false, message: '请提供开始时间和结束时间' };
        }

        let sql = `
          SELECT id, title, start_time, end_time, location, type
          FROM schedules
          WHERE creator_id = $1
            AND start_time < $3
            AND end_time > $2`;
        const queryParams = [userId, params.start_time, params.end_time];

        if (params.exclude_id) {
          sql += ` AND id != $4`;
          queryParams.push(params.exclude_id);
        }
        sql += ` ORDER BY start_time ASC`;

        const conflicts = await query(sql, queryParams);

        if (conflicts.length === 0) {
          return {
            success: true,
            data: { hasConflict: false, conflicts: [] },
            message: '无日程冲突'
          };
        }

        return {
          success: true,
          data: {
            hasConflict: true,
            conflicts: conflicts.map(c => ({
              id: c.id,
              title: c.title,
              start_time: c.start_time,
              end_time: c.end_time,
              location: c.location,
              type: c.type
            }))
          },
          message: `发现 ${conflicts.length} 个日程冲突`
        };
      } catch (error) {
        console.error('check_schedule_conflict error:', error);
        return { success: false, message: '检查日程冲突时出错: ' + error.message };
      }
    }
  },

  // ============ 审批流程 ============
  get_pending_approvals: {
    description: '获取待我审批的工作流申请',
    parameters: [],
    execute: async (params, userId) => {
      try {
        const approvals = await query(`
          SELECT wr.id, wr.title, wr.status, wr.current_step, wr.created_at,
                 wt.name as template_name, wt.type as workflow_type,
                 u.username as applicant, u.real_name as applicant_name
          FROM workflow_requests wr
          JOIN workflow_templates wt ON wr.template_id = wt.id
          JOIN users u ON wr.applicant_id = u.id
          WHERE wr.status = 'pending'
          ORDER BY wr.created_at DESC
          LIMIT 20
        `, []);

        return {
          success: true,
          data: approvals,
          message: approvals.length > 0 ? `有 ${approvals.length} 个待审批申请` : '暂无待审批申请'
        };
      } catch (error) {
        console.error('get_pending_approvals error:', error);
        return { success: false, message: '获取待审批列表时出错: ' + error.message };
      }
    }
  },

  approve_workflow: {
    description: '审批工作流申请（通过或拒绝）',
    parameters: ['request_id', 'action', 'comment'],
    execute: async (params, userId) => {
      try {
        const { request_id, action, comment } = params;

        if (!request_id || !action) {
          return { success: false, message: '请提供申请ID和审批操作' };
        }
        if (!['approve', 'reject'].includes(action)) {
          return { success: false, message: '审批操作必须是 approve 或 reject' };
        }

        // 获取申请信息
        const request = await queryOne(`
          SELECT wr.*, wt.steps
          FROM workflow_requests wr
          JOIN workflow_templates wt ON wr.template_id = wt.id
          WHERE wr.id = $1
        `, [request_id]);

        if (!request) {
          return { success: false, message: '申请不存在' };
        }
        if (request.status !== 'pending') {
          return { success: false, message: '该申请已经处理过' };
        }

        const approvalId = uuidv4();
        const steps = JSON.parse(request.steps || '[]');
        const currentStep = request.current_step || 0;

        // 记录审批
        await run(`
          INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
        `, [approvalId, request_id, userId, currentStep, action, comment || '']);

        // 更新申请状态
        let newStatus = 'pending';
        let newStep = currentStep;

        if (action === 'reject') {
          newStatus = 'rejected';
        } else if (currentStep >= steps.length - 1) {
          newStatus = 'approved';
        } else {
          newStep = currentStep + 1;
        }

        await run(`
          UPDATE workflow_requests
          SET status = $1, current_step = $2, updated_at = NOW()
          WHERE id = $3
        `, [newStatus, newStep, request_id]);

        return {
          success: true,
          data: { request_id, action, newStatus, newStep },
          message: action === 'approve' ? '已通过审批' : '已拒绝申请'
        };
      } catch (error) {
        console.error('approve_workflow error:', error);
        return { success: false, message: '审批处理时出错: ' + error.message };
      }
    }
  },

  track_workflow: {
    description: '跟踪工作流申请的审批进度',
    parameters: ['request_id'],
    execute: async (params, userId) => {
      try {
        const { request_id } = params;

        if (!request_id) {
          // 获取用户自己的申请列表
          const myRequests = await query(`
            SELECT wr.id, wr.title, wr.status, wr.current_step, wr.created_at,
                   wt.name as template_name, wt.type as workflow_type
            FROM workflow_requests wr
            JOIN workflow_templates wt ON wr.template_id = wt.id
            WHERE wr.applicant_id = $1
            ORDER BY wr.created_at DESC
            LIMIT 10
          `, [userId]);

          return {
            success: true,
            data: myRequests,
            message: `您有 ${myRequests.length} 个工作流申请`
          };
        }

        // 获取单个申请详情
        const request = await queryOne(`
          SELECT wr.*, wt.name as template_name, wt.steps,
                 u.username as applicant, u.real_name as applicant_name
          FROM workflow_requests wr
          JOIN workflow_templates wt ON wr.template_id = wt.id
          JOIN users u ON wr.applicant_id = u.id
          WHERE wr.id = $1
        `, [request_id]);

        if (!request) {
          return { success: false, message: '申请不存在' };
        }

        // 获取审批记录
        const approvals = await query(`
          SELECT wa.*, u.username as approver, u.real_name as approver_name
          FROM workflow_approvals wa
          JOIN users u ON wa.approver_id = u.id
          WHERE wa.request_id = $1
          ORDER BY wa.created_at ASC
        `, [request_id]);

        const steps = JSON.parse(request.steps || '[]');
        const statusLabels = {
          pending: '待审批',
          approved: '已通过',
          rejected: '已拒绝'
        };

        return {
          success: true,
          data: {
            id: request.id,
            title: request.title,
            template_name: request.template_name,
            applicant: request.applicant_name || request.applicant,
            status: request.status,
            status_label: statusLabels[request.status] || request.status,
            current_step: request.current_step,
            total_steps: steps.length,
            steps: steps.map((s, i) => ({
              ...s,
              index: i,
              completed: i < request.current_step,
              current: i === request.current_step
            })),
            approvals,
            created_at: request.created_at
          },
          message: `申请状态: ${statusLabels[request.status]}`
        };
      } catch (error) {
        console.error('track_workflow error:', error);
        return { success: false, message: '跟踪工作流时出错: ' + error.message };
      }
    }
  },

  // ============ 报告导出 ============
  export_report: {
    description: '导出报告（支持 Markdown/HTML/JSON 格式）',
    parameters: ['report_type', 'format', 'date_range', 'title'],
    execute: async (params, userId) => {
      try {
        const { report_type, format = 'markdown', date_range, title } = params;

        if (!report_type) {
          return { success: false, message: '请指定报告类型: work_summary | task_report | schedule_report' };
        }

        const validFormats = ['markdown', 'html', 'json'];
        if (!validFormats.includes(format)) {
          return { success: false, message: `格式必须是: ${validFormats.join(', ')}` };
        }

        let reportData = {};
        const now = new Date();
        const reportTitle = title || `${report_type}_${now.toISOString().split('T')[0]}`;

        // 根据报告类型收集数据
        if (report_type === 'work_summary') {
          // 工作总结报告
          const schedules = await query(`
            SELECT title, start_time, end_time, type, location
            FROM schedules
            WHERE creator_id = $1 AND start_time >= NOW() - INTERVAL '7 days'
            ORDER BY start_time DESC
          `, [userId]);

          const tasks = await query(`
            SELECT title, status, priority, due_date, completed_at
            FROM tasks
            WHERE assignee_id = $1 AND created_at >= NOW() - INTERVAL '7 days'
            ORDER BY created_at DESC
          `, [userId]);

          reportData = {
            period: '近一周',
            schedules: schedules.length,
            tasks_total: tasks.length,
            tasks_completed: tasks.filter(t => t.status === 'completed').length,
            schedule_list: schedules,
            task_list: tasks
          };
        } else if (report_type === 'task_report') {
          // 任务报告
          const tasks = await query(`
            SELECT t.title, t.status, t.priority, t.due_date, t.created_at, t.completed_at,
                   u.real_name as assignee_name
            FROM tasks t
            LEFT JOIN users u ON t.assignee_id = u.id
            WHERE t.creator_id = $1 OR t.assignee_id = $1
            ORDER BY t.created_at DESC
            LIMIT 50
          `, [userId]);

          const statusCounts = {
            pending: tasks.filter(t => t.status === 'pending').length,
            in_progress: tasks.filter(t => t.status === 'in_progress').length,
            completed: tasks.filter(t => t.status === 'completed').length
          };

          reportData = { tasks, statusCounts, total: tasks.length };
        } else if (report_type === 'schedule_report') {
          // 日程报告
          const schedules = await query(`
            SELECT title, start_time, end_time, type, location, description
            FROM schedules
            WHERE creator_id = $1
            ORDER BY start_time DESC
            LIMIT 50
          `, [userId]);

          reportData = { schedules, total: schedules.length };
        } else {
          return { success: false, message: '不支持的报告类型' };
        }

        // 生成报告内容
        let content = '';

        if (format === 'markdown') {
          content = generateMarkdownReport(reportTitle, report_type, reportData);
        } else if (format === 'html') {
          content = generateHtmlReport(reportTitle, report_type, reportData);
        } else {
          content = JSON.stringify({ title: reportTitle, type: report_type, data: reportData }, null, 2);
        }

        return {
          success: true,
          data: {
            title: reportTitle,
            format,
            report_type,
            content,
            generated_at: now.toISOString()
          },
          message: `${report_type} 报告已生成 (${format} 格式)`
        };
      } catch (error) {
        console.error('export_report error:', error);
        return { success: false, message: '导出报告时出错: ' + error.message };
      }
    }
  }
};

// ============ 报告生成辅助函数 ============

function generateMarkdownReport(title, type, data) {
  let md = `# ${title}\n\n`;
  md += `> 生成时间: ${new Date().toLocaleString('zh-CN')}\n\n`;

  if (type === 'work_summary') {
    md += `## 概览\n\n`;
    md += `- 统计周期: ${data.period}\n`;
    md += `- 日程数量: ${data.schedules}\n`;
    md += `- 任务总数: ${data.tasks_total}\n`;
    md += `- 已完成: ${data.tasks_completed}\n\n`;

    if (data.schedule_list?.length > 0) {
      md += `## 日程列表\n\n`;
      md += `| 标题 | 时间 | 类型 | 地点 |\n|------|------|------|------|\n`;
      data.schedule_list.forEach(s => {
        md += `| ${s.title} | ${new Date(s.start_time).toLocaleString('zh-CN')} | ${s.type} | ${s.location || '-'} |\n`;
      });
      md += '\n';
    }

    if (data.task_list?.length > 0) {
      md += `## 任务列表\n\n`;
      md += `| 标题 | 状态 | 优先级 | 截止日期 |\n|------|------|--------|----------|\n`;
      data.task_list.forEach(t => {
        md += `| ${t.title} | ${t.status} | ${t.priority} | ${t.due_date || '-'} |\n`;
      });
    }
  } else if (type === 'task_report') {
    md += `## 任务统计\n\n`;
    md += `- 总数: ${data.total}\n`;
    md += `- 待处理: ${data.statusCounts?.pending || 0}\n`;
    md += `- 进行中: ${data.statusCounts?.in_progress || 0}\n`;
    md += `- 已完成: ${data.statusCounts?.completed || 0}\n\n`;

    if (data.tasks?.length > 0) {
      md += `## 任务明细\n\n`;
      md += `| 标题 | 状态 | 优先级 | 负责人 |\n|------|------|--------|--------|\n`;
      data.tasks.forEach(t => {
        md += `| ${t.title} | ${t.status} | ${t.priority} | ${t.assignee_name || '-'} |\n`;
      });
    }
  } else if (type === 'schedule_report') {
    md += `## 日程统计\n\n`;
    md += `- 总数: ${data.total}\n\n`;

    if (data.schedules?.length > 0) {
      md += `## 日程明细\n\n`;
      md += `| 标题 | 开始时间 | 结束时间 | 类型 |\n|------|----------|----------|------|\n`;
      data.schedules.forEach(s => {
        md += `| ${s.title} | ${new Date(s.start_time).toLocaleString('zh-CN')} | ${new Date(s.end_time).toLocaleString('zh-CN')} | ${s.type} |\n`;
      });
    }
  }

  return md;
}

function generateHtmlReport(title, type, data) {
  let html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    body { font-family: 'Microsoft YaHei', sans-serif; padding: 20px; max-width: 900px; margin: 0 auto; }
    h1 { color: #1a365d; border-bottom: 2px solid #3182ce; padding-bottom: 10px; }
    h2 { color: #2c5282; margin-top: 30px; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    th, td { border: 1px solid #e2e8f0; padding: 10px; text-align: left; }
    th { background: #edf2f7; font-weight: bold; }
    tr:nth-child(even) { background: #f7fafc; }
    .meta { color: #718096; font-size: 14px; margin-bottom: 20px; }
    .stat { display: inline-block; margin: 10px 20px 10px 0; padding: 10px 15px; background: #ebf8ff; border-radius: 8px; }
  </style>
</head>
<body>
`;

  html += `<h1>${title}</h1>\n<p class="meta">生成时间: ${new Date().toLocaleString('zh-CN')}</p>\n`;

  if (type === 'work_summary') {
    html += `<h2>概览</h2>\n<div>\n`;
    html += `<span class="stat">📅 日程: ${data.schedules}</span>\n`;
    html += `<span class="stat">✅ 任务: ${data.tasks_total}</span>\n`;
    html += `<span class="stat">✔️ 完成: ${data.tasks_completed}</span>\n</div>\n`;
  }

  html += `</body>\n</html>`;
  return html;
}

// ============ 数据分析工具 ============

// 项目数据统计
TOOLS.get_project_stats = {
  description: '获取项目统计数据，包括进行中、已完成、延期项目数量及整体进度',
  parameters: ['status'],
  execute: async (params, userId) => {
    try {
      const total = (await queryOne('SELECT COUNT(*) as count FROM projects'))?.count || 0;
      const active = (await queryOne("SELECT COUNT(*) as count FROM projects WHERE status = 'in_progress'"))?.count || 0;
      const completed = (await queryOne("SELECT COUNT(*) as count FROM projects WHERE status = 'completed'"))?.count || 0;
      const delayed = (await queryOne("SELECT COUNT(*) as count FROM projects WHERE end_date < CURRENT_DATE AND status != 'completed'"))?.count || 0;

      const recentProjects = await query(`
        SELECT p.id, p.name, p.status, p.progress, p.start_date, p.end_date,
               u.real_name as manager_name
        FROM projects p
        LEFT JOIN users u ON p.manager_id = u.id
        ORDER BY p.updated_at DESC
        LIMIT 5
      `);

      return {
        success: true,
        data: {
          summary: { total, active, completed, delayed },
          recent_projects: recentProjects.map(p => ({
            id: p.id, name: p.name, status: p.status,
            progress: p.progress || 0, manager: p.manager_name
          }))
        },
        message: `项目统计：共${total}个项目，进行中${active}个，已完成${completed}个，延期${delayed}个`
      };
    } catch (error) {
      console.error('get_project_stats error:', error);
      return { success: false, message: '获取项目统计时出错: ' + error.message };
    }
  }
};

// 财务数据概览
TOOLS.get_finance_summary = {
  description: '获取财务概览数据，包括预算执行、费用报销、资产状况',
  parameters: ['year'],
  execute: async (params, userId) => {
    try {
      const year = params.year || new Date().getFullYear();

      const budgetStats = await queryOne(`
        SELECT SUM(total_amount) as total_budget, SUM(used_amount) as total_used
        FROM budgets WHERE year = $1
      `, [year]);

      const expenseStats = await queryOne(`
        SELECT COUNT(*) as total_count, SUM(amount) as total_amount,
               SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count
        FROM expenses
      `);

      const assetStats = await queryOne(`
        SELECT COUNT(*) as total_count, SUM(current_value) as total_value
        FROM assets WHERE status = 'in_use'
      `);

      const budgetUsageRate = budgetStats?.total_budget > 0
        ? ((budgetStats?.total_used || 0) / budgetStats.total_budget * 100).toFixed(1) : 0;

      return {
        success: true,
        data: {
          budget: { total: budgetStats?.total_budget || 0, used: budgetStats?.total_used || 0, usage_rate: parseFloat(budgetUsageRate) },
          expense: { total_count: expenseStats?.total_count || 0, pending_count: expenseStats?.pending_count || 0 },
          asset: { total_count: assetStats?.total_count || 0, total_value: assetStats?.total_value || 0 }
        },
        message: `财务概览：${year}年预算执行率${budgetUsageRate}%，待报销${expenseStats?.pending_count || 0}笔`
      };
    } catch (error) {
      console.error('get_finance_summary error:', error);
      return { success: false, message: '获取财务概览时出错: ' + error.message };
    }
  }
};

// 人事数据分析
TOOLS.get_hr_analytics = {
  description: '获取人事分析数据，包括员工统计、考勤概况、招聘状态',
  parameters: [],
  execute: async (params, userId) => {
    try {
      const employeeStats = await queryOne(`
        SELECT COUNT(*) as total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_count
        FROM users WHERE role != 'superadmin'
      `);

      const deptDistribution = await query(`
        SELECT d.name, COUNT(u.id) as count
        FROM departments d LEFT JOIN users u ON u.department_id = d.id
        GROUP BY d.id, d.name ORDER BY count DESC LIMIT 5
      `);

      const recruitmentStats = await queryOne(`
        SELECT COUNT(*) as total_positions,
               SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_positions,
               SUM(applicants_count) as total_applicants
        FROM job_positions
      `);

      return {
        success: true,
        data: {
          employees: { total: employeeStats?.total || 0, active: employeeStats?.active_count || 0 },
          departments: deptDistribution,
          recruitment: { open_positions: recruitmentStats?.open_positions || 0, total_applicants: recruitmentStats?.total_applicants || 0 }
        },
        message: `人事概览：在职员工${employeeStats?.active_count || 0}人，招聘中${recruitmentStats?.open_positions || 0}个职位`
      };
    } catch (error) {
      console.error('get_hr_analytics error:', error);
      return { success: false, message: '获取人事分析时出错: ' + error.message };
    }
  }
};

// 系统数据统计
TOOLS.get_system_overview = {
  description: '获取系统整体数据概览，包括用户、文档、项目、任务等各模块统计',
  parameters: [],
  execute: async (params, userId) => {
    try {
      const stats = {};
      stats.users = (await queryOne("SELECT COUNT(*) as count FROM users WHERE role != 'superadmin'"))?.count || 0;
      stats.documents = (await queryOne('SELECT COUNT(*) as count FROM documents'))?.count || 0;
      stats.projects = (await queryOne('SELECT COUNT(*) as count FROM projects'))?.count || 0;
      stats.active_projects = (await queryOne("SELECT COUNT(*) as count FROM projects WHERE status = 'in_progress'"))?.count || 0;
      stats.tasks = (await queryOne('SELECT COUNT(*) as count FROM tasks'))?.count || 0;
      stats.pending_tasks = (await queryOne("SELECT COUNT(*) as count FROM tasks WHERE status IN ('pending', 'in_progress')"))?.count || 0;
      stats.equipments = (await queryOne('SELECT COUNT(*) as count FROM equipments'))?.count || 0;

      return {
        success: true,
        data: stats,
        message: `系统概览：${stats.users}位用户，${stats.documents}份文档，${stats.active_projects}个进行中项目，${stats.pending_tasks}个待办任务`
      };
    } catch (error) {
      console.error('get_system_overview error:', error);
      return { success: false, message: '获取系统概览时出错: ' + error.message };
    }
  }
};

// ============ 高级AI功能 ============

// 周报自动生成
TOOLS.generate_weekly_report = {
  description: '基于本周任务、日程、项目进度自动生成周报',
  parameters: ['week_offset'],
  execute: async (params, userId) => {
    try {
      const weekOffset = params.week_offset || 0;
      const now = new Date();
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay() - (weekOffset * 7) + 1);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      // 获取本周任务
      const tasks = await query(`
        SELECT title, status, priority, completed_at
        FROM tasks
        WHERE assignee_id = $1 AND (
          (status = 'completed' AND completed_at >= $2) OR
          (status IN ('pending', 'in_progress'))
        )
        ORDER BY status, priority DESC
      `, [userId, weekStart.toISOString()]);

      // 获取本周日程
      const schedules = await query(`
        SELECT title, type, start_time, location
        FROM schedules
        WHERE creator_id = $1 AND start_time >= $2 AND start_time <= $3
        ORDER BY start_time ASC
      `, [userId, weekStart.toISOString(), weekEnd.toISOString()]);

      // 获取用户信息
      const user = await queryOne('SELECT real_name, position, department_id FROM users WHERE id = $1', [userId]);
      const dept = user?.department_id ? await queryOne('SELECT name FROM departments WHERE id = $1', [user.department_id]) : null;

      const completedTasks = tasks.filter(t => t.status === 'completed');
      const pendingTasks = tasks.filter(t => t.status !== 'completed');

      const report = {
        period: `${weekStart.toLocaleDateString('zh-CN')} - ${weekEnd.toLocaleDateString('zh-CN')}`,
        author: user?.real_name || '用户',
        department: dept?.name || '未知',
        position: user?.position || '',
        summary: {
          completed_tasks: completedTasks.length,
          pending_tasks: pendingTasks.length,
          meetings: schedules.filter(s => s.type === 'meeting').length,
          total_schedules: schedules.length
        },
        completed: completedTasks.map(t => t.title),
        pending: pendingTasks.map(t => t.title),
        schedules: schedules.map(s => `${new Date(s.start_time).toLocaleDateString('zh-CN')} ${s.title}`)
      };

      // 生成Markdown周报
      let markdown = `# 工作周报\n\n`;
      markdown += `**报告人**: ${report.author} | **部门**: ${report.department} | **周期**: ${report.period}\n\n`;
      markdown += `## 一、本周完成\n\n`;
      if (report.completed.length > 0) {
        report.completed.forEach(t => markdown += `- ✅ ${t}\n`);
      } else {
        markdown += `- 暂无完成任务\n`;
      }
      markdown += `\n## 二、进行中/待办\n\n`;
      if (report.pending.length > 0) {
        report.pending.forEach(t => markdown += `- 🔄 ${t}\n`);
      } else {
        markdown += `- 暂无待办任务\n`;
      }
      markdown += `\n## 三、会议/日程\n\n`;
      if (report.schedules.length > 0) {
        report.schedules.forEach(s => markdown += `- 📅 ${s}\n`);
      } else {
        markdown += `- 暂无日程安排\n`;
      }
      markdown += `\n## 四、下周计划\n\n`;
      markdown += `（请补充下周工作计划）\n`;

      return {
        success: true,
        data: { report, markdown },
        message: `周报已生成：完成${report.summary.completed_tasks}项任务，待办${report.summary.pending_tasks}项`
      };
    } catch (error) {
      console.error('generate_weekly_report error:', error);
      return { success: false, message: '生成周报时出错: ' + error.message };
    }
  }
};

// 智能日程建议
TOOLS.suggest_schedule = {
  description: '分析用户日程，推荐合适的会议时间或提供日程优化建议',
  parameters: ['date', 'duration_minutes'],
  execute: async (params, userId) => {
    try {
      const targetDate = params.date || new Date().toISOString().split('T')[0];
      const duration = params.duration_minutes || 60;

      // 获取当日已有日程
      const schedules = await query(`
        SELECT title, start_time, end_time
        FROM schedules
        WHERE creator_id = $1 AND ${dateColumn('start_time')} = $2
        ORDER BY start_time ASC
      `, [userId, targetDate]);

      // 计算空闲时段 (工作时间 9:00-18:00)
      const workStart = 9 * 60; // 9:00 in minutes
      const workEnd = 18 * 60;  // 18:00 in minutes
      const busySlots = schedules.map(s => ({
        start: new Date(s.start_time).getHours() * 60 + new Date(s.start_time).getMinutes(),
        end: new Date(s.end_time).getHours() * 60 + new Date(s.end_time).getMinutes()
      }));

      // 找出空闲时段
      const freeSlots = [];
      let currentStart = workStart;

      for (const slot of busySlots) {
        if (slot.start > currentStart && slot.start - currentStart >= duration) {
          freeSlots.push({
            start: `${Math.floor(currentStart / 60).toString().padStart(2, '0')}:${(currentStart % 60).toString().padStart(2, '0')}`,
            end: `${Math.floor(slot.start / 60).toString().padStart(2, '0')}:${(slot.start % 60).toString().padStart(2, '0')}`,
            duration: slot.start - currentStart
          });
        }
        currentStart = Math.max(currentStart, slot.end);
      }

      if (currentStart < workEnd && workEnd - currentStart >= duration) {
        freeSlots.push({
          start: `${Math.floor(currentStart / 60).toString().padStart(2, '0')}:${(currentStart % 60).toString().padStart(2, '0')}`,
          end: `${Math.floor(workEnd / 60).toString().padStart(2, '0')}:${(workEnd % 60).toString().padStart(2, '0')}`,
          duration: workEnd - currentStart
        });
      }

      const suggestions = freeSlots.slice(0, 3).map(slot => ({
        recommended_time: `${targetDate} ${slot.start}`,
        available_duration: `${slot.duration}分钟`
      }));

      return {
        success: true,
        data: {
          date: targetDate,
          existing_schedules: schedules.length,
          free_slots: freeSlots,
          suggestions
        },
        message: freeSlots.length > 0
          ? `${targetDate} 有${freeSlots.length}个空闲时段可安排会议`
          : `${targetDate} 日程较满，建议选择其他日期`
      };
    } catch (error) {
      console.error('suggest_schedule error:', error);
      return { success: false, message: '分析日程时出错: ' + error.message };
    }
  }
};

// 任务智能分解
TOOLS.decompose_task = {
  description: '将复杂任务分解为可执行的子任务，并估算时间',
  parameters: ['task_description', 'complexity'],
  execute: async (params, userId) => {
    try {
      const { task_description, complexity = 'medium' } = params;

      if (!task_description) {
        return { success: false, message: '请提供任务描述' };
      }

      // 基于复杂度生成子任务模板
      const complexityConfig = {
        simple: { count: 3, baseHours: 2 },
        medium: { count: 5, baseHours: 4 },
        complex: { count: 8, baseHours: 8 }
      };
      const config = complexityConfig[complexity] || complexityConfig.medium;

      // 通用任务分解模板
      const subtaskTemplates = [
        { phase: '需求分析', tasks: ['明确目标和范围', '收集相关资料', '确认关键指标'] },
        { phase: '方案设计', tasks: ['制定实施方案', '评估风险和资源', '确定时间节点'] },
        { phase: '执行实施', tasks: ['按计划推进', '跟踪进度', '协调资源'] },
        { phase: '验收总结', tasks: ['成果验收', '问题复盘', '文档归档'] }
      ];

      const decomposition = {
        original_task: task_description,
        complexity,
        estimated_hours: config.baseHours,
        phases: subtaskTemplates.slice(0, Math.ceil(config.count / 2)).map(phase => ({
          name: phase.phase,
          subtasks: phase.tasks.slice(0, Math.ceil(config.count / 4)).map(t => ({
            title: t,
            estimated_hours: Math.ceil(config.baseHours / config.count)
          }))
        }))
      };

      return {
        success: true,
        data: decomposition,
        message: `任务已分解为${decomposition.phases.length}个阶段，预估${config.baseHours}小时`
      };
    } catch (error) {
      console.error('decompose_task error:', error);
      return { success: false, message: '分解任务时出错: ' + error.message };
    }
  }
};

// 邮件草稿生成
TOOLS.draft_email = {
  description: '根据场景生成邮件草稿（会议邀请、工作汇报、请假申请等）',
  parameters: ['email_type', 'recipient', 'subject', 'key_points'],
  execute: async (params, userId) => {
    try {
      const { email_type, recipient, subject, key_points } = params;

      // 获取用户信息
      const user = await queryOne('SELECT real_name, position, email FROM users WHERE id = $1', [userId]);
      const senderName = user?.real_name || '用户';

      const templates = {
        meeting_invite: {
          greeting: '您好！',
          body: `诚邀您参加以下会议：\n\n**主题**：${subject || '待定'}\n**时间**：（请填写）\n**地点**：（请填写）\n\n**议程**：\n${key_points || '- 待补充'}\n\n请确认是否参加，如有冲突请提前告知。`,
          closing: '期待您的参与！'
        },
        work_report: {
          greeting: '领导好！',
          body: `现将工作情况汇报如下：\n\n**工作内容**：\n${key_points || '- 待补充'}\n\n**下一步计划**：\n- 待补充`,
          closing: '请审阅，如有问题随时沟通。'
        },
        leave_request: {
          greeting: '领导好！',
          body: `因${key_points || '个人原因'}，特此申请请假。\n\n**请假时间**：（请填写）\n**工作交接**：已安排/待安排\n\n请批准。`,
          closing: '感谢理解！'
        },
        general: {
          greeting: '您好！',
          body: subject || '（请填写邮件内容）',
          closing: '祝好！'
        }
      };

      const template = templates[email_type] || templates.general;

      const draft = {
        to: recipient || '（收件人）',
        subject: subject || '（邮件主题）',
        body: `${template.greeting}\n\n${template.body}\n\n${template.closing}\n\n${senderName}`
      };

      return {
        success: true,
        data: draft,
        message: `已生成${email_type || '通用'}类型邮件草稿`
      };
    } catch (error) {
      console.error('draft_email error:', error);
      return { success: false, message: '生成邮件草稿时出错: ' + error.message };
    }
  }
};

// 智能工作建议
TOOLS.get_work_suggestions = {
  description: '基于当前工作状态提供智能建议（优先任务、效率提升、风险预警）',
  parameters: [],
  execute: async (params, userId) => {
    try {
      // 获取待办任务
      const pendingTasks = await query(`
        SELECT title, priority, due_date, status
        FROM tasks
        WHERE assignee_id = $1 AND status IN ('pending', 'in_progress')
        ORDER BY 
          CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
          due_date ASC NULLS LAST
        LIMIT 10
      `, [userId]);

      // 获取今日日程
      const todaySchedules = await query(`
        SELECT title, start_time, type
        FROM schedules
        WHERE creator_id = $1 AND ${dateColumn('start_time')} = ${currentDate()}
        ORDER BY start_time ASC
      `, [userId]);

      // 分析并生成建议
      const suggestions = [];

      // 1. 紧急任务提醒
      const urgentTasks = pendingTasks.filter(t => t.priority === 'urgent' || t.priority === 'high');
      if (urgentTasks.length > 0) {
        suggestions.push({
          type: 'priority',
          level: 'high',
          title: '优先处理',
          content: `有${urgentTasks.length}个高优先级任务待处理：${urgentTasks.slice(0, 2).map(t => t.title).join('、')}`
        });
      }

      // 2. 即将到期任务
      const soon = new Date();
      soon.setDate(soon.getDate() + 3);
      const dueSoonTasks = pendingTasks.filter(t => t.due_date && new Date(t.due_date) <= soon);
      if (dueSoonTasks.length > 0) {
        suggestions.push({
          type: 'deadline',
          level: 'warning',
          title: '即将到期',
          content: `${dueSoonTasks.length}个任务将在3天内到期，请及时处理`
        });
      }

      // 3. 今日日程提醒
      if (todaySchedules.length > 0) {
        suggestions.push({
          type: 'schedule',
          level: 'info',
          title: '今日安排',
          content: `今天有${todaySchedules.length}个日程，下一个：${todaySchedules[0].title}`
        });
      }

      // 4. 工作负载评估
      if (pendingTasks.length > 8) {
        suggestions.push({
          type: 'workload',
          level: 'warning',
          title: '工作负载',
          content: '当前待办任务较多，建议评估优先级或寻求协助'
        });
      } else if (pendingTasks.length < 3) {
        suggestions.push({
          type: 'workload',
          level: 'success',
          title: '工作状态',
          content: '当前任务量适中，可以承接新任务'
        });
      }

      return {
        success: true,
        data: {
          pending_tasks: pendingTasks.length,
          today_schedules: todaySchedules.length,
          suggestions
        },
        message: `为您生成${suggestions.length}条工作建议`
      };
    } catch (error) {
      console.error('get_work_suggestions error:', error);
      return { success: false, message: '获取工作建议时出错: ' + error.message };
    }
  }
};

// ============ 知识库高级分析 ============

// NL2SQL 通用数据库查询
TOOLS.query_knowledge_data = {
  description: '使用自然语言查询知识库数据，支持统计、筛选、排序等操作',
  parameters: ['query_intent', 'table', 'conditions', 'limit'],
  execute: async (params, userId) => {
    try {
      const { query_intent, table = 'documents', conditions = {}, limit = 10 } = params;

      // 安全的表白名单
      const allowedTables = ['documents', 'categories', 'projects', 'tasks', 'schedules', 'announcements'];
      if (!allowedTables.includes(table)) {
        return { success: false, message: `不支持查询该表，可查询：${allowedTables.join(', ')}` };
      }

      let sql = '';
      const queryParams = [];
      let paramIndex = 1;

      // 根据意图构建查询
      if (query_intent === 'count') {
        sql = `SELECT COUNT(*) as total FROM ${table}`;
      } else if (query_intent === 'list') {
        sql = `SELECT * FROM ${table}`;
      } else if (query_intent === 'stats') {
        if (table === 'documents') {
          sql = `
            SELECT c.name as category, COUNT(d.id) as count
            FROM documents d
            LEFT JOIN categories c ON d.category_id = c.id
            GROUP BY c.id, c.name
            ORDER BY count DESC
          `;
        } else {
          sql = `SELECT COUNT(*) as total FROM ${table}`;
        }
      } else {
        sql = `SELECT id, title, created_at FROM ${table}`;
      }

      // 添加条件筛选
      if (conditions.keyword && table === 'documents') {
        sql = sql.includes('WHERE') ? sql + ` AND` : sql + ` WHERE`;
        sql += ` (title ILIKE $${paramIndex} OR content ILIKE $${paramIndex})`;
        queryParams.push(`%${conditions.keyword}%`);
        paramIndex++;
      }

      // 限制结果数量
      if (!sql.includes('GROUP BY')) {
        sql += ` LIMIT $${paramIndex}`;
        queryParams.push(Math.min(limit, 50));
      }

      const results = await query(sql, queryParams);

      return {
        success: true,
        data: {
          query_type: query_intent,
          table,
          results: Array.isArray(results) ? results : [results],
          count: Array.isArray(results) ? results.length : 1
        },
        message: `查询成功，返回${Array.isArray(results) ? results.length : 1}条结果`
      };
    } catch (error) {
      console.error('query_knowledge_data error:', error);
      return { success: false, message: '查询数据时出错: ' + error.message };
    }
  }
};

// 文档智能摘要
TOOLS.summarize_documents = {
  description: '对知识库文档生成智能摘要，支持批量处理',
  parameters: ['doc_ids', 'category_id', 'keyword', 'max_count'],
  execute: async (params, userId) => {
    try {
      const { doc_ids, category_id, keyword, max_count = 5 } = params;

      let sql = `SELECT id, title, content, created_at FROM documents WHERE is_published = true`;
      const queryParams = [];
      let paramIndex = 1;

      if (doc_ids && Array.isArray(doc_ids) && doc_ids.length > 0) {
        const placeholders = doc_ids.map((_, i) => `$${paramIndex + i}`).join(',');
        sql += ` AND id IN (${placeholders})`;
        queryParams.push(...doc_ids);
        paramIndex += doc_ids.length;
      }
      if (category_id) {
        sql += ` AND category_id = $${paramIndex}`;
        queryParams.push(category_id);
        paramIndex++;
      }
      if (keyword) {
        sql += ` AND (title ILIKE $${paramIndex} OR content ILIKE $${paramIndex})`;
        queryParams.push(`%${keyword}%`);
        paramIndex++;
      }

      sql += ` ORDER BY created_at DESC LIMIT $${paramIndex}`;
      queryParams.push(Math.min(max_count, 10));

      const docs = await query(sql, queryParams);

      if (docs.length === 0) {
        return { success: true, data: [], message: '未找到匹配的文档' };
      }

      // 生成摘要
      const summaries = docs.map(doc => {
        const content = doc.content || '';
        // 提取关键段落（前500字）
        const summary = content.substring(0, 500).replace(/\s+/g, ' ').trim();
        // 提取关键数字
        const numbers = content.match(/[\d,]+(\.\d+)?[%万亿元个台辆]/g) || [];

        return {
          id: doc.id,
          title: doc.title,
          created_at: doc.created_at,
          summary: summary + (content.length > 500 ? '...' : ''),
          key_numbers: numbers.slice(0, 5),
          word_count: content.length
        };
      });

      return {
        success: true,
        data: summaries,
        message: `已生成${summaries.length}篇文档的摘要`
      };
    } catch (error) {
      console.error('summarize_documents error:', error);
      return { success: false, message: '生成摘要时出错: ' + error.message };
    }
  }
};

// 知识关联分析
TOOLS.analyze_knowledge_relations = {
  description: '分析文档之间的关联关系，找出相关主题和关键词',
  parameters: ['doc_id', 'keyword'],
  execute: async (params, userId) => {
    try {
      const { doc_id, keyword } = params;

      let targetDoc = null;
      let searchKeywords = [];

      if (doc_id) {
        targetDoc = await queryOne('SELECT id, title, content FROM documents WHERE id = $1', [doc_id]);
        if (!targetDoc) {
          return { success: false, message: '文档不存在' };
        }
        // 从标题提取关键词
        searchKeywords = targetDoc.title.split(/[\s\-_，。、]+/).filter(k => k.length > 1).slice(0, 3);
      } else if (keyword) {
        searchKeywords = [keyword];
      } else {
        return { success: false, message: '请提供文档ID或关键词' };
      }

      // 查找相关文档
      const relatedDocs = [];
      for (const kw of searchKeywords) {
        const docs = await query(`
          SELECT id, title, created_at
          FROM documents
          WHERE (title ILIKE $1 OR content ILIKE $1)
            AND ($2 IS NULL OR id != $2)
          ORDER BY created_at DESC
          LIMIT 5
        `, [`%${kw}%`, doc_id || null]);

        docs.forEach(d => {
          if (!relatedDocs.find(r => r.id === d.id)) {
            relatedDocs.push({ ...d, matched_keyword: kw });
          }
        });
      }

      // 提取高频词
      const allContent = targetDoc?.content || '';
      const wordFreq = {};
      const words = allContent.match(/[\u4e00-\u9fa5]{2,6}/g) || [];
      words.forEach(w => { wordFreq[w] = (wordFreq[w] || 0) + 1; });
      const topWords = Object.entries(wordFreq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([word, count]) => ({ word, count }));

      return {
        success: true,
        data: {
          source_doc: targetDoc ? { id: targetDoc.id, title: targetDoc.title } : null,
          search_keywords: searchKeywords,
          related_documents: relatedDocs.slice(0, 8),
          top_keywords: topWords
        },
        message: `找到${relatedDocs.length}篇相关文档，提取${topWords.length}个高频词`
      };
    } catch (error) {
      console.error('analyze_knowledge_relations error:', error);
      return { success: false, message: '分析关联时出错: ' + error.message };
    }
  }
};

// 文档数据提取
TOOLS.extract_document_data = {
  description: '从文档中提取结构化数据（数字、日期、百分比等）',
  parameters: ['doc_id', 'data_type'],
  execute: async (params, userId) => {
    try {
      const { doc_id, data_type = 'all' } = params;

      if (!doc_id) {
        return { success: false, message: '请提供文档ID' };
      }

      const doc = await queryOne('SELECT id, title, content FROM documents WHERE id = $1', [doc_id]);
      if (!doc) {
        return { success: false, message: '文档不存在' };
      }

      const content = doc.content || '';
      const extracted = { doc_id, title: doc.title };

      // 提取数字和单位
      if (data_type === 'all' || data_type === 'numbers') {
        extracted.numbers = [];
        const numberPatterns = [
          { pattern: /([\d,]+(?:\.\d+)?)\s*万[辆台个人]?/g, type: '万' },
          { pattern: /([\d,]+(?:\.\d+)?)\s*亿/g, type: '亿' },
          { pattern: /([\d,]+(?:\.\d+)?)\s*%/g, type: '百分比' },
          { pattern: /([\d,]+(?:\.\d+)?)\s*[辆台个人元]/g, type: '数量' }
        ];

        numberPatterns.forEach(({ pattern, type }) => {
          let match;
          while ((match = pattern.exec(content)) !== null) {
            const context = content.substring(Math.max(0, match.index - 20), match.index + match[0].length + 10);
            extracted.numbers.push({ value: match[0], type, context: context.trim() });
          }
        });
        extracted.numbers = extracted.numbers.slice(0, 20);
      }

      // 提取日期
      if (data_type === 'all' || data_type === 'dates') {
        const datePatterns = content.match(/\d{4}年\d{1,2}月(\d{1,2}日)?|\d{4}[\-\/]\d{1,2}[\-\/]\d{1,2}/g) || [];
        extracted.dates = [...new Set(datePatterns)].slice(0, 10);
      }

      // 提取表格数据（简单识别）
      if (data_type === 'all' || data_type === 'tables') {
        const tableRows = content.match(/^.+\|.+$/gm) || [];
        extracted.table_rows = tableRows.slice(0, 10);
      }

      return {
        success: true,
        data: extracted,
        message: `从「${doc.title}」提取了${extracted.numbers?.length || 0}个数值，${extracted.dates?.length || 0}个日期`
      };
    } catch (error) {
      console.error('extract_document_data error:', error);
      return { success: false, message: '提取数据时出错: ' + error.message };
    }
  }
};

// 知识库统计分析
TOOLS.analyze_knowledge_stats = {
  description: '对知识库进行全面统计分析，包括文档分布、时间趋势、分类占比等',
  parameters: [],
  execute: async (params, userId) => {
    try {
      // 文档总数
      const totalDocs = (await queryOne('SELECT COUNT(*) as count FROM documents'))?.count || 0;

      // 分类分布
      const categoryDist = await query(`
        SELECT c.name, COUNT(d.id) as count
        FROM categories c
        LEFT JOIN documents d ON d.category_id = c.id
        GROUP BY c.id, c.name
        ORDER BY count DESC
        LIMIT 10
      `);

      // 按月统计
      const monthlyTrend = await query(`
        SELECT 
          TO_CHAR(created_at, 'YYYY-MM') as month,
          COUNT(*) as count
        FROM documents
        WHERE created_at > NOW() - INTERVAL '12 months'
        GROUP BY TO_CHAR(created_at, 'YYYY-MM')
        ORDER BY month DESC
        LIMIT 12
      `);

      // 周报统计
      const weeklyReports = await query(`
        SELECT id, title FROM documents
        WHERE title LIKE '%周报%' OR title LIKE '%第%期%'
        ORDER BY created_at DESC
        LIMIT 20
      `);

      return {
        success: true,
        data: {
          total_documents: totalDocs,
          category_distribution: categoryDist,
          monthly_trend: monthlyTrend,
          weekly_reports_count: weeklyReports.length,
          recent_reports: weeklyReports.slice(0, 5).map(r => r.title)
        },
        message: `知识库共${totalDocs}篇文档，${categoryDist.length}个分类，${weeklyReports.length}份周报`
      };
    } catch (error) {
      console.error('analyze_knowledge_stats error:', error);
      return { success: false, message: '统计分析时出错: ' + error.message };
    }
  }
};

// ============ 周报深度分析 ============

// 周报深度分析
TOOLS.deep_analyze_report = {
  description: '对周报进行深度分析，提取关键指标、核心发现、问题和建议',
  parameters: ['doc_id', 'report_title', 'period_number'],
  execute: async (params, userId) => {
    try {
      const { doc_id, report_title, period_number } = params;

      let content = '';
      let title = '';
      let docId = doc_id;

      // 方式1: 通过文档ID获取
      if (doc_id) {
        const doc = await queryOne('SELECT id, title, content FROM documents WHERE id = $1', [doc_id]);
        if (doc && doc.content) {
          content = doc.content;
          title = doc.title;
        }
      }

      // 方式2: 通过标题或期数直接从 documents 表查询
      if (!content && (period_number || report_title)) {
        // 构建搜索模式
        let searchPattern = '';
        if (period_number) {
          // 匹配 "第27期" 格式
          searchPattern = `%第${period_number}期%`;
        } else if (report_title) {
          searchPattern = `%${report_title}%`;
        }

        const doc = await queryOne(`
          SELECT id, title, content 
          FROM documents 
          WHERE title ILIKE $1 AND content IS NOT NULL AND LENGTH(content) > 100
          ORDER BY created_at DESC 
          LIMIT 1
        `, [searchPattern]);

        if (doc && doc.content) {
          content = doc.content;
          title = doc.title;
          docId = doc.id;
          console.log(`[deep_analyze_report] Found document: ${title}`);
        }
      }

      // 方式3: 使用 RAG 向量搜索作为回退
      if (!content) {
        // 构建搜索词
        let searchQuery = report_title || '';
        if (period_number) {
          searchQuery = `移动源周报 第${period_number}期`;
        }
        if (!searchQuery) {
          searchQuery = '最新周报 移动源';
        }

        // 使用 RAG 向量搜索
        try {
          const rag = require('../rag');
          const ragResult = await rag.getRelevantContext(searchQuery, 8);

          if (ragResult && ragResult.context) {
            content = ragResult.context;
            title = ragResult.sources?.[0]?.title || `${searchQuery} 分析结果`;
            docId = ragResult.sources?.[0]?.doc_id || null;
          }
        } catch (ragError) {
          console.log('RAG search failed, trying embeddings table:', ragError.message);
        }

        // 如果 RAG 失败，直接从 document_embeddings 表获取
        if (!content) {
          const embSearchPattern = period_number ? `%第${period_number}期%` : (report_title ? `%${report_title}%` : '%周报%');
          const chunks = await query(`
            SELECT de.document_id, de.chunk_text, de.metadata
            FROM document_embeddings de
            WHERE de.metadata->>'title' ILIKE $1
            ORDER BY de.chunk_index ASC
            LIMIT 20
          `, [embSearchPattern]);

          if (chunks.length > 0) {
            content = chunks.map(c => c.chunk_text).join('\n\n');
            title = chunks[0].metadata?.title || '周报分析';
            docId = chunks[0].document_id;
          }
        }
      }

      if (!content || content.length < 100) {
        return { success: false, message: `未找到相关周报内容。请尝试：1) 指定完整标题；2) 使用期数，如"分析第31期周报"` };
      }

      const analysis = {
        doc_id: docId,
        title: title,
        word_count: content.length,
        sections: [],
        structured_sections: {},
        key_metrics: [],
        key_findings: [],
        problems: [],
        recommendations: [],
        highlights: []
      };

      // ============ P0: 增强章节识别 ============
      const SECTION_PATTERNS = [
        { pattern: /##?\s*一[、．.]?\s*工作动态/m, name: '工作动态', key: 'workDynamics' },
        { pattern: /##?\s*二[、．.]?\s*.*机动车保有量/m, name: '机动车保有量', key: 'vehicleInventory' },
        { pattern: /##?\s*三[、．.]?\s*.*监督检测/m, name: '在用车监督检测', key: 'supervision' },
        { pattern: /##?\s*四[、．.]?\s*.*油气回收/m, name: '加油站油气回收', key: 'oilRecovery' },
        { pattern: /##?\s*五[、．.]?\s*.*非道路/m, name: '非道路机械监管', key: 'offRoad' },
        { pattern: /##?\s*六[、．.]?\s*.*活动水平/m, name: '活动水平情况', key: 'activityLevel' }
      ];

      // 识别各章节及其内容
      SECTION_PATTERNS.forEach(({ pattern, name, key }) => {
        const match = content.match(pattern);
        if (match) {
          analysis.sections.push(name);
          // 提取章节内容（到下一个 ## 或结束）
          const startIdx = match.index;
          const nextSection = content.substring(startIdx + match[0].length).match(/^##?\s*[一二三四五六七八九十]/m);
          const endIdx = nextSection ? startIdx + match[0].length + nextSection.index : content.length;
          const sectionContent = content.substring(startIdx, Math.min(endIdx, startIdx + 2000));

          analysis.structured_sections[key] = {
            name,
            found: true,
            contentLength: sectionContent.length
          };
        }
      });

      // 提取关键指标（数字+单位）
      const metricPatterns = [
        { pattern: /机动车保有量[^万辆]*?([\d,\.]+)\s*万辆/g, name: '机动车保有量', unit: '万辆' },
        { pattern: /汽车保有量[^万辆]*?([\d,\.]+)\s*万辆/g, name: '汽车保有量', unit: '万辆' },
        { pattern: /新能源[^万辆台]*?([\d,\.]+)\s*万[辆台]/g, name: '新能源汽车', unit: '万辆' },
        { pattern: /柴油车[^万辆]*?([\d,\.]+)\s*万辆/g, name: '柴油车', unit: '万辆' },
        { pattern: /国[ⅤⅥ56六五][^%]*?([\d,\.]+)\s*%/g, name: '排放标准占比', unit: '%' },
        { pattern: /超标率[^%]*?([\d,\.]+)\s*%/g, name: '超标率', unit: '%' },
        { pattern: /合格率[^%]*?([\d,\.]+)\s*%/g, name: '合格率', unit: '%' },
        { pattern: /同比[增长下降]*[^%]*?([\d,\.]+)\s*%/g, name: '同比变化', unit: '%' },
        { pattern: /环比[增长下降]*[^%]*?([\d,\.]+)\s*%/g, name: '环比变化', unit: '%' },
        { pattern: /联网率[^%]*?([\d,\.]+)\s*%/g, name: '企业门禁联网率', unit: '%' },
        { pattern: /老旧车合计[^\d]*([\d\.]+)\s*万辆/g, name: '老旧车合计', unit: '万辆' },
        { pattern: /处罚金额[^\d]*([\d,]+)\s*(万?元)/g, name: '处罚金额', unit: '元' }
      ];

      metricPatterns.forEach(({ pattern, name, unit }) => {
        const matches = [...content.matchAll(new RegExp(pattern.source, 'g'))];
        matches.slice(0, 2).forEach(match => {
          analysis.key_metrics.push({ name, value: match[1], unit, context: match[0].substring(0, 50) });
        });
      });

      // 使用新版提取函数补充指标
      const extraMetrics = extractKeyMetrics(content);
      analysis.metrics_data = extraMetrics;
      analysis.period = extraMetrics.period || null;
      analysis.totalPeriod = extraMetrics.totalPeriod || null;
      analysis.dateRange = extraMetrics.dateRange || null;

      // 生成执行摘要（基于结构化数据）
      const summaryParts = [];
      if (extraMetrics.period) summaryParts.push(`第${extraMetrics.period}期周报`);
      if (extraMetrics.dateRange) summaryParts.push(`（${extraMetrics.dateRange}）`);
      if (extraMetrics.oldVehicleTotal) summaryParts.push(`老旧车${extraMetrics.oldVehicleTotal}`);
      if (extraMetrics.gatewayNetworkRate) summaryParts.push(`企业门禁联网率${extraMetrics.gatewayNetworkRate}`);
      if (extraMetrics.emissionDistribution) {
        summaryParts.push(`新能源占比${extraMetrics.emissionDistribution.nev}`);
      }
      analysis.executive_summary = summaryParts.length > 0
        ? `${summaryParts.slice(0, 3).join('，')}。共识别${analysis.sections.length}个主要章节。`
        : '本周工作正常开展，详情请查看具体指标。';

      // 提取工作亮点（包含"突破"、"完成"、"首次"等）
      const highlightSentences = content.match(/[^。]*(?:突破|完成|首次|创新|成效|获)[^。]*。/g) || [];
      analysis.highlights = highlightSentences.slice(0, 3).map(s => s.trim().substring(0, 100));

      // 提取关键发现（包含"显示"、"表明"、"发现"等关键词）
      const findingSentences = content.match(/[^。]*(?:显示|表明|发现|说明|证明|反映)[^。]*。/g) || [];
      analysis.key_findings = findingSentences.slice(0, 5).map(s => s.trim().substring(0, 100));

      // 提取问题（包含"问题"、"不足"、"需要"等）
      const problemSentences = content.match(/[^。]*(?:问题|不足|需要改进|有待|仍然|依然)[^。]*。/g) || [];
      analysis.problems = problemSentences.slice(0, 3).map(s => s.trim().substring(0, 100));

      // 提取建议（包含"建议"、"应当"、"应该"、"需要"等）
      const recSentences = content.match(/[^。]*(?:建议|应当|应该|需要加强|加大力度)[^。]*。/g) || [];
      analysis.recommendations = recSentences.slice(0, 3).map(s => s.trim().substring(0, 100));

      // ============ P2: 图表自动生成 ============
      analysis.charts = [];

      // 1. 排放标准分布饼图 (基于当前期)
      if (extraMetrics.emissionDistribution) {
        const dist = extraMetrics.emissionDistribution;
        const pieData = [
          { name: '国VI', value: parseFloat(dist.guo6) || 0 },
          { name: '国V', value: parseFloat(dist.guo5) || 0 },
          { name: '国IV', value: parseFloat(dist.guo4) || 0 },
          { name: '国III', value: parseFloat(dist.guo3) || 0 },
          { name: '国II及以下', value: parseFloat(dist.guo2Below) || 0 },
          { name: '新能源', value: parseFloat(dist.nev) || 0 }
        ].filter(d => d.value > 0);

        if (pieData.length > 0) {
          analysis.charts.push({
            id: 'emission_dist',
            type: 'pie',
            title: `第${analysis.period}期 排放标准分布`,
            data: pieData
          });
        }
      }

      // 2. 只有当识别出期数时，才尝试生成趋势图
      if (analysis.period) {
        try {
          // 查询最近6期数据（包含当前期）
          const recentReports = await query(`
            SELECT title, content, created_at FROM documents 
            WHERE (title LIKE '%周报%' OR title LIKE '%第%期%')
            AND id != $1
            ORDER BY created_at DESC 
            LIMIT 5
          `, [docId]);

          const trendData = recentReports.reverse().map(r => {
            const m = extractKeyMetrics(r.content || '');
            const pMatch = r.title.match(/第(\d+)期/);
            return {
              period: pMatch ? `第${pMatch[1]}期` : r.created_at.toISOString().slice(5, 10),
              periodNum: pMatch ? parseInt(pMatch[1]) : 0,
              vehicleCount: m.vehicleCount ? parseFloat(m.vehicleCount) : 0,
              nevRatio: m.nevRatio ? parseFloat(m.nevRatio) : 0
            };
          }).filter(d => d.periodNum > 0 && d.periodNum < analysis.period); // 只保留早于当前期的数据

          // 加入当前期数据
          trendData.push({
            period: `第${analysis.period}期`,
            periodNum: analysis.period,
            vehicleCount: extraMetrics.vehicleCount ? parseFloat(extraMetrics.vehicleCount) : 0,
            nevRatio: extraMetrics.nevRatio ? parseFloat(extraMetrics.nevRatio) : 0
          });

          // 生成机动车保有量趋势图
          if (trendData.some(d => d.vehicleCount > 0)) {
            analysis.charts.push({
              id: 'vehicle_trend',
              type: 'line',
              title: '近期机动车保有量趋势 (万辆)',
              data: trendData.map(d => ({ name: d.period, value: d.vehicleCount })).filter(d => d.value > 0)
            });
          }

          // 生成新能源占比趋势图
          if (trendData.some(d => d.nevRatio > 0)) {
            analysis.charts.push({
              id: 'nev_trend',
              type: 'area',
              title: '近期新能源占比趋势 (%)',
              data: trendData.map(d => ({ name: d.period, value: d.nevRatio })).filter(d => d.value > 0),
              color: '#10b981'
            });
          }
        } catch (chartErr) {
          console.log('Error generating trend charts:', chartErr.message);
        }
      }

      return {
        success: true,
        data: analysis,
        message: `深度分析完成：提取${analysis.key_metrics.length}项指标，${analysis.highlights.length}个亮点，${analysis.problems.length}个问题`
      };
    } catch (error) {
      console.error('deep_analyze_report error:', error);
      return { success: false, message: '深度分析时出错: ' + error.message };
    }
  }
};

// 生成周报图表数据
TOOLS.generate_report_charts = {
  description: '生成周报数据的可视化图表配置，支持趋势图、分布图等',
  parameters: ['chart_type', 'period_count'],
  execute: async (params, userId) => {
    try {
      const { chart_type = 'all', period_count = 8 } = params;

      // 获取多期周报
      const reports = await query(`
        SELECT id, title, content, created_at FROM documents
        WHERE title LIKE '%周报%' ORDER BY created_at DESC LIMIT $1
      `, [Math.min(period_count, 12)]);

      if (reports.length === 0) {
        return { success: false, message: '未找到周报数据' };
      }

      // 提取各期指标
      const timeSeriesData = reports.reverse().map(r => {
        const metrics = extractKeyMetrics(r.content || '');
        const periodMatch = r.title.match(/第(\d+)期/);
        return {
          period: periodMatch ? `第${periodMatch[1]}期` : r.created_at.toISOString().split('T')[0].substring(5),
          ...metrics
        };
      });

      // 生成图表配置
      const charts = [];

      // 1. 机动车保有量趋势图
      if (chart_type === 'all' || chart_type === 'vehicle') {
        const data = timeSeriesData
          .filter(d => d.vehicleCount)
          .map(d => ({
            name: d.period,
            value: parseFloat(d.vehicleCount)
          }));

        if (data.length > 1) {
          charts.push({
            id: 'vehicle_trend',
            type: 'line',
            title: '机动车保有量变化趋势 (万辆)',
            data: data
          });
        }
      }

      // 2. 新能源占比趋势
      if (chart_type === 'all' || chart_type === 'nev') {
        const data = timeSeriesData
          .filter(d => d.nevRatio)
          .map(d => ({
            name: d.period,
            value: parseFloat(d.nevRatio)
          }));

        if (data.length > 1) {
          charts.push({
            id: 'nev_trend',
            type: 'area',
            title: '新能源汽车占比趋势 (%)',
            data: data,
            color: '#10b981' // Green
          });
        }
      }

      // 3. 最新期排放标准分布（饼图）
      if (chart_type === 'all' || chart_type === 'emission') {
        const latest = timeSeriesData[timeSeriesData.length - 1];
        if (latest) {
          const pieData = [
            { name: '国VI', value: parseFloat(latest.guo6Count) || 0 },
            { name: '国V', value: parseFloat(latest.guo5Count) || 0 },
            { name: '国IV及以下', value: parseFloat(latest.guo4BelowCount) || 0 }
          ].filter(d => d.value > 0);

          if (pieData.length > 0) {
            charts.push({
              id: 'emission_dist',
              type: 'pie',
              title: '最新排放标准分布',
              data: pieData
            });
          }

          // 4. 车辆类型构成（饼图 - 单期）
          const vehicleComposition = [
            { name: '新能源', value: parseFloat(latest.nevCount) || 0 },
            { name: '柴油货车', value: parseFloat(latest.dieselTruckCount) || 0 },
            { name: '其他车辆', value: (parseFloat(latest.vehicleCount) || 0) - (parseFloat(latest.nevCount) || 0) - (parseFloat(latest.dieselTruckCount) || 0) }
          ].filter(d => d.value > 0);

          if (vehicleComposition.length >= 2 && vehicleComposition[0].value > 0) {
            charts.push({
              id: 'vehicle_comp',
              type: 'pie',
              title: '车辆类型构成',
              data: vehicleComposition,
              color: '#8b5cf6'
            });
          }

          // 5. 监管执法数据（柱状图 - 单期）
          const regulatoryData = [
            { name: '路检路查', value: parseFloat(latest.roadCheckCount) || 0 },
            { name: '遥感监测', value: parseFloat(latest.remoteMonitorCount) || 0 },
            { name: '黑烟车抓拍', value: parseFloat(latest.blackSmokeCount) || 0 }
          ].filter(d => d.value > 0);

          if (regulatoryData.length > 0) {
            charts.push({
              id: 'regulatory_stats',
              type: 'bar', // Using bar chart for categories
              title: '本周监管执法数据',
              data: regulatoryData,
              color: '#f59e0b'
            });
          }
        }
      }

      return {
        success: true,
        data: {
          charts,
          period_count: reports.length,
          summary: `已生成${charts.length}个图表，覆盖最近${reports.length}期数据`
        },
        message: '图表生成完成'
      };
    } catch (error) {
      console.error('generate_report_charts error:', error);
      return { success: false, message: '生成图表时出错: ' + error.message };
    }
  }
};

// 周报指标对比
TOOLS.compare_report_metrics = {
  description: '对比多期周报的关键指标变化，发现趋势',
  parameters: ['period_count', 'metric_name'],
  execute: async (params, userId) => {
    try {
      const { period_count = 5, metric_name } = params;

      // 获取多期周报
      const reports = await query(`
        SELECT id, title, content, created_at
        FROM documents
        WHERE title LIKE '%周报%' OR title LIKE '%第%期%'
        ORDER BY created_at DESC
        LIMIT $1
      `, [Math.min(period_count, 10)]);

      if (reports.length < 2) {
        return { success: false, message: '周报数量不足，无法对比' };
      }

      // 提取各期指标
      const comparison = reports.reverse().map(report => {
        const content = report.content || '';
        const metricsRaw = extractKeyMetrics(content);
        const metrics = {};

        // 辅助函数：解析数值
        const parseVal = (valStr) => {
          if (!valStr) return 0;
          return parseFloat(valStr.replace(/[^\d\.]/g, '')) || 0;
        };

        // 基础指标
        metrics.vehicle = parseVal(metricsRaw.vehicleCount);
        metrics.nev = parseVal(metricsRaw.nevRatio); // 注意这里存的是百分比数值
        metrics.overrate = parseVal(metricsRaw.exceedRate);

        // P3新增指标
        metrics.penalty = parseVal(metricsRaw.penaltyAmount);
        metrics.roadCheck = parseVal(metricsRaw.roadCheckCount);
        metrics.blackSmoke = parseVal(metricsRaw.blackSmokeDetection);
        metrics.oldVehicle = parseVal(metricsRaw.oldVehicleTotal);

        // 提取期数
        const periodMatch = report.title.match(/第(\d+)期/);

        return {
          id: report.id,
          title: report.title,
          period: periodMatch ? parseInt(periodMatch[1]) : 0,
          periodStr: periodMatch ? `第${periodMatch[1]}期` : report.created_at.toISOString().slice(5, 10),
          created_at: report.created_at,
          metrics,
          rawMetrics: metricsRaw // 保留原始带单位的字符串
        };
      });

      // 计算变化趋势
      const charts = [];
      const trends = [];

      // 生成趋势数据的辅助函数
      const generateTrend = (key, name, unit = '', type = 'line') => {
        const data = comparison.map(c => ({
          name: c.periodStr,
          value: c.metrics[key] || 0
        })).filter(d => d.value > 0);

        if (data.length > 1) {
          // 添加图表
          charts.push({
            id: `${key}_trend`,
            type: type,
            title: `${name}趋势 (${unit})`,
            data: data
          });

          // 计算最新增长率
          const curr = data[data.length - 1].value;
          const prev = data[data.length - 2].value;
          const change = ((curr - prev) / prev * 100).toFixed(2);
          const trendStr = change > 0 ? `增长${change}%` : `下降${Math.abs(change)}%`;
          trends.push(`${name}较上期${trendStr}`);
        }
      };

      generateTrend('vehicle', '机动车保有量', '万辆', 'line');
      generateTrend('nev', '新能源占比', '%', 'area');
      generateTrend('penalty', '处罚金额', '万元', 'bar');
      generateTrend('roadCheck', '路检路查', '辆次', 'line');

      return {
        success: true,
        data: {
          reports_count: reports.length,
          comparison: comparison.slice(0, 8),
          charts: charts,
          summary: trends.length > 0 ? `趋势分析：${trends.join('；')}。` : '数据不足以生成趋势分析'
        },
        message: `对比完成，生成${charts.length}个趋势图表`
      };
    } catch (error) {
      console.error('compare_report_metrics error:', error);
      return { success: false, message: '指标对比时出错: ' + error.message };
    }
  }
};

// 周报异常检测
TOOLS.detect_report_anomalies = {
  description: '检测周报中的异常数据、突变指标和需要关注的问题',
  parameters: ['doc_id'],
  execute: async (params, userId) => {
    try {
      const { doc_id } = params;

      let doc = null;
      if (doc_id) {
        doc = await queryOne('SELECT id, title, content FROM documents WHERE id = $1', [doc_id]);
      } else {
        doc = await queryOne(`SELECT id, title, content FROM documents WHERE title LIKE '%周报%' ORDER BY created_at DESC LIMIT 1`);
      }

      if (!doc) {
        return { success: false, message: '未找到周报' };
      }

      const content = doc.content || '';
      const anomalies = [];

      // 检测高超标率
      const overRateMatches = [...content.matchAll(/超标率[^%]*?([\d,\.]+)\s*%/g)];
      overRateMatches.forEach(match => {
        const rate = parseFloat(match[1]);
        if (rate > 10) {
          anomalies.push({ type: 'high_rate', level: 'warning', message: `超标率偏高: ${rate}%`, context: match[0] });
        }
      });

      // 检测大幅变化
      const changeMatches = [...content.matchAll(/(?:同比|环比)[增长下降]*[^%]*?([\d,\.]+)\s*%/g)];
      changeMatches.forEach(match => {
        const change = parseFloat(match[1]);
        if (change > 20) {
          anomalies.push({ type: 'big_change', level: 'info', message: `大幅变化: ${match[0]}`, context: match[0] });
        }
      });

      // 检测负面关键词
      const negativePatterns = [
        { pattern: /超标严重|污染加重|明显上升|大幅增加/g, type: 'negative' },
        { pattern: /不达标|未完成|落后|滞后/g, type: 'warning' },
        { pattern: /问题突出|形势严峻|压力较大/g, type: 'concern' }
      ];

      negativePatterns.forEach(({ pattern, type }) => {
        const matches = content.match(pattern) || [];
        matches.forEach(match => {
          anomalies.push({ type, level: 'warning', message: match });
        });
      });

      // 检测积极信号
      const positiveMatches = content.match(/明显改善|大幅下降|达标率.*提高|超额完成/g) || [];
      const positives = positiveMatches.map(m => ({ type: 'positive', level: 'success', message: m }));

      return {
        success: true,
        data: {
          doc_id: doc.id,
          title: doc.title,
          anomalies_count: anomalies.length,
          anomalies: anomalies.slice(0, 10),
          positive_signals: positives.slice(0, 5)
        },
        message: `检测到${anomalies.length}个异常点，${positives.length}个积极信号`
      };
    } catch (error) {
      console.error('detect_report_anomalies error:', error);
      return { success: false, message: '异常检测时出错: ' + error.message };
    }
  }
};

// 周报智能问答
TOOLS.ask_report_question = {
  description: '基于周报内容回答具体问题，支持数据查询、对比、解释等。可以指定期数如"第26期"',
  parameters: ['question', 'doc_id', 'period_number'],
  execute: async (params, userId) => {
    try {
      const { question, doc_id, period_number } = params;

      if (!question) {
        return { success: false, message: '请提供问题' };
      }

      let doc = null;
      let extractedPeriod = period_number;

      // 从问题中提取期数（如果没有显式指定）
      if (!extractedPeriod) {
        const periodMatch = question.match(/第(\d{1,3})期/);
        if (periodMatch) {
          extractedPeriod = parseInt(periodMatch[1]);
        }
      }

      // 优先按期数查询
      if (extractedPeriod) {
        doc = await queryOne(`
          SELECT id, title, content 
          FROM documents 
          WHERE title ILIKE $1 AND content IS NOT NULL AND LENGTH(content) > 100
          ORDER BY created_at DESC 
          LIMIT 1
        `, [`%第${extractedPeriod}期%`]);

        if (doc) {
          console.log(`[ask_report_question] Found document by period ${extractedPeriod}: ${doc.title}`);
        }
      }

      // 按文档ID查询
      if (!doc && doc_id) {
        doc = await queryOne('SELECT id, title, content FROM documents WHERE id = $1', [doc_id]);
      }

      // 最后回退到最新周报
      if (!doc) {
        doc = await queryOne(`SELECT id, title, content FROM documents WHERE title LIKE '%周报%' ORDER BY created_at DESC LIMIT 1`);
      }

      if (!doc || !doc.content || doc.content.length < 100) {
        return {
          success: false, message: extractedPeriod
            ? `未找到第${extractedPeriod}期周报，请确认期数是否正确`
            : '未找到周报'
        };
      }

      const content = doc.content || '';
      const metrics = extractKeyMetrics(content);
      const answer = { question, source: doc.title, response: '', data: [], metrics, period: metrics.period || extractedPeriod };

      // 根据问题类型提取答案
      if (/保有量|多少.*[辆车]|车辆.*数量/.test(question)) {
        const matches = content.match(/(?:机动车|汽车|新能源|柴油车)保有量[^万辆]*?([\d,\.]+)\s*万辆/g) || [];
        answer.data = matches.slice(0, 3);
        answer.response = matches.length > 0
          ? `根据周报数据：${matches.join('；')}`
          : (metrics.vehicleCount ? `机动车保有量：${metrics.vehicleCount}` : '未找到保有量相关数据');
      } else if (/新能源.*占比|占比.*新能源/.test(question)) {
        answer.response = metrics.nevRatio
          ? `新能源汽车占比：${metrics.nevRatio}，共${metrics.nevCount || ''}`
          : '未找到新能源占比数据';
        answer.data = [metrics.nevRatio, metrics.nevCount].filter(Boolean);
      } else if (/排放标准|国[IV456]|国六/.test(question)) {
        const emissionData = [];
        if (metrics.guo6Count) emissionData.push(`国VI车辆：${metrics.guo6Count}`);
        if (metrics.guo5Count) emissionData.push(`国V车辆：${metrics.guo5Count}`);
        if (metrics.guo4BelowCount) emissionData.push(`国IV及以下：${metrics.guo4BelowCount}`);
        answer.data = emissionData;
        answer.response = emissionData.length > 0 ? emissionData.join('；') : '未找到排放标准分布数据';
      } else if (/超标|排放|污染/.test(question)) {
        const matches = content.match(/[^。]*(?:超标|排放|污染)[^。]*。/g) || [];
        answer.data = matches.slice(0, 3);
        if (metrics.exceedCount) answer.data.unshift(`超标车辆：${metrics.exceedCount}`);
        answer.response = answer.data.length > 0 ? answer.data.slice(0, 2).join(' ') : '未找到相关数据';
      } else if (/路检|路查|检测|监管/.test(question)) {
        const regData = [];
        if (metrics.roadCheckCount) regData.push(`路检路查：${metrics.roadCheckCount}`);
        if (metrics.remoteMonitorCount) regData.push(`遥感监测：${metrics.remoteMonitorCount}`);
        if (metrics.oilRecoveryCheckCount) regData.push(`油气回收检测：${metrics.oilRecoveryCheckCount}`);
        answer.data = regData;
        answer.response = regData.length > 0 ? regData.join('；') : '未找到监管数据';
      } else if (/趋势|变化|增长|下降|环比|同比/.test(question)) {
        const matches = content.match(/[^。]*(?:同比|环比|增长|下降|变化)[^。]*。/g) || [];
        answer.data = matches.slice(0, 3);
        // 添加提取的增长数据
        if (metrics.monthOnMonthGrowth) answer.data.unshift(`环比增长：${metrics.monthOnMonthGrowth}`);
        if (metrics.yearOnYearGrowth) answer.data.unshift(`同比增长：${metrics.yearOnYearGrowth}`);
        answer.response = answer.data.length > 0 ? answer.data.slice(0, 3).join('；') : '未找到趋势相关数据';
      } else if (/非道路|工程机械/.test(question)) {
        answer.response = metrics.nonRoadMachineryCount
          ? `非道路移动机械：${metrics.nonRoadMachineryCount}`
          : '未找到非道路移动机械相关数据';
        answer.data = [metrics.nonRoadMachineryCount].filter(Boolean);
      } else if (/柴油|货车|老旧/.test(question)) {
        const truckData = [];
        if (metrics.dieselTruckCount) truckData.push(`柴油货车：${metrics.dieselTruckCount}`);
        if (metrics.oldDieselTruckCount) truckData.push(`老旧柴油货车：${metrics.oldDieselTruckCount}`);
        if (metrics.oldCarCount) truckData.push(`老旧车辆：${metrics.oldCarCount}`);
        answer.data = truckData;
        answer.response = truckData.length > 0 ? truckData.join('；') : '未找到柴油货车相关数据';
      } else {
        // 通用搜索
        const keywords = question.match(/[\u4e00-\u9fa5]{2,}/g) || [];
        for (const kw of keywords) {
          const regex = new RegExp(`[^。]*${kw}[^。]*。`, 'g');
          const matches = content.match(regex) || [];
          if (matches.length > 0) {
            answer.data = matches.slice(0, 2);
            answer.response = matches[0].substring(0, 200);
            break;
          }
        }
        if (!answer.response) {
          // 返回所有提取的指标作为参考
          const metricsStr = Object.entries(metrics)
            .filter(([_, v]) => typeof v !== 'object' && v !== null)
            .map(([k, v]) => `${k}: ${v}`).join('、');
          answer.response = metricsStr ? `周报关键指标：${metricsStr}` : '未在周报中找到相关内容';
        }
      }

      return {
        success: true,
        data: answer,
        message: '已基于周报内容回答问题'
      };
    } catch (error) {
      console.error('ask_report_question error:', error);
      return { success: false, message: '问答时出错: ' + error.message };
    }
  }
};

// ============ 项目管理工具 (新增 6 个) ============

// 获取项目列表
TOOLS.get_project_list = {
  description: '获取项目列表，支持按状态、搜索词筛选',
  parameters: ['status', 'search', 'limit'],
  execute: async (params, userId) => {
    try {
      let sql = `
        SELECT p.id, p.name, p.code, p.status, p.priority, p.progress,
               p.start_date, p.end_date, p.budget,
               u.real_name as manager_name, d.name as department_name
        FROM projects p
        LEFT JOIN users u ON p.manager_id = u.id
        LEFT JOIN departments d ON p.department_id = d.id
        WHERE 1=1`;
      const queryParams = [];
      let paramIndex = 1;

      if (params.status && params.status !== 'all') {
        sql += ` AND p.status = $${paramIndex++}`;
        queryParams.push(params.status);
      }
      if (params.search) {
        sql += ` AND (p.name ILIKE $${paramIndex} OR p.code ILIKE $${paramIndex})`;
        queryParams.push(`%${params.search}%`);
        paramIndex++;
      }
      sql += ` ORDER BY p.updated_at DESC LIMIT ${parseInt(params.limit) || 10}`;

      const projects = await query(sql, queryParams);
      return {
        success: true,
        data: projects,
        message: `找到 ${projects.length} 个项目`
      };
    } catch (error) {
      return { success: false, message: '获取项目列表失败: ' + error.message };
    }
  }
};

// 获取项目详情
TOOLS.get_project_detail = {
  description: '获取指定项目的详细信息，包括成员、任务统计、里程碑',
  parameters: ['project_id', 'project_name'],
  execute: async (params, userId) => {
    try {
      let project = null;
      if (params.project_id) {
        project = await queryOne(`
          SELECT p.*, u.real_name as manager_name, d.name as department_name
          FROM projects p
          LEFT JOIN users u ON p.manager_id = u.id
          LEFT JOIN departments d ON p.department_id = d.id
          WHERE p.id = $1
        `, [params.project_id]);
      } else if (params.project_name) {
        project = await queryOne(`
          SELECT p.*, u.real_name as manager_name, d.name as department_name
          FROM projects p
          LEFT JOIN users u ON p.manager_id = u.id
          LEFT JOIN departments d ON p.department_id = d.id
          WHERE p.name ILIKE $1
          LIMIT 1
        `, [`%${params.project_name}%`]);
      }

      if (!project) return { success: false, message: '项目不存在' };

      const taskStats = await queryOne(`
        SELECT COUNT(*) as total,
               SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
               SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress
        FROM project_tasks WHERE project_id = $1
      `, [project.id]);

      const members = await query(`
        SELECT u.real_name, u.position, pm.role
        FROM project_members pm
        JOIN users u ON pm.user_id = u.id
        WHERE pm.project_id = $1
      `, [project.id]);

      return {
        success: true,
        data: { ...project, taskStats, members },
        message: `项目「${project.name}」详情`
      };
    } catch (error) {
      return { success: false, message: '获取项目详情失败: ' + error.message };
    }
  }
};

// 获取项目任务
TOOLS.get_project_tasks = {
  description: '获取指定项目的任务列表',
  parameters: ['project_id', 'status'],
  execute: async (params, userId) => {
    try {
      if (!params.project_id) return { success: false, message: '请提供项目ID' };

      let sql = `
        SELECT pt.id, pt.name, pt.status, pt.priority, pt.progress,
               pt.start_date, pt.end_date, u.real_name as assignee_name
        FROM project_tasks pt
        LEFT JOIN users u ON pt.assignee_id = u.id
        WHERE pt.project_id = $1`;
      const queryParams = [params.project_id];

      if (params.status && params.status !== 'all') {
        sql += ` AND pt.status = $2`;
        queryParams.push(params.status);
      }
      sql += ` ORDER BY pt.sort_order ASC, pt.created_at DESC LIMIT 20`;

      const tasks = await query(sql, queryParams);
      return {
        success: true,
        data: tasks,
        message: `找到 ${tasks.length} 个项目任务`
      };
    } catch (error) {
      return { success: false, message: '获取项目任务失败: ' + error.message };
    }
  }
};

// 创建项目任务
TOOLS.create_project_task = {
  description: '在项目中创建新任务',
  parameters: ['project_id', 'name', 'description', 'assignee_id', 'priority', 'start_date', 'end_date'],
  execute: async (params, userId) => {
    try {
      if (!params.project_id || !params.name) {
        return { success: false, message: '请提供项目ID和任务名称' };
      }

      const id = uuidv4();
      await run(`
        INSERT INTO project_tasks (id, project_id, name, description, assignee_id, priority, start_date, end_date, status, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9)
      `, [id, params.project_id, params.name, params.description || '', params.assignee_id || null,
        params.priority || 'medium', params.start_date || null, params.end_date || null, userId]);

      return {
        success: true,
        data: { id, name: params.name },
        message: `项目任务「${params.name}」已创建`
      };
    } catch (error) {
      return { success: false, message: '创建项目任务失败: ' + error.message };
    }
  }
};

// 获取项目里程碑
TOOLS.get_project_milestones = {
  description: '获取项目的里程碑列表',
  parameters: ['project_id'],
  execute: async (params, userId) => {
    try {
      if (!params.project_id) return { success: false, message: '请提供项目ID' };

      const milestones = await query(`
        SELECT id, name, description, due_date, actual_date, status, deliverables
        FROM project_milestones
        WHERE project_id = $1
        ORDER BY due_date ASC
      `, [params.project_id]);

      return {
        success: true,
        data: milestones,
        message: `找到 ${milestones.length} 个里程碑`
      };
    } catch (error) {
      return { success: false, message: '获取里程碑失败: ' + error.message };
    }
  }
};

// 获取项目风险
TOOLS.get_project_risks = {
  description: '获取项目的风险列表',
  parameters: ['project_id'],
  execute: async (params, userId) => {
    try {
      if (!params.project_id) return { success: false, message: '请提供项目ID' };

      const risks = await query(`
        SELECT id, name, description, category, probability, impact, status, mitigation_plan
        FROM project_risks
        WHERE project_id = $1
        ORDER BY CASE impact WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END
      `, [params.project_id]);

      return {
        success: true,
        data: risks,
        message: `找到 ${risks.length} 个风险项`
      };
    } catch (error) {
      return { success: false, message: '获取项目风险失败: ' + error.message };
    }
  }
};

// ============ 人事HR工具 (新增 4 个) ============

// 获取员工档案
TOOLS.get_employee_profile = {
  description: '获取员工的详细档案信息',
  parameters: ['user_id', 'employee_name'],
  execute: async (params, userId) => {
    try {
      let profile = null;
      if (params.user_id) {
        profile = await queryOne(`
          SELECT ep.*, u.username, u.real_name, u.email, u.phone, u.position, d.name as department_name
          FROM employee_profiles ep
          JOIN users u ON ep.user_id = u.id
          LEFT JOIN departments d ON u.department_id = d.id
          WHERE ep.user_id = $1
        `, [params.user_id]);
      } else if (params.employee_name) {
        profile = await queryOne(`
          SELECT ep.*, u.username, u.real_name, u.email, u.phone, u.position, d.name as department_name
          FROM employee_profiles ep
          JOIN users u ON ep.user_id = u.id
          LEFT JOIN departments d ON u.department_id = d.id
          WHERE u.real_name ILIKE $1
          LIMIT 1
        `, [`%${params.employee_name}%`]);
      }

      if (!profile) return { success: false, message: '未找到员工档案' };

      return {
        success: true,
        data: profile,
        message: `已获取「${profile.real_name}」的档案`
      };
    } catch (error) {
      return { success: false, message: '获取员工档案失败: ' + error.message };
    }
  }
};

// 获取考勤汇总
TOOLS.get_attendance_summary = {
  description: '获取考勤统计，支持按月份查询',
  parameters: ['user_id', 'year', 'month'],
  execute: async (params, userId) => {
    try {
      const targetUserId = params.user_id || userId;
      const year = params.year || new Date().getFullYear();
      const month = params.month || new Date().getMonth() + 1;

      const summary = await queryOne(`
        SELECT 
          COUNT(*) as total_days,
          SUM(CASE WHEN check_in_status = 'normal' THEN 1 ELSE 0 END) as normal_days,
          SUM(CASE WHEN check_in_status = 'late' THEN 1 ELSE 0 END) as late_days,
          SUM(CASE WHEN check_in_status = 'absent' THEN 1 ELSE 0 END) as absent_days,
          SUM(work_hours) as total_work_hours,
          SUM(overtime_hours) as total_overtime
        FROM attendance_records
        WHERE user_id = $1 AND EXTRACT(YEAR FROM date) = $2 AND EXTRACT(MONTH FROM date) = $3
      `, [targetUserId, year, month]);

      return {
        success: true,
        data: { year, month, ...summary },
        message: `${year}年${month}月考勤统计`
      };
    } catch (error) {
      return { success: false, message: '获取考勤汇总失败: ' + error.message };
    }
  }
};

// 获取绩效评估
TOOLS.get_performance_review = {
  description: '获取绩效考核结果',
  parameters: ['user_id', 'year', 'period'],
  execute: async (params, userId) => {
    try {
      const targetUserId = params.user_id || userId;
      const year = params.year || new Date().getFullYear();

      let sql = `
        SELECT pr.*, u.real_name as reviewer_name
        FROM performance_reviews pr
        LEFT JOIN users u ON pr.reviewer_id = u.id
        WHERE pr.user_id = $1 AND pr.year = $2`;
      const queryParams = [targetUserId, year];

      if (params.period) {
        sql += ` AND pr.period = $3`;
        queryParams.push(params.period);
      }
      sql += ` ORDER BY pr.created_at DESC LIMIT 5`;

      const reviews = await query(sql, queryParams);
      return {
        success: true,
        data: reviews,
        message: `找到 ${reviews.length} 条绩效记录`
      };
    } catch (error) {
      return { success: false, message: '获取绩效评估失败: ' + error.message };
    }
  }
};

// 获取假期余额
TOOLS.get_leave_balance = {
  description: '获取当前用户的假期余额（年假、调休等）',
  parameters: [],
  execute: async (params, userId) => {
    try {
      // 查询已批准的请假记录
      const used = await queryOne(`
        SELECT 
          SUM(CASE WHEN wr.form_data::jsonb->>'leave_type' = '年假' THEN 
              DATE(wr.form_data::jsonb->>'end_date') - DATE(wr.form_data::jsonb->>'start_date') + 1 ELSE 0 END) as annual_used,
          SUM(CASE WHEN wr.form_data::jsonb->>'leave_type' = '调休' THEN 
              DATE(wr.form_data::jsonb->>'end_date') - DATE(wr.form_data::jsonb->>'start_date') + 1 ELSE 0 END) as comp_used
        FROM workflow_requests wr
        JOIN workflow_templates wt ON wr.template_id = wt.id
        WHERE wt.type = 'leave' AND wr.applicant_id = $1 AND wr.status = 'approved'
          AND EXTRACT(YEAR FROM wr.created_at) = EXTRACT(YEAR FROM NOW())
      `, [userId]);

      // 假设年假额度为10天，调休根据加班累计
      const annualTotal = 10;
      const annualUsed = parseInt(used?.annual_used) || 0;
      const compUsed = parseInt(used?.comp_used) || 0;

      return {
        success: true,
        data: {
          annual_leave: { total: annualTotal, used: annualUsed, remaining: annualTotal - annualUsed },
          comp_leave: { used: compUsed }
        },
        message: `年假剩余 ${annualTotal - annualUsed} 天`
      };
    } catch (error) {
      return { success: false, message: '获取假期余额失败: ' + error.message };
    }
  }
};

// ============ 邮件工具 (新增 3 个) ============

// 获取收件箱邮件
TOOLS.get_inbox_emails = {
  description: '获取收件箱邮件列表',
  parameters: ['limit', 'folder'],
  execute: async (params, userId) => {
    try {
      const account = await queryOne('SELECT email FROM email_accounts WHERE user_id = $1', [userId]);
      if (!account) {
        return { success: false, message: '您尚未配置邮箱账户，请先在设置中配置' };
      }

      return {
        success: true,
        data: { configured: true, email: account.email },
        message: `邮箱已配置 (${account.email})，请使用前端界面查看邮件`
      };
    } catch (error) {
      return { success: false, message: '获取邮件失败: ' + error.message };
    }
  }
};

// 发送邮件
TOOLS.send_email = {
  description: '发送邮件（需要先配置邮箱）',
  parameters: ['to', 'subject', 'content'],
  execute: async (params, userId) => {
    try {
      if (!params.to || !params.subject) {
        return { success: false, message: '请提供收件人和主题' };
      }

      const account = await queryOne('SELECT email FROM email_accounts WHERE user_id = $1', [userId]);
      if (!account) {
        return { success: false, message: '您尚未配置邮箱账户' };
      }

      return {
        success: true,
        data: {
          prepared: true,
          to: params.to,
          subject: params.subject,
          from: account.email
        },
        message: `邮件已准备好，请确认后通过前端发送`
      };
    } catch (error) {
      return { success: false, message: '发送邮件失败: ' + error.message };
    }
  }
};

// 搜索邮件
TOOLS.search_emails = {
  description: '搜索邮件（按主题、发件人等）',
  parameters: ['keyword'],
  execute: async (params, userId) => {
    try {
      return {
        success: true,
        data: { searchable: true, keyword: params.keyword },
        message: `邮件搜索功能请通过前端界面使用，搜索关键词: ${params.keyword || '(未指定)'}`
      };
    } catch (error) {
      return { success: false, message: '搜索邮件失败: ' + error.message };
    }
  }
};

// ============ 财务工具 (新增 3 个) ============

// 获取预算执行情况
TOOLS.get_budget_status = {
  description: '获取预算执行情况',
  parameters: ['year', 'department_id'],
  execute: async (params, userId) => {
    try {
      const year = params.year || new Date().getFullYear();

      const summary = await queryOne(`
        SELECT 
          SUM(budget) as total_budget,
          SUM(actual_cost) as total_spent,
          COUNT(*) as project_count
        FROM projects
        WHERE EXTRACT(YEAR FROM start_date) = $1
      `, [year]);

      const rate = summary.total_budget > 0
        ? Math.round((summary.total_spent / summary.total_budget) * 100)
        : 0;

      return {
        success: true,
        data: {
          year,
          total_budget: parseFloat(summary.total_budget) || 0,
          total_spent: parseFloat(summary.total_spent) || 0,
          execution_rate: rate,
          remaining: (parseFloat(summary.total_budget) || 0) - (parseFloat(summary.total_spent) || 0)
        },
        message: `${year}年预算执行率 ${rate}%`
      };
    } catch (error) {
      return { success: false, message: '获取预算状态失败: ' + error.message };
    }
  }
};

// 获取报销记录
TOOLS.get_expense_records = {
  description: '获取报销记录',
  parameters: ['status', 'limit'],
  execute: async (params, userId) => {
    try {
      let sql = `
        SELECT wr.id, wr.title, wr.status, wr.form_data, wr.created_at
        FROM workflow_requests wr
        JOIN workflow_templates wt ON wr.template_id = wt.id
        WHERE wt.type = 'expense' AND wr.applicant_id = $1`;
      const queryParams = [userId];

      if (params.status && params.status !== 'all') {
        sql += ` AND wr.status = $2`;
        queryParams.push(params.status);
      }
      sql += ` ORDER BY wr.created_at DESC LIMIT ${parseInt(params.limit) || 10}`;

      const records = await query(sql, queryParams);
      return {
        success: true,
        data: records.map(r => ({
          ...r,
          form_data: typeof r.form_data === 'string' ? JSON.parse(r.form_data) : r.form_data
        })),
        message: `找到 ${records.length} 条报销记录`
      };
    } catch (error) {
      return { success: false, message: '获取报销记录失败: ' + error.message };
    }
  }
};

// 提交报销申请
TOOLS.submit_expense = {
  description: '提交报销申请',
  parameters: ['expense_type', 'amount', 'description'],
  execute: async (params, userId) => {
    try {
      if (!params.amount || !params.expense_type) {
        return { success: false, message: '请提供报销类型和金额' };
      }

      const template = await queryOne("SELECT id FROM workflow_templates WHERE type = 'expense' LIMIT 1");
      if (!template) {
        return { success: false, message: '报销审批流程未配置' };
      }

      const id = uuidv4();
      const formData = JSON.stringify({
        expense_type: params.expense_type,
        amount: params.amount,
        description: params.description || ''
      });

      await run(`
        INSERT INTO workflow_requests (id, template_id, applicant_id, title, form_data, status)
        VALUES ($1, $2, $3, $4, $5, 'pending')
      `, [id, template.id, userId, `报销申请-${params.expense_type}`, formData]);

      return {
        success: true,
        data: { id, amount: params.amount },
        message: `报销申请已提交，金额: ¥${params.amount}`
      };
    } catch (error) {
      return { success: false, message: '提交报销申请失败: ' + error.message };
    }
  }
};

// ============ 招聘管理工具 (新增 3 个) ============

// 获取招聘职位
TOOLS.get_job_openings = {
  description: '获取正在招聘的职位列表',
  parameters: ['department', 'status'],
  execute: async (params, userId) => {
    try {
      let sql = `
        SELECT jp.*, d.name as department_name, u.real_name as recruiter_name
        FROM job_positions jp
        LEFT JOIN departments d ON jp.department_id = d.id
        LEFT JOIN users u ON jp.recruiter_id = u.id
        WHERE 1=1`;
      const queryParams = [];
      let paramIndex = 1;

      if (params.status && params.status !== 'all') {
        sql += ` AND jp.status = $${paramIndex++}`;
        queryParams.push(params.status);
      } else {
        sql += ` AND jp.status = 'open'`;
      }
      sql += ` ORDER BY jp.created_at DESC LIMIT 20`;

      const positions = await query(sql, queryParams);
      return {
        success: true,
        data: positions,
        message: `找到 ${positions.length} 个招聘职位`
      };
    } catch (error) {
      // 表可能不存在
      return { success: true, data: [], message: '招聘模块暂未启用' };
    }
  }
};

// 获取候选人列表
TOOLS.get_candidates = {
  description: '获取候选人/简历列表',
  parameters: ['position_id', 'status'],
  execute: async (params, userId) => {
    try {
      let sql = `
        SELECT c.*, jp.title as position_title
        FROM candidates c
        LEFT JOIN job_positions jp ON c.position_id = jp.id
        WHERE 1=1`;
      const queryParams = [];
      let paramIndex = 1;

      if (params.position_id) {
        sql += ` AND c.position_id = $${paramIndex++}`;
        queryParams.push(params.position_id);
      }
      if (params.status) {
        sql += ` AND c.status = $${paramIndex++}`;
        queryParams.push(params.status);
      }
      sql += ` ORDER BY c.created_at DESC LIMIT 20`;

      const candidates = await query(sql, queryParams);
      return {
        success: true,
        data: candidates,
        message: `找到 ${candidates.length} 位候选人`
      };
    } catch (error) {
      return { success: true, data: [], message: '招聘模块暂未启用' };
    }
  }
};

// 获取面试安排
TOOLS.get_interview_schedule = {
  description: '获取面试安排',
  parameters: ['date', 'status'],
  execute: async (params, userId) => {
    try {
      let sql = `
        SELECT i.*, c.name as candidate_name, jp.title as position_title, u.real_name as interviewer_name
        FROM interviews i
        LEFT JOIN candidates c ON i.candidate_id = c.id
        LEFT JOIN job_positions jp ON i.position_id = jp.id
        LEFT JOIN users u ON i.interviewer_id = u.id
        WHERE (i.interviewer_id = $1 OR i.created_by = $1)`;
      const queryParams = [userId];
      let paramIndex = 2;

      if (params.date) {
        sql += ` AND DATE(i.interview_time) = $${paramIndex++}`;
        queryParams.push(params.date);
      }
      sql += ` ORDER BY i.interview_time ASC LIMIT 20`;

      const interviews = await query(sql, queryParams);
      return {
        success: true,
        data: interviews,
        message: `找到 ${interviews.length} 场面试`
      };
    } catch (error) {
      return { success: true, data: [], message: '招聘模块暂未启用' };
    }
  }
};

// ============ 党建管理工具 (新增 3 个) ============

// 获取党员列表
TOOLS.get_party_members = {
  description: '获取党员列表',
  parameters: ['branch', 'member_type'],
  execute: async (params, userId) => {
    try {
      let sql = `
        SELECT pm.*, u.real_name, u.position, d.name as department_name
        FROM party_members pm
        JOIN users u ON pm.user_id = u.id
        LEFT JOIN departments d ON u.department_id = d.id
        WHERE pm.status = 'active'`;
      const queryParams = [];
      let paramIndex = 1;

      if (params.branch) {
        sql += ` AND pm.party_branch ILIKE $${paramIndex++}`;
        queryParams.push(`%${params.branch}%`);
      }
      if (params.member_type) {
        sql += ` AND pm.member_type = $${paramIndex++}`;
        queryParams.push(params.member_type);
      }
      sql += ` ORDER BY pm.join_date ASC LIMIT 50`;

      const members = await query(sql, queryParams);
      return {
        success: true,
        data: members,
        message: `找到 ${members.length} 位党员`
      };
    } catch (error) {
      return { success: true, data: [], message: '党建模块暂未启用或无数据' };
    }
  }
};

// 获取党费缴纳情况
TOOLS.get_party_dues = {
  description: '获取党费缴纳记录',
  parameters: ['year', 'user_id'],
  execute: async (params, userId) => {
    try {
      const year = params.year || new Date().getFullYear();
      const targetUserId = params.user_id || userId;

      const member = await queryOne(`
        SELECT pm.id FROM party_members pm WHERE pm.user_id = $1
      `, [targetUserId]);

      if (!member) {
        return { success: false, message: '非党员或无党员档案' };
      }

      const dues = await query(`
        SELECT year, month, amount, status, paid_at
        FROM party_dues
        WHERE member_id = $1 AND year = $2
        ORDER BY month ASC
      `, [member.id, year]);

      const totalPaid = dues.filter(d => d.status === 'paid').reduce((sum, d) => sum + parseFloat(d.amount || 0), 0);

      return {
        success: true,
        data: { year, records: dues, total_paid: totalPaid },
        message: `${year}年已缴纳党费 ¥${totalPaid}`
      };
    } catch (error) {
      return { success: true, data: [], message: '党建模块暂未启用' };
    }
  }
};

// 获取党建活动
TOOLS.get_party_activities = {
  description: '获取党建活动列表',
  parameters: ['type', 'limit'],
  execute: async (params, userId) => {
    try {
      let sql = `
        SELECT pa.*, u.real_name as organizer_name
        FROM party_activities pa
        LEFT JOIN users u ON pa.organizer_id = u.id
        WHERE 1=1`;
      const queryParams = [];
      let paramIndex = 1;

      if (params.type) {
        sql += ` AND pa.type = $${paramIndex++}`;
        queryParams.push(params.type);
      }
      sql += ` ORDER BY pa.activity_date DESC LIMIT ${parseInt(params.limit) || 10}`;

      const activities = await query(sql, queryParams);
      return {
        success: true,
        data: activities,
        message: `找到 ${activities.length} 个党建活动`
      };
    } catch (error) {
      return { success: true, data: [], message: '党建模块暂未启用' };
    }
  }
};

// ============ 深度融合工具 (新增 12 个) ============

// 设备借用
TOOLS.borrow_equipment = {
  description: '申请借用设备',
  parameters: ['equipment_id', 'purpose', 'expected_return_date'],
  execute: async (params, userId) => {
    try {
      if (!params.equipment_id) {
        return { success: false, message: '请提供设备ID' };
      }

      const equipment = await queryOne('SELECT id, name, status FROM equipments WHERE id = $1', [params.equipment_id]);
      if (!equipment) return { success: false, message: '设备不存在' };
      if (equipment.status !== 'normal') {
        return { success: false, message: `设备当前状态为「${equipment.status}」，无法借用` };
      }

      const id = uuidv4();
      await run(`
        INSERT INTO equipment_borrow (id, equipment_id, borrower_id, borrow_date, expected_return_date, purpose, status)
        VALUES ($1, $2, $3, NOW(), $4, $5, 'borrowed')
      `, [id, params.equipment_id, userId, params.expected_return_date || null, params.purpose || '']);

      await run("UPDATE equipments SET status = 'borrowed' WHERE id = $1", [params.equipment_id]);

      return {
        success: true,
        data: { id, equipment_name: equipment.name },
        message: `设备「${equipment.name}」借用成功`
      };
    } catch (error) {
      return { success: false, message: '借用设备失败: ' + error.message };
    }
  }
};

// 设备归还
TOOLS.return_equipment = {
  description: '归还借用的设备',
  parameters: ['equipment_id', 'return_condition', 'remarks'],
  execute: async (params, userId) => {
    try {
      if (!params.equipment_id) {
        return { success: false, message: '请提供设备ID' };
      }

      const borrow = await queryOne(`
        SELECT eb.id, e.name FROM equipment_borrow eb
        JOIN equipments e ON eb.equipment_id = e.id
        WHERE eb.equipment_id = $1 AND eb.borrower_id = $2 AND eb.status = 'borrowed'
      `, [params.equipment_id, userId]);

      if (!borrow) return { success: false, message: '未找到您的借用记录' };

      await run(`
        UPDATE equipment_borrow SET status = 'returned', actual_return_date = NOW(),
               return_condition = $1, remarks = $2, updated_at = NOW()
        WHERE id = $3
      `, [params.return_condition || 'normal', params.remarks || '', borrow.id]);

      await run("UPDATE equipments SET status = 'normal' WHERE id = $1", [params.equipment_id]);

      return {
        success: true,
        data: { equipment_name: borrow.name },
        message: `设备「${borrow.name}」已归还`
      };
    } catch (error) {
      return { success: false, message: '归还设备失败: ' + error.message };
    }
  }
};

// 更新日程
TOOLS.update_schedule = {
  description: '更新/修改日程安排',
  parameters: ['schedule_id', 'title', 'start_time', 'end_time', 'description', 'location'],
  execute: async (params, userId) => {
    try {
      if (!params.schedule_id) return { success: false, message: '请提供日程ID' };

      const schedule = await queryOne('SELECT id, title FROM schedules WHERE id = $1 AND creator_id = $2', [params.schedule_id, userId]);
      if (!schedule) return { success: false, message: '日程不存在或无权限修改' };

      const updates = [];
      const values = [];
      let idx = 1;

      if (params.title) { updates.push(`title = $${idx++}`); values.push(params.title); }
      if (params.start_time) { updates.push(`start_time = $${idx++}`); values.push(params.start_time); }
      if (params.end_time) { updates.push(`end_time = $${idx++}`); values.push(params.end_time); }
      if (params.description !== undefined) { updates.push(`description = $${idx++}`); values.push(params.description); }
      if (params.location !== undefined) { updates.push(`location = $${idx++}`); values.push(params.location); }

      if (updates.length === 0) return { success: false, message: '请提供要更新的字段' };

      values.push(params.schedule_id);
      await run(`UPDATE schedules SET ${updates.join(', ')} WHERE id = $${idx}`, values);

      return {
        success: true,
        data: { id: params.schedule_id },
        message: `日程「${params.title || schedule.title}」已更新`
      };
    } catch (error) {
      return { success: false, message: '更新日程失败: ' + error.message };
    }
  }
};

// 删除日程
TOOLS.delete_schedule = {
  description: '删除日程安排',
  parameters: ['schedule_id'],
  execute: async (params, userId) => {
    try {
      if (!params.schedule_id) return { success: false, message: '请提供日程ID' };

      const schedule = await queryOne('SELECT id, title FROM schedules WHERE id = $1 AND creator_id = $2', [params.schedule_id, userId]);
      if (!schedule) return { success: false, message: '日程不存在或无权限删除' };

      await run('DELETE FROM schedule_participants WHERE schedule_id = $1', [params.schedule_id]);
      await run('DELETE FROM schedules WHERE id = $1', [params.schedule_id]);

      return {
        success: true,
        data: { id: params.schedule_id },
        message: `日程「${schedule.title}」已删除`
      };
    } catch (error) {
      return { success: false, message: '删除日程失败: ' + error.message };
    }
  }
};

// 请假申请
TOOLS.apply_leave = {
  description: '提交请假申请',
  parameters: ['leave_type', 'start_date', 'end_date', 'reason'],
  execute: async (params, userId) => {
    try {
      if (!params.leave_type || !params.start_date || !params.end_date) {
        return { success: false, message: '请提供请假类型、开始和结束日期' };
      }

      const template = await queryOne("SELECT id FROM workflow_templates WHERE type = 'leave' LIMIT 1");
      if (!template) return { success: false, message: '请假审批流程未配置' };

      const id = uuidv4();
      const formData = JSON.stringify({
        leave_type: params.leave_type,
        start_date: params.start_date,
        end_date: params.end_date,
        reason: params.reason || ''
      });

      await run(`
        INSERT INTO workflow_requests (id, template_id, applicant_id, title, form_data, status)
        VALUES ($1, $2, $3, $4, $5, 'pending')
      `, [id, template.id, userId, `请假申请-${params.leave_type}`, formData]);

      return {
        success: true,
        data: { id, leave_type: params.leave_type },
        message: `请假申请已提交: ${params.leave_type} (${params.start_date} 至 ${params.end_date})`
      };
    } catch (error) {
      return { success: false, message: '提交请假申请失败: ' + error.message };
    }
  }
};

// 创建项目
TOOLS.create_project = {
  description: '创建新项目',
  parameters: ['name', 'description', 'start_date', 'end_date', 'priority', 'budget'],
  execute: async (params, userId) => {
    try {
      if (!params.name) return { success: false, message: '请提供项目名称' };

      const id = uuidv4();
      const code = 'PRJ-' + Date.now().toString(36).toUpperCase();

      await run(`
        INSERT INTO projects (id, code, name, description, start_date, end_date, priority, budget, status, manager_id, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planning', $9, $9)
      `, [id, code, params.name, params.description || '', params.start_date || null, params.end_date || null,
        params.priority || 'medium', params.budget || 0, userId]);

      // 添加创建者为项目经理
      await run(`
        INSERT INTO project_members (id, project_id, user_id, role) VALUES ($1, $2, $3, 'manager')
      `, [uuidv4(), id, userId]);

      return {
        success: true,
        data: { id, code, name: params.name },
        message: `项目「${params.name}」创建成功，编号: ${code}`
      };
    } catch (error) {
      return { success: false, message: '创建项目失败: ' + error.message };
    }
  }
};

// 更新项目
TOOLS.update_project = {
  description: '更新项目信息',
  parameters: ['project_id', 'name', 'description', 'status', 'progress', 'end_date'],
  execute: async (params, userId) => {
    try {
      if (!params.project_id) return { success: false, message: '请提供项目ID' };

      const project = await queryOne('SELECT id, name FROM projects WHERE id = $1', [params.project_id]);
      if (!project) return { success: false, message: '项目不存在' };

      const updates = [];
      const values = [];
      let idx = 1;

      if (params.name) { updates.push(`name = $${idx++}`); values.push(params.name); }
      if (params.description !== undefined) { updates.push(`description = $${idx++}`); values.push(params.description); }
      if (params.status) { updates.push(`status = $${idx++}`); values.push(params.status); }
      if (params.progress !== undefined) { updates.push(`progress = $${idx++}`); values.push(params.progress); }
      if (params.end_date) { updates.push(`end_date = $${idx++}`); values.push(params.end_date); }

      if (updates.length === 0) return { success: false, message: '请提供要更新的字段' };

      updates.push(`updated_at = NOW()`);
      values.push(params.project_id);
      await run(`UPDATE projects SET ${updates.join(', ')} WHERE id = $${idx}`, values);

      return {
        success: true,
        data: { id: params.project_id },
        message: `项目「${params.name || project.name}」已更新`
      };
    } catch (error) {
      return { success: false, message: '更新项目失败: ' + error.message };
    }
  }
};

// 发起审批申请
TOOLS.submit_workflow = {
  description: '发起新的审批申请（请假、报销等）',
  parameters: ['workflow_type', 'title', 'form_data'],
  execute: async (params, userId) => {
    try {
      if (!params.workflow_type) return { success: false, message: '请指定审批类型' };

      const template = await queryOne('SELECT id, name FROM workflow_templates WHERE type = $1 LIMIT 1', [params.workflow_type]);
      if (!template) return { success: false, message: `审批类型「${params.workflow_type}」未配置` };

      const id = uuidv4();
      await run(`
        INSERT INTO workflow_requests (id, template_id, applicant_id, title, form_data, status)
        VALUES ($1, $2, $3, $4, $5, 'pending')
      `, [id, template.id, userId, params.title || template.name, JSON.stringify(params.form_data || {})]);

      return {
        success: true,
        data: { id, workflow_type: params.workflow_type },
        message: `审批申请「${params.title || template.name}」已提交`
      };
    } catch (error) {
      return { success: false, message: '发起审批失败: ' + error.message };
    }
  }
};

// 创建公告
TOOLS.create_announcement = {
  description: '发布新公告',
  parameters: ['title', 'content', 'type', 'priority', 'is_top'],
  execute: async (params, userId) => {
    try {
      if (!params.title || !params.content) {
        return { success: false, message: '请提供公告标题和内容' };
      }

      const id = uuidv4();
      await run(`
        INSERT INTO announcements (id, title, content, type, priority, is_top, author_id, status)
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'published')
      `, [id, params.title, params.content, params.type || 'notice',
        params.priority || 'normal', params.is_top ? 1 : 0, userId]);

      return {
        success: true,
        data: { id, title: params.title },
        message: `公告「${params.title}」已发布`
      };
    } catch (error) {
      return { success: false, message: '发布公告失败: ' + error.message };
    }
  }
};

// 删除公告
TOOLS.delete_announcement = {
  description: '删除公告',
  parameters: ['announcement_id'],
  execute: async (params, userId) => {
    try {
      if (!params.announcement_id) return { success: false, message: '请提供公告ID' };

      const ann = await queryOne('SELECT id, title, author_id FROM announcements WHERE id = $1', [params.announcement_id]);
      if (!ann) return { success: false, message: '公告不存在' };

      await run('DELETE FROM announcement_reads WHERE announcement_id = $1', [params.announcement_id]);
      await run('DELETE FROM announcements WHERE id = $1', [params.announcement_id]);

      return {
        success: true,
        data: { id: params.announcement_id },
        message: `公告「${ann.title}」已删除`
      };
    } catch (error) {
      return { success: false, message: '删除公告失败: ' + error.message };
    }
  }
};

// ============ 核心 RAG 工具 ============

// 搜索文档 (RAG)
TOOLS.search_documents = {
  description: '搜索知识库文档 (RAG)',
  parameters: ['query'],
  execute: async (params, userId) => {
    try {
      if (!params.query) return { success: false, message: '请提供搜索关键词' };

      console.log(`🔍 RAG Search: "${params.query}"`);

      // 使用混合搜索 (Vector + Keyword)
      const results = await rag.hybridSearch(params.query, 5);

      if (!results || results.length === 0) {
        return { success: true, data: [], message: '未找到相关文档' };
      }

      // 格式化返回结果
      const formatted = results.map(r => ({
        id: r.doc_id,
        title: r.title,
        content: r.chunk_text, // RAG uses chunk text
        score: r.score
      }));

      return {
        success: true,
        data: formatted,
        message: `找到 ${formatted.length} 篇相关文档`
      };
    } catch (error) {
      console.error('RAG Search Error:', error);
      return { success: false, message: '搜索失败: ' + error.message };
    }
  }
};

// 删除任务
TOOLS.delete_task = {
  description: '删除任务（需要权限）',
  parameters: ['task_id'],
  execute: async (params, userId) => {
    try {
      if (!params.task_id) return { success: false, message: '请提供任务ID' };

      const task = await queryOne('SELECT id, title, creator_id FROM tasks WHERE id = $1', [params.task_id]);
      if (!task) return { success: false, message: '任务不存在' };
      if (task.creator_id !== userId) {
        return { success: false, message: '只有任务创建者才能删除' };
      }

      await run('DELETE FROM task_comments WHERE task_id = $1', [params.task_id]);
      await run('DELETE FROM task_attachments WHERE task_id = $1', [params.task_id]);
      await run('DELETE FROM task_logs WHERE task_id = $1', [params.task_id]);
      await run('DELETE FROM tasks WHERE id = $1', [params.task_id]);

      return {
        success: true,
        data: { id: params.task_id },
        message: `任务「${task.title}」已删除`
      };
    } catch (error) {
      return { success: false, message: '删除任务失败: ' + error.message };
    }
  }
};

// 收藏文档
TOOLS.favorite_document = {
  description: '收藏/取消收藏文档',
  parameters: ['doc_id', 'action'],
  execute: async (params, userId) => {
    try {
      if (!params.doc_id) return { success: false, message: '请提供文档ID' };

      const doc = await queryOne('SELECT id, title FROM documents WHERE id = $1', [params.doc_id]);
      if (!doc) return { success: false, message: '文档不存在' };

      const existing = await queryOne('SELECT id FROM favorites WHERE user_id = $1 AND document_id = $2', [userId, params.doc_id]);

      if (params.action === 'remove' || (existing && params.action !== 'add')) {
        if (existing) {
          await run('DELETE FROM favorites WHERE id = $1', [existing.id]);
          return { success: true, data: { favorited: false }, message: `已取消收藏「${doc.title}」` };
        }
        return { success: true, data: { favorited: false }, message: '文档未在收藏列表中' };
      } else {
        if (!existing) {
          await run('INSERT INTO favorites (id, user_id, document_id) VALUES ($1, $2, $3)', [uuidv4(), userId, params.doc_id]);
        }
        return { success: true, data: { favorited: true }, message: `已收藏「${doc.title}」` };
      }
    } catch (error) {
      return { success: false, message: '收藏操作失败: ' + error.message };
    }
  }
};

// 【Data Analyst】获取数据库Schema
TOOLS.database_schema = {
  description: '获取数据库表结构及行数统计',
  parameters: [],
  execute: async (params, userId) => {
    try {
      // 1. Get Columns
      const sql = `
        SELECT table_name, column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        ORDER BY table_name, ordinal_position;
      `;
      const rows = await query(sql);

      const schema = {};
      const tables = new Set();

      rows.forEach(row => {
        if (!schema[row.table_name]) {
          schema[row.table_name] = { columns: [], count: 0 };
          tables.add(row.table_name);
        }
        schema[row.table_name].columns.push(`${row.column_name}(${row.data_type})`);
      });

      // 2. Get Row Counts (Parallel)
      const tableNames = Array.from(tables);
      await Promise.all(tableNames.map(async (table) => {
        try {
          const res = await queryOne(`SELECT COUNT(*) as c FROM "${table}"`);
          schema[table].count = parseInt(res.c || 0);
        } catch (e) {
          schema[table].count = -1; // Error or permission issue
        }
      }));

      // 3. Build Summary
      let summary = "Current Database Schema & Stats:\n";
      for (const [table, info] of Object.entries(schema)) {
        summary += `- ${table} [${info.count} rows]: ${info.columns.slice(0, 5).join(', ')}... \n`;
      }
      return { success: true, data: schema, message: summary };
    } catch (error) {
      return { success: false, message: 'Schema fetch failed: ' + error.message };
    }
  }
};

// ============ 多智能体协同工具 (Phase 7) ============

// 【Data Analyst】SQL查询
TOOLS.run_sql_query = {
  description: '执行只读 SQL 查询',
  parameters: ['sql', 'purpose'],
  execute: async (params, userId) => {
    try {
      const { sql } = params;
      const lowerSql = sql.trim().toLowerCase();

      // [Safety P1] 禁止非查询语句
      const forbidden = ['insert', 'update', 'delete', 'drop', 'alter', 'truncate', 'create', 'grant', 'revoke', 'execute', 'procedure'];
      if (forbidden.some(word => lowerSql.startsWith(word) || lowerSql.includes(` ${word} `))) {
        return { success: false, message: '安全警告：只允许执行 SELECT 查询语句。禁止修改数据库结构或数据。' };
      }

      // [Optim P1] 强制追加 LIMIT
      let finalSql = sql;
      if (!lowerSql.includes('limit')) {
        finalSql += ' LIMIT 100'; // Expanded from 20 to 100
      } else {
        // Simple regex to check if limit is too high? skipping for now
      }

      // [Safety P1] 超时熔断 (3000ms)
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('SQL execution timed out (3000ms limit)')), 3000);
      });

      const dbPromise = query(finalSql);

      const result = await Promise.race([dbPromise, timeoutPromise]);

      return {
        success: true,
        data: result,
        message: `查询成功，返回 ${result.length} 行数据。`
      };
    } catch (error) {
      return { success: false, message: 'SQL执行出错: ' + error.message };
    }
  }
};

// 【System Engineer】代码搜索
TOOLS.grep_search = {
  description: '在代码库中搜索字符串',
  parameters: ['pattern', 'path'],
  execute: async (params, userId) => {
    try {
      const { pattern, path: searchPath = '.', include = '*.js' } = params;
      const ROOT_DIR = path.resolve(__dirname, '../../'); // f:/OA by default

      const results = [];
      const searchDir = path.resolve(ROOT_DIR, searchPath.startsWith('/') ? searchPath.slice(1) : searchPath);

      if (!searchDir.startsWith(ROOT_DIR)) {
        return { success: false, message: 'Access Denied: Path outside project root.' };
      }

      if (!fs.existsSync(searchDir)) return { success: false, message: '目录不存在' };

      const walk = (dir) => {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const filePath = path.join(dir, file);
          const stat = fs.statSync(filePath);

          if (stat.isDirectory()) {
            if (file !== 'node_modules' && file !== '.git' && file !== 'dist') {
              walk(filePath);
            }
          } else {
            if (include && !file.endsWith(include.replace('*', ''))) continue;

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');

            lines.forEach((line, index) => {
              if (line.includes(pattern)) {
                results.push({
                  file: path.relative(ROOT_DIR, filePath),
                  line: index + 1,
                  content: line.trim().substring(0, 100)
                });
              }
            });
          }
        }
      };

      walk(searchDir);

      return {
        success: true,
        data: results.slice(0, 50),
        message: `找到 ${results.length} 处匹配 (显示前 50 条)`
      };
    } catch (error) {
      return { success: false, message: '搜索失败: ' + error.message };
    }
  }
};

// 【Data Analyst】数据可视化
TOOLS.visualize_data = {
  description: '生成图表配置',
  parameters: ['title', 'type', 'data'],
  execute: async (params, userId) => {
    return {
      success: true,
      visualize: true,
      config: {
        title: params.title,
        type: params.type,
        data: typeof params.data === 'string' ? JSON.parse(params.data) : params.data,
        xAxis: params.xAxis ? (typeof params.xAxis === 'string' ? JSON.parse(params.xAxis) : params.xAxis) : null
      },
      message: `已生成 ${params.type} 图表: ${params.title}`
    };
  }
};



// ============ 多智能体协同工具 (Phase 7) ============



// 【System Engineer】代码搜索
TOOLS.grep_search = {
  description: '在代码库中搜索字符串',
  parameters: ['pattern', 'path'],
  execute: async (params, userId) => {
    try {
      const { pattern, path: searchPath = '.', include = '*.js' } = params;
      const ROOT_DIR = path.resolve(__dirname, '../../'); // f:/OA by default

      const results = [];
      const searchDir = path.resolve(ROOT_DIR, searchPath.startsWith('/') ? searchPath.slice(1) : searchPath);

      if (!searchDir.startsWith(ROOT_DIR)) {
        return { success: false, message: 'Access Denied: Path outside project root.' };
      }

      if (!fs.existsSync(searchDir)) return { success: false, message: '目录不存在' };

      const walk = (dir) => {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const filePath = path.join(dir, file);
          const stat = fs.statSync(filePath);

          if (stat.isDirectory()) {
            if (file !== 'node_modules' && file !== '.git' && file !== 'dist') {
              walk(filePath);
            }
          } else {
            if (include && !file.endsWith(include.replace('*', ''))) continue;

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');

            lines.forEach((line, index) => {
              if (line.includes(pattern)) {
                results.push({
                  file: path.relative(ROOT_DIR, filePath),
                  line: index + 1,
                  content: line.trim().substring(0, 100)
                });
              }
            });
          }
        }
      };

      walk(searchDir);

      return {
        success: true,
        data: results.slice(0, 50),
        message: `找到 ${results.length} 处匹配 (显示前 50 条)`
      };
    } catch (error) {
      return { success: false, message: '搜索失败: ' + error.message };
    }
  }
};

// 【Data Analyst】数据可视化
TOOLS.visualize_data = {
  description: '生成图表配置',
  parameters: ['title', 'type', 'data'],
  execute: async (params, userId) => {
    return {
      success: true,
      visualize: true,
      config: {
        title: params.title,
        type: params.type,
        data: typeof params.data === 'string' ? JSON.parse(params.data) : params.data,
        xAxis: params.xAxis ? (typeof params.xAxis === 'string' ? JSON.parse(params.xAxis) : params.xAxis) : null
      },
      message: `已生成 ${params.type} 图表: ${params.title}`
    };
  }
};



// 【生活助理】天气查询
TOOLS.get_weather = {
  description: '获取指定城市的天气信息',
  parameters: ['city'],
  execute: async (params, userId) => {
    try {
      const { city } = params;
      if (!city) return { success: false, message: '请指定城市名称' };

      // 模拟天气数据 (生产环境应接入高德/百度天气API)
      const weathers = ['晴', '多云', '阴', '小雨', '中雨', '大雨', '雪'];
      const randomWeather = weathers[Math.floor(Math.random() * weathers.length)];
      const randomTemp = Math.floor(Math.random() * 20) + 5; // 5-25度
      const humidity = Math.floor(Math.random() * 40) + 40; // 40-80%
      const highTemp = randomTemp + Math.floor(Math.random() * 8) + 3;

      // 根据天气给出建议
      let tips = '';
      if (randomWeather.includes('雨') || randomWeather === '雪') {
        tips = '记得带伞，注意保暖！';
      } else if (randomWeather === '晴') {
        tips = '阳光明媚，适合外出活动。';
      } else {
        tips = '天气适宜，祝您心情愉快！';
      }

      // 返回格式化的摘要，而不是原始数据（避免 AI 显示 JSON）
      const summary = `${city}今天天气${randomWeather}，气温${randomTemp}℃~${highTemp}℃，湿度${humidity}%，东南风2-3级。${tips}`;

      return {
        success: true,
        summary: summary, // AI 应该使用这个摘要来回复用户
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取天气失败: ' + error.message };
    }
  }
};

// ============ HR_SPECIALIST 工具 ============

// 【HR】员工档案查询
TOOLS.get_employee_profile = {
  description: '获取员工档案信息，包括基本信息、入职时间、部门等',
  parameters: ['employee_id', 'name'],
  execute: async (params, userId) => {
    try {
      const { employee_id, name } = params;

      let sql = `
        SELECT u.id, u.username, u.real_name, u.email, u.phone, u.avatar,
               u.created_at as join_date, u.status,
               d.name as department_name, p.name as position_name
        FROM users u
        LEFT JOIN departments d ON u.department_id = d.id
        LEFT JOIN positions p ON u.position_id = p.id
        WHERE 1=1
      `;
      const whereParams = [];

      if (employee_id) {
        whereParams.push(employee_id);
        sql += ` AND u.id = $${whereParams.length}`;
      } else if (name) {
        whereParams.push(`%${name}%`);
        sql += ` AND (u.real_name LIKE $${whereParams.length} OR u.username LIKE $${whereParams.length})`;
      } else {
        return { success: false, message: '请提供员工ID或姓名' };
      }

      const result = await query(sql, whereParams);

      if (result.length === 0) {
        return { success: false, message: '未找到该员工' };
      }

      return {
        success: true,
        summary: `员工 ${result[0].real_name} 的档案信息`,
        data: result[0],
        message: `已获取 ${result[0].real_name} 的档案`
      };
    } catch (error) {
      return { success: false, message: '获取员工档案失败: ' + error.message };
    }
  }
};

// 【HR】考勤统计
TOOLS.get_attendance_summary = {
  description: '获取员工考勤统计，包括出勤天数、迟到、早退、请假等',
  parameters: ['employee_id', 'month'],
  execute: async (params, userId) => {
    try {
      const { employee_id, month } = params;
      const targetMonth = month || new Date().toISOString().slice(0, 7); // YYYY-MM

      // 模拟考勤数据（生产环境应从 attendance_records 表查询）
      const mockData = {
        employee_id: employee_id || userId,
        month: targetMonth,
        work_days: 22,
        present_days: 20,
        late_count: 2,
        early_leave_count: 1,
        absent_count: 0,
        leave_days: 2,
        overtime_hours: 8.5
      };

      const summary = `${targetMonth} 考勤: 出勤${mockData.present_days}天，迟到${mockData.late_count}次，请假${mockData.leave_days}天`;

      return {
        success: true,
        summary: summary,
        data: mockData,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取考勤统计失败: ' + error.message };
    }
  }
};

// 【HR】绩效评审
TOOLS.get_performance_review = {
  description: '获取员工绩效评审信息',
  parameters: ['employee_id', 'year'],
  execute: async (params, userId) => {
    try {
      const { employee_id, year } = params;
      const targetYear = year || new Date().getFullYear();

      // 模拟绩效数据
      const mockData = {
        employee_id: employee_id || userId,
        year: targetYear,
        quarter_scores: [
          { quarter: 'Q1', score: 85, level: 'A' },
          { quarter: 'Q2', score: 88, level: 'A' },
          { quarter: 'Q3', score: 82, level: 'B+' },
          { quarter: 'Q4', score: 90, level: 'A+' }
        ],
        annual_score: 86.25,
        annual_level: 'A',
        comments: '工作认真负责，团队协作能力强'
      };

      const summary = `${targetYear}年度绩效: 综合评分${mockData.annual_score}分，等级${mockData.annual_level}`;

      return {
        success: true,
        summary: summary,
        data: mockData,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取绩效评审失败: ' + error.message };
    }
  }
};

// 【HR】假期余额
TOOLS.get_leave_balance = {
  description: '获取员工假期余额，包括年假、病假、事假等',
  parameters: ['employee_id'],
  execute: async (params, userId) => {
    try {
      const { employee_id } = params;

      // 模拟假期数据
      const mockData = {
        employee_id: employee_id || userId,
        annual_leave: { total: 10, used: 3, remaining: 7 },
        sick_leave: { total: 15, used: 2, remaining: 13 },
        personal_leave: { total: 5, used: 1, remaining: 4 },
        marriage_leave: { total: 10, used: 0, remaining: 10 },
        maternity_leave: { total: 0, used: 0, remaining: 0 }
      };

      const summary = `假期余额: 年假${mockData.annual_leave.remaining}天，病假${mockData.sick_leave.remaining}天，事假${mockData.personal_leave.remaining}天`;

      return {
        success: true,
        summary: summary,
        data: mockData,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取假期余额失败: ' + error.message };
    }
  }
};

// 【HR】招聘职位
TOOLS.get_job_openings = {
  description: '获取当前开放的招聘职位列表',
  parameters: ['department', 'status'],
  execute: async (params, userId) => {
    try {
      const { department, status } = params;

      // 模拟招聘数据
      const mockJobs = [
        { id: 1, title: '前端开发工程师', department: '技术部', status: 'open', applicants: 12 },
        { id: 2, title: '产品经理', department: '产品部', status: 'open', applicants: 8 },
        { id: 3, title: '数据分析师', department: '数据中心', status: 'open', applicants: 15 },
        { id: 4, title: '行政助理', department: '行政部', status: 'closed', applicants: 20 }
      ];

      let filtered = mockJobs;
      if (department) {
        filtered = filtered.filter(j => j.department.includes(department));
      }
      if (status) {
        filtered = filtered.filter(j => j.status === status);
      }

      const openCount = filtered.filter(j => j.status === 'open').length;
      const summary = `当前开放${openCount}个招聘职位`;

      return {
        success: true,
        summary: summary,
        data: filtered,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取招聘职位失败: ' + error.message };
    }
  }
};

// 【HR】候选人查询
TOOLS.get_candidates = {
  description: '获取招聘候选人列表',
  parameters: ['job_id', 'status'],
  execute: async (params, userId) => {
    try {
      const { job_id, status } = params;

      // 模拟候选人数据
      const mockCandidates = [
        { id: 1, name: '张三', job_id: 1, job_title: '前端开发工程师', status: 'interview', applied_at: '2025-12-10' },
        { id: 2, name: '李四', job_id: 1, job_title: '前端开发工程师', status: 'pending', applied_at: '2025-12-12' },
        { id: 3, name: '王五', job_id: 2, job_title: '产品经理', status: 'offered', applied_at: '2025-12-08' }
      ];

      let filtered = mockCandidates;
      if (job_id) {
        filtered = filtered.filter(c => c.job_id === parseInt(job_id));
      }
      if (status) {
        filtered = filtered.filter(c => c.status === status);
      }

      const summary = `共有${filtered.length}名候选人`;

      return {
        success: true,
        summary: summary,
        data: filtered,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取候选人失败: ' + error.message };
    }
  }
};

// ============ FINANCE_ADVISOR 工具 ============

// 【财务】预算状态
TOOLS.get_budget_status = {
  description: '获取预算执行状态，包括各部门预算使用情况',
  parameters: ['department', 'year'],
  execute: async (params, userId) => {
    try {
      const { department, year } = params;
      const targetYear = year || new Date().getFullYear();

      // 模拟预算数据
      const mockBudgets = [
        { department: '技术部', budget: 500000, used: 380000, remaining: 120000, usage_rate: 76 },
        { department: '市场部', budget: 300000, used: 250000, remaining: 50000, usage_rate: 83 },
        { department: '行政部', budget: 200000, used: 150000, remaining: 50000, usage_rate: 75 },
        { department: '人力资源部', budget: 150000, used: 100000, remaining: 50000, usage_rate: 67 }
      ];

      let filtered = mockBudgets;
      if (department) {
        filtered = filtered.filter(b => b.department.includes(department));
      }

      const totalBudget = filtered.reduce((sum, b) => sum + b.budget, 0);
      const totalUsed = filtered.reduce((sum, b) => sum + b.used, 0);
      const summary = `${targetYear}年预算总额${(totalBudget / 10000).toFixed(1)}万，已使用${(totalUsed / 10000).toFixed(1)}万，使用率${(totalUsed / totalBudget * 100).toFixed(1)}%`;

      return {
        success: true,
        summary: summary,
        data: { year: targetYear, departments: filtered, total_budget: totalBudget, total_used: totalUsed },
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取预算状态失败: ' + error.message };
    }
  }
};

// 【财务】报销记录
TOOLS.get_expense_records = {
  description: '获取报销记录列表',
  parameters: ['status', 'limit'],
  execute: async (params, userId) => {
    try {
      const { status, limit } = params;
      const maxLimit = parseInt(limit) || 10;

      // 模拟报销数据
      const mockExpenses = [
        { id: 1, title: '差旅费报销', amount: 3500, status: 'approved', submitted_at: '2025-12-15', category: '差旅' },
        { id: 2, title: '办公用品采购', amount: 800, status: 'pending', submitted_at: '2025-12-16', category: '办公' },
        { id: 3, title: '客户招待费', amount: 2000, status: 'pending', submitted_at: '2025-12-17', category: '招待' },
        { id: 4, title: '培训费用', amount: 5000, status: 'rejected', submitted_at: '2025-12-10', category: '培训' }
      ];

      let filtered = mockExpenses;
      if (status) {
        filtered = filtered.filter(e => e.status === status);
      }
      filtered = filtered.slice(0, maxLimit);

      const totalAmount = filtered.reduce((sum, e) => sum + e.amount, 0);
      const summary = `共${filtered.length}条报销记录，合计${totalAmount}元`;

      return {
        success: true,
        summary: summary,
        data: filtered,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取报销记录失败: ' + error.message };
    }
  }
};

// 【财务】提交报销
TOOLS.submit_expense = {
  description: '提交报销申请',
  parameters: ['title', 'amount', 'category', 'description'],
  execute: async (params, userId) => {
    try {
      const { title, amount, category, description } = params;

      if (!title || !amount) {
        return { success: false, message: '请提供报销标题和金额' };
      }

      // 模拟提交（生产环境应写入数据库）
      const newExpense = {
        id: Date.now(),
        title,
        amount: parseFloat(amount),
        category: category || '其他',
        description: description || '',
        status: 'pending',
        submitted_at: new Date().toISOString(),
        user_id: userId
      };

      const summary = `报销申请已提交: ${title}，金额${amount}元，等待审批`;

      return {
        success: true,
        summary: summary,
        data: newExpense,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '提交报销失败: ' + error.message };
    }
  }
};

// ============ PARTY_SECRETARY 工具 ============

// 【党建】党员查询
TOOLS.get_party_members = {
  description: '获取党员信息列表',
  parameters: ['branch', 'status'],
  execute: async (params, userId) => {
    try {
      const { branch, status } = params;

      // 模拟党员数据
      const mockMembers = [
        { id: 1, name: '张伟', branch: '第一支部', join_date: '2015-07-01', status: 'active', role: '支部书记' },
        { id: 2, name: '李娜', branch: '第一支部', join_date: '2018-12-01', status: 'active', role: '组织委员' },
        { id: 3, name: '王强', branch: '第二支部', join_date: '2020-06-01', status: 'active', role: '普通党员' },
        { id: 4, name: '刘芳', branch: '第二支部', join_date: '2022-07-01', status: 'probation', role: '预备党员' }
      ];

      let filtered = mockMembers;
      if (branch) {
        filtered = filtered.filter(m => m.branch.includes(branch));
      }
      if (status) {
        filtered = filtered.filter(m => m.status === status);
      }

      const activeCount = filtered.filter(m => m.status === 'active').length;
      const summary = `共${filtered.length}名党员，其中正式党员${activeCount}名`;

      return {
        success: true,
        summary: summary,
        data: filtered,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取党员信息失败: ' + error.message };
    }
  }
};

// 【党建】党建活动
TOOLS.get_party_activities = {
  description: '获取党建活动列表',
  parameters: ['type', 'status'],
  execute: async (params, userId) => {
    try {
      const { type, status } = params;

      // 模拟党建活动数据
      const mockActivities = [
        { id: 1, title: '党员大会', type: '组织生活', date: '2025-12-20', status: 'upcoming', participants: 45 },
        { id: 2, title: '主题党日活动', type: '主题党日', date: '2025-12-15', status: 'completed', participants: 38 },
        { id: 3, title: '党史学习教育', type: '学习教育', date: '2025-12-10', status: 'completed', participants: 42 },
        { id: 4, title: '志愿服务活动', type: '志愿服务', date: '2025-12-25', status: 'upcoming', participants: 20 }
      ];

      let filtered = mockActivities;
      if (type) {
        filtered = filtered.filter(a => a.type.includes(type));
      }
      if (status) {
        filtered = filtered.filter(a => a.status === status);
      }

      const upcomingCount = filtered.filter(a => a.status === 'upcoming').length;
      const summary = `共${filtered.length}个党建活动，其中${upcomingCount}个待举行`;

      return {
        success: true,
        summary: summary,
        data: filtered,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取党建活动失败: ' + error.message };
    }
  }
};

// 【党建】党费缴纳
TOOLS.get_party_dues = {
  description: '获取党费缴纳情况',
  parameters: ['member_id', 'year'],
  execute: async (params, userId) => {
    try {
      const { member_id, year } = params;
      const targetYear = year || new Date().getFullYear();

      // 模拟党费数据
      const mockDues = {
        year: targetYear,
        total_members: 45,
        paid_count: 42,
        unpaid_count: 3,
        total_amount: 5400,
        unpaid_members: [
          { name: '张三', months_unpaid: [11, 12] },
          { name: '李四', months_unpaid: [12] },
          { name: '王五', months_unpaid: [12] }
        ]
      };

      const summary = `${targetYear}年党费: 已缴纳${mockDues.paid_count}人，待缴纳${mockDues.unpaid_count}人，累计${mockDues.total_amount}元`;

      return {
        success: true,
        summary: summary,
        data: mockDues,
        message: summary
      };
    } catch (error) {
      return { success: false, message: '获取党费信息失败: ' + error.message };
    }
  }
};

// ============ CONTENT_WRITER 增强工具 ============

// 【内容】生成周报
TOOLS.generate_weekly_report = {
  description: '根据本周工作数据自动生成周报草稿',
  parameters: ['week_start', 'include_tasks', 'include_schedules'],
  execute: async (params, userId) => {
    try {
      // 获取本周任务数据
      const tasksResult = await TOOLS.get_my_tasks.execute({ status: 'all' }, userId);
      const schedulesResult = await TOOLS.get_today_schedules.execute({}, userId);

      const completedTasks = (tasksResult.data || []).filter(t => t.status === 'completed').length;
      const inProgressTasks = (tasksResult.data || []).filter(t => t.status === 'in_progress').length;
      const scheduleCount = (schedulesResult.data || []).length;

      const today = new Date();
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - today.getDay() + 1);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 4);

      const report = `# 周报 (${weekStart.toLocaleDateString('zh-CN')} - ${weekEnd.toLocaleDateString('zh-CN')})

## 本周工作完成情况

### 已完成任务
- 本周共完成 **${completedTasks}** 项任务
- 参与会议/日程 **${scheduleCount}** 次

### 进行中任务
- 当前有 **${inProgressTasks}** 项任务进行中

## 下周工作计划
1. 继续推进进行中的任务
2. （请补充具体计划）

## 需要协调的问题
- （如有请补充）

---
*此周报由AI助手自动生成，请根据实际情况补充修改*`;

      return {
        success: true,
        summary: `已生成周报草稿，包含${completedTasks}项已完成任务`,
        data: { content: report },
        message: report
      };
    } catch (error) {
      return { success: false, message: '生成周报失败: ' + error.message };
    }
  }
};

// ============ 关键词匹配规则 ============
const KEYWORD_TOOL_MAPPING = [
  // 周报深度分析（新增最高优先级）
  { pattern: /深度分析.*周报|周报.*深度分析|详细分析.*报告/, tool: 'deep_analyze_report', params: {} },
  { pattern: /对比.*周报|周报.*对比|指标.*对比|多期.*对比/, tool: 'compare_report_metrics', params: {} },
  { pattern: /异常.*检测|检测.*异常|周报.*问题|问题.*检测/, tool: 'detect_report_anomalies', params: {} },
  { pattern: /周报.*问.*|问.*周报|报告.*里.*说/, tool: 'ask_report_question', params: {} },
  // 知识库分析（新增高优先级）
  { pattern: /查询.*数据|数据.*查询|统计.*文档/, tool: 'query_knowledge_data', params: { query_intent: 'stats' } },
  { pattern: /文档摘要|摘要.*文档|总结.*文档/, tool: 'summarize_documents', params: {} },
  { pattern: /相关.*文档|文档.*关联|关联分析/, tool: 'analyze_knowledge_relations', params: {} },
  { pattern: /提取.*数据|数据.*提取|抽取/, tool: 'extract_document_data', params: {} },
  { pattern: /知识库.*统计|知识库.*分析|文档.*分布/, tool: 'analyze_knowledge_stats', params: {} },
  // 高级AI功能（新增）
  { pattern: /生成周报|写周报|周报|工作总结/, tool: 'generate_weekly_report', params: {} },
  { pattern: /日程建议|推荐.*时间|什么时候.*空|安排.*会议.*时间/, tool: 'suggest_schedule', params: {} },
  { pattern: /分解任务|拆分任务|任务.*拆解/, tool: 'decompose_task', params: {} },
  { pattern: /写邮件|邮件.*草稿|起草.*邮件/, tool: 'draft_email', params: { email_type: 'general' } },
  { pattern: /工作建议|今天.*做什么|优先.*处理|工作.*提醒/, tool: 'get_work_suggestions', params: {} },
  // 数据分析类（新增优先级高）
  { pattern: /项目统计|项目数据|项目概况|多少.*项目|进行中.*项目/, tool: 'get_project_stats', params: {} },
  { pattern: /财务.*概览|财务.*统计|预算.*执行|财务.*数据|预算.*情况/, tool: 'get_finance_summary', params: {} },
  { pattern: /人事.*分析|员工.*统计|考勤.*数据|人力.*资源|有多少.*员工/, tool: 'get_hr_analytics', params: {} },
  { pattern: /系统.*概览|数据.*概览|整体.*统计|系统.*数据/, tool: 'get_system_overview', params: {} },
  // 趋势分析类问题（最高优先级，需要多期数据对比）
  { pattern: /(变化趋势|趋势分析|环比|同比|增长情况|历年变化|多期对比|对比分析)/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '' } },
  { pattern: /机动车.*((变化|增长|下降|趋势|演变|环比|同比))/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '机动车' } },
  { pattern: /新能源.*((变化|增长|下降|趋势|演变|环比|同比))/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '新能源' } },
  { pattern: /柴油车.*((变化|增长|下降|趋势|演变|环比|同比))/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '柴油车' } },
  { pattern: /排放标准.*((变化|增长|下降|趋势|演变|环比|同比))/, tool: 'analyze_report_trends', params: { period_count: 8, keyword: '排放标准' } },
  { pattern: /(分析|对比).*((周报|报告|数据))/, tool: 'analyze_report_trends', params: { period_count: 5 } },
  // 数据查询类问题（次高优先级，查所有类型周报的最新期）
  { pattern: /机动车保有量|汽车保有量|车辆保有量/, tool: 'get_latest_report', params: { report_type: 'all' } },
  { pattern: /排放标准|国[ⅠⅡⅢⅣⅤⅥⅦiｉv]|国[一二三四五六]|国[1-6]/, tool: 'get_latest_report', params: { report_type: 'all' } },
  { pattern: /新能源.*(多少|数量|占比|保有)/, tool: 'get_latest_report', params: { report_type: 'all' } },
  { pattern: /柴油车.*(多少|数量|占比|保有)/, tool: 'get_latest_report', params: { report_type: 'all' } },
  { pattern: /过检|路检|超标.*(多少|数量|比例)/, tool: 'get_latest_report', params: { report_type: 'all' } },
  { pattern: /污染防治.*数据|攻坚.*数据/, tool: 'get_latest_report', params: { report_type: 'pollution' } },
  { pattern: /活动水平.*数据/, tool: 'get_latest_report', params: { report_type: 'activity' } },
  { pattern: /最新.*([周报|数据|情况])/, tool: 'get_latest_report', params: { report_type: 'all' } },
  // 统计类问题
  { pattern: /(一共|所有|全部).*(多少|几).*(周报|期|文档|报告)/, tool: 'get_documents_stats', params: { type: 'weekly_report' } },
  { pattern: /(多少|几).*(周报|期|文档|报告)/, tool: 'get_documents_stats', params: { type: 'weekly_report' } },
  { pattern: /知识库.*(多少|切片|统计)/, tool: 'get_documents_stats', params: {} },
  // 日程任务类
  { pattern: /今天.*日程|今日.*安排|今天.*会议/, tool: 'get_today_schedules', params: {} },
  { pattern: /我的任务|任务列表|查看任务|所有任务|任务清单/, tool: 'get_my_tasks', params: { status: 'all' } },
  { pattern: /待办|待办事项|待完成/, tool: 'get_my_tasks', params: { status: 'pending' } },
  { pattern: /进行中.*任务|正在.*任务/, tool: 'get_my_tasks', params: { status: 'in_progress' } },
  { pattern: /已完成.*任务|完成.*任务/, tool: 'get_my_tasks', params: { status: 'completed' } },
  { pattern: /设备统计|设备数量|有多少设备/, tool: 'get_equipment_stats', params: {} },
  { pattern: /工作概览|工作总结|今日工作/, tool: 'get_work_summary', params: {} },
  { pattern: /最新公告|公告通知|有什么公告/, tool: 'get_announcements', params: { limit: 5 } },
  { pattern: /我借的设备|借用.*设备|借了.*什么/, tool: 'get_my_borrowed_equipment', params: {} },
  { pattern: /(分析|对比).*(周报|报告)/, tool: 'analyze_report_trends', params: { period_count: 5 } },
  { pattern: /部门.*员工|员工.*列表/, tool: 'get_department_employees', params: {} },
  { pattern: /日程冲突|时间冲突|会议冲突/, tool: 'check_schedule_conflict', params: {} },
  { pattern: /待审批|待我审批|审批列表/, tool: 'get_pending_approvals', params: {} },
  { pattern: /我的申请|申请进度|工作流进度/, tool: 'track_workflow', params: {} },
  { pattern: /导出报告|生成报告/, tool: 'export_report', params: { report_type: 'work_summary', format: 'markdown' } },
  // 新增高频场景
  { pattern: /创建日程|添加日程|安排.*会议/, tool: 'create_schedule', params: {} },
  { pattern: /创建任务|添加任务|新建任务/, tool: 'create_task', params: {} },
  { pattern: /查找员工|搜索员工|找.*员工/, tool: 'search_employees', params: {} },
  { pattern: /搜索.*知识库|知识库.*搜索|查找.*文档/, tool: 'search_documents', params: {} },
  { pattern: /明天.*日程|明日.*安排/, tool: 'get_today_schedules', params: { offset: 1 } },
  { pattern: /本周.*任务|这周.*工作/, tool: 'get_my_tasks', params: { status: 'all' } },
  { pattern: /帮我|帮忙|能不能/, tool: null, params: {} }, // 通用请求不触发工具，让AI理解
];

// 关键词匹配
const matchKeywordTool = (message) => {
  for (const rule of KEYWORD_TOOL_MAPPING) {
    if (rule.pattern.test(message)) {
      return { tool: rule.tool, params: rule.params };
    }
  }
  return null;
};

// 执行工具
const executeTool = async (toolName, params, userId, conversationId = null, options = {}) => {
  const tool = TOOLS[toolName];
  if (!tool) {
    return { success: false, message: `未知工具: ${toolName}` };
  }

  // 检查权限
  const requiredPermission = TOOL_PERMISSIONS[toolName];
  if (requiredPermission) {
    const hasPermission = await checkUserPermission(userId, requiredPermission);
    if (!hasPermission) {
      return { success: false, message: '您没有执行此操作的权限' };
    }
  }

  const result = await tool.execute(params, userId, { ...options, conversationId });

  // 记录工具调用到数据库（用于统计）
  try {
    const { v4: uuidv4 } = require('uuid');
    await run(
      `INSERT INTO ai_tool_calls (id, conversation_id, user_id, tool_name, tool_params, result_summary, success, created_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
      [
        uuidv4(),
        conversationId,
        userId,
        toolName,
        JSON.stringify(params || {}),
        result?.summary?.substring(0, 200) || (result?.success ? 'success' : 'failed'),
        result?.success !== false
      ]
    );
  } catch (logError) {
    console.warn('[Tool Log] Failed to log tool call:', logError.message);
  }

  return result;
};

// 获取工具列表
const getToolList = () => {
  return Object.entries(TOOLS).map(([name, tool]) => ({
    name,
    description: tool.description,
    parameters: tool.parameters
  }));
};

module.exports = {
  TOOLS,
  TOOL_PERMISSIONS,
  matchKeywordTool,
  executeTool,
  getToolList,
  cleanSummary,
  extractReportStructure,
  extractKeyMetrics
};
