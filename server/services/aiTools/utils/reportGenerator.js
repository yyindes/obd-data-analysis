/**
 * 报告生成辅助函数
 * 生成 Markdown 和 HTML 格式的报告
 */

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

module.exports = {
    generateMarkdownReport,
    generateHtmlReport
};
