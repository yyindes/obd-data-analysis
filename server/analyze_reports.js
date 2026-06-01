const { initDatabase, query, queryOne } = require('./db');

// 复用ai.js中的提取函数（简化版�?
const extractKeyMetrics = (content) => {
  const metrics = {};
  
  // 预处�?
  const cleanContent = content
    .replace(/\r\n/g, ' ')
    .replace(/\n/g, ' ')
    .replace(/(\d)\s+(\d)/g, '$1$2')
    .replace(/(\d)\s*([\u4e07\u4ebf])/g, '$1$2')
    .replace(/(\d)\s*(%)/g, '$1$2');
  
  // 机动车保有量
  const vehiclePatterns = [
    /机动车保有量[^\d]*(\d{2,4}[\.\,]?\d*)\s*�?�?,
    /全市机动车[^\d]*(\d{2,4}[\.\,]?\d*)\s*�?�?,
    /保有量[^\d]*(\d{2,4}[\.\,]?\d*)\s*万辆/,
    /(\d{3,4}[\.\,]\d{1,2})\s*万辆/
  ];
  for (const pattern of vehiclePatterns) {
    const match = cleanContent.match(pattern);
    if (match) {
      metrics.vehicleCount = match[1].replace(',', '.') + '万辆';
      break;
    }
  }
  
  // 新能源车
  const nevPatterns = [
    /新能源汽车[^万辆]*(\d{1,4}[\.\,]?\d*)\s*万辆/,
    /新能源汽车约?(\d{1,4}[\.\,]?\d*)\s*�?,
    /新能源[^%]*(\d{1,4}[\.\,]?\d*)\s*�?
  ];
  for (const pattern of nevPatterns) {
    const match = cleanContent.match(pattern);
    if (match && parseFloat(match[1]) > 1) {
      metrics.nevCount = match[1].replace(',', '.') + '万辆';
      break;
    }
  }
  
  // 不合格率
  const failRatePatterns = [
    /定期检�?*?不合格率?[^\d]*(\d{1,2}[\.\,]?\d*)\s*%/,
    /不合格率[^\d]*(\d{1,2}[\.\,]?\d*)\s*%/,
    /不合格[^\d]*(\d{1,2}[\.\,]?\d*)\s*%/
  ];
  for (const pattern of failRatePatterns) {
    const match = cleanContent.match(pattern);
    if (match) {
      metrics.failRate = match[1].replace(',', '.') + '%';
      break;
    }
  }
  
  // 超标�?
  const overRateMatch = cleanContent.match(/超标率[^\d]*(\d{1,2}[\.\,]?\d*)\s*%/);
  if (overRateMatch) {
    metrics.overRate = overRateMatch[1].replace(',', '.') + '%';
  }
  
  // 非道路移动机�?
  const nonRoadPatterns = [
    /非道路移动机�?*?登记.*?(\d{3,6})\s*�?,
    /登记备案[^\d]*(\d{3,6})\s*�?
  ];
  for (const pattern of nonRoadPatterns) {
    const match = cleanContent.match(pattern);
    if (match) {
      metrics.nonRoadCount = match[1] + '�?;
      break;
    }
  }
  
  return metrics;
};

// 异步执行
async function analyze() {
  await initDatabase();
  
  // 获取所有周�?
  const docs = query(`
    SELECT id, title, content 
    FROM documents 
    WHERE title LIKE '%移动�?' OR title LIKE '%活动水平%' OR title LIKE '%周报%'
    ORDER BY title
  `);

console.log('=== 周报数量:', docs.length, '===\n');

// 分析每个周报的结�?
const structures = [];

docs.forEach((doc, idx) => {
  console.log(`\n�?{idx + 1}�?{doc.title}`);
  console.log(`    内容长度: ${doc.content.length} 字`);
  
  const content = doc.content;
  
  // 提取期数
  const periodMatch = doc.title.match(/�?\d+)�?) || content.match(/�?\d+)�?);
  const totalPeriodMatch = doc.title.match(/总第(\d+)�?) || content.match(/总第(\d+)�?);
  
  // 提取日期范围
  const dateMatch = content.match(/(\d{4})[\.年](\d{1,2})[\.月](\d{1,2})[-—](\d{1,2})/);
  
  // 提取章节标题
  const sections = [];
  const sectionPatterns = [
    /^[一二三四五六七八九十]+[、\.．]\s*(.+)/gm,
    /^\d+[、\.．]\s*(.+)/gm,
    /^�?.+?)�?gm,
    /^（[一二三四五六七八九十]+）\s*(.+)/gm
  ];
  
  for (const pattern of sectionPatterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      sections.push(match[1] || match[0]);
    }
  }
  
  // 提取关键数据（使用新的提取函数）
  const metrics = extractKeyMetrics(content);
  
  // 机动车保有量
  const vehicleMatch = content.match(/机动车[^\d]*?(\d+[\.,]?\d*)\s*�?�?);
  if (vehicleMatch) metrics.vehicleCount = vehicleMatch[1];
  
  // 汽车保有�?
  const carMatch = content.match(/汽车[^\d]*?(\d+[\.,]?\d*)\s*�?�?);
  if (carMatch) metrics.carCount = carMatch[1];
  
  // 新能源车
  const nevMatch = content.match(/新能源[^\d]*?(\d+[\.,]?\d*)\s*�?�?);
  if (nevMatch) metrics.nevCount = nevMatch[1];
  
  // 合格�?不合格率
  const passRateMatch = content.match(/合格率[^\d]*?(\d+[\.,]?\d*)\s*%/);
  if (passRateMatch) metrics.passRate = passRateMatch[1] + '%';
  
  const failRateMatch = content.match(/不合格率[^\d]*?(\d+[\.,]?\d*)\s*%/);
  if (failRateMatch) metrics.failRate = failRateMatch[1] + '%';
  
  // 检测数�?
  const detectMatch = content.match(/检测[^\d]*?(\d+[\.,]?\d*)\s*�?[辆台次]/);
  if (detectMatch) metrics.detectCount = detectMatch[1];
  
  // OBD检�?
  const obdMatch = content.match(/OBD[^\d]*?(\d+[\.,]?\d*)\s*�?[辆台次]/);
  if (obdMatch) metrics.obdCount = obdMatch[1];
  
  // 遥感检�?
  const remoteMatch = content.match(/遥感[^\d]*?(\d+[\.,]?\d*)\s*�?[辆台次]/);
  if (remoteMatch) metrics.remoteCount = remoteMatch[1];
  
  // 黑烟�?超标�?
  const blackSmokeMatch = content.match(/黑烟[^\d]*?(\d+[\.,]?\d*)\s*[辆台]/);
  if (blackSmokeMatch) metrics.blackSmokeCount = blackSmokeMatch[1];
  
  // 非道路移动机�?
  const nonRoadMatch = content.match(/非道路[^\d]*?(\d+[\.,]?\d*)\s*�?[辆台]/);
  if (nonRoadMatch) metrics.nonRoadCount = nonRoadMatch[1];
  
  // 限行执法
  const limitMatch = content.match(/限行[^\d]*?(\d+[\.,]?\d*)\s*[辆台次]/);
  if (limitMatch) metrics.limitCount = limitMatch[1];
  
  // 执法检�?
  const enforcementMatch = content.match(/执法[^\d]*?(\d+[\.,]?\d*)\s*[辆台次家起]/);
  if (enforcementMatch) metrics.enforcementCount = enforcementMatch[1];
  
  console.log(`    期数: �?{periodMatch?.[1] || '?'}�?(总第${totalPeriodMatch?.[1] || '?'}�?`);
  console.log(`    日期: ${dateMatch ? dateMatch[0] : '未提�?}`);
  console.log(`    章节: ${sections.slice(0, 5).join(', ') || '未识�?}${sections.length > 5 ? '...' : ''}`);
  console.log(`    指标: ${JSON.stringify(metrics)}`);
  
  structures.push({
    id: doc.id,
    title: doc.title,
    period: periodMatch?.[1],
    totalPeriod: totalPeriodMatch?.[1],
    dateRange: dateMatch?.[0],
    sections: sections,
    metrics: metrics,
    contentLength: content.length
  });
});

// 汇总分�?
console.log('\n\n========== 结构分析汇�?==========');

// 期数覆盖
const periods = structures.map(s => parseInt(s.period)).filter(p => !isNaN(p)).sort((a,b) => a-b);
console.log(`\n期数覆盖: �?{Math.min(...periods)}�?~ �?{Math.max(...periods)}期`);
console.log(`已有期数: ${periods.join(', ')}`);

// 找出缺失期数
const missingPeriods = [];
for (let i = 1; i <= Math.max(...periods); i++) {
  if (!periods.includes(i)) missingPeriods.push(i);
}
console.log(`缺失期数: ${missingPeriods.length > 0 ? missingPeriods.join(', ') : '�?}`);

// 统计哪些指标最常见
const metricCounts = {};
structures.forEach(s => {
  Object.keys(s.metrics).forEach(k => {
    metricCounts[k] = (metricCounts[k] || 0) + 1;
  });
});
console.log('\n常见指标统计:');
Object.entries(metricCounts).sort((a,b) => b[1] - a[1]).forEach(([k, v]) => {
  console.log(`  ${k}: ${v}/${structures.length} 期`);
});

// 输出一个完整内容样�?
console.log('\n\n========== 第一份周报内容样�?�?000�? ==========');
if (docs[0]) {
  console.log(docs[0].content.substring(0, 3000));
}

console.log('\n分析完成');
}

analyze().catch(console.error);
