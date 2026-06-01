/**
 * 表格识别与提取工具
 * 从PDF/文档解析结果中识别并重构表格数据
 */

/**
 * 表格检测模式
 */
const TABLE_PATTERNS = {
    // 检测连续的数值行（可能是表格数据）
    NUMERIC_ROWS: /^[\s\d.,\-+%]+$/,

    // 检测制表符分隔的行
    TAB_SEPARATED: /\t/,

    // 检测多个空格分隔的数据（常见于PDF表格）
    SPACE_SEPARATED: /\s{2,}/,

    // 检测表头特征（中文列名）
    HEADER_PATTERN: /(序号|名称|数量|金额|日期|时间|类型|状态|备注|合计|总计|单位|编号)/,

    // 检测数值列（金额、百分比等）
    VALUE_PATTERN: /^[\d,.]+[万亿%元]?$/
};

/**
 * 从文本内容中提取表格
 * @param {string} content - 文档内容
 * @returns {Array<{headers: string[], rows: string[][], markdown: string}>}
 */
function extractTables(content) {
    if (!content) return [];

    const tables = [];
    const lines = content.split('\n');

    let tableCandidate = {
        startLine: -1,
        lines: [],
        columnCount: 0
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();

        // 跳过空行
        if (!line) {
            if (tableCandidate.lines.length >= 3) {
                const table = parseTableCandidate(tableCandidate);
                if (table) tables.push(table);
            }
            tableCandidate = { startLine: -1, lines: [], columnCount: 0 };
            continue;
        }

        // 检测是否为表格行
        const tableScore = scoreTableLine(line);

        if (tableScore >= 2) {
            if (tableCandidate.startLine === -1) {
                tableCandidate.startLine = i;
            }
            tableCandidate.lines.push(line);
        } else {
            // 表格结束
            if (tableCandidate.lines.length >= 3) {
                const table = parseTableCandidate(tableCandidate);
                if (table) tables.push(table);
            }
            tableCandidate = { startLine: -1, lines: [], columnCount: 0 };
        }
    }

    // 处理最后一个表格候选
    if (tableCandidate.lines.length >= 3) {
        const table = parseTableCandidate(tableCandidate);
        if (table) tables.push(table);
    }

    return tables;
}

/**
 * 评分表格行
 * @param {string} line - 单行文本
 * @returns {number} 分数 (0-5)
 */
function scoreTableLine(line) {
    let score = 0;

    // 包含制表符
    if (TABLE_PATTERNS.TAB_SEPARATED.test(line)) score += 2;

    // 包含多个连续空格分隔
    const spaceSeparated = line.split(/\s{2,}/);
    if (spaceSeparated.length >= 3) score += 2;

    // 包含表头关键词
    if (TABLE_PATTERNS.HEADER_PATTERN.test(line)) score += 1;

    // 包含数值特征
    if (/\d/.test(line)) score += 0.5;

    // 包含百分比或金额
    if (/[%万亿元]/.test(line)) score += 0.5;

    return score;
}

/**
 * 解析表格候选区域
 * @param {Object} candidate - 表格候选对象
 * @returns {Object|null} 表格对象
 */
function parseTableCandidate(candidate) {
    if (!candidate.lines || candidate.lines.length < 2) return null;

    // 确定分隔符
    const separator = detectSeparator(candidate.lines);

    // 分割每行
    const allRows = candidate.lines.map(line =>
        line.split(separator).map(cell => cell.trim()).filter(cell => cell)
    );

    // 找出最常见的列数
    const columnCounts = {};
    allRows.forEach(row => {
        columnCounts[row.length] = (columnCounts[row.length] || 0) + 1;
    });

    const mostCommonCount = Object.entries(columnCounts)
        .sort((a, b) => b[1] - a[1])[0];

    if (!mostCommonCount || parseInt(mostCommonCount[0]) < 2) return null;

    const targetColumnCount = parseInt(mostCommonCount[0]);

    // 过滤出符合列数的行
    const validRows = allRows.filter(row => row.length === targetColumnCount);

    if (validRows.length < 2) return null;

    // 提取表头和数据行
    const headers = validRows[0];
    const dataRows = validRows.slice(1);

    // 生成 Markdown 表格
    const markdown = generateMarkdownTable(headers, dataRows);

    return {
        headers,
        rows: dataRows,
        markdown,
        startLine: candidate.startLine,
        rowCount: dataRows.length
    };
}

/**
 * 检测分隔符
 * @param {string[]} lines - 行数组
 * @returns {RegExp} 分隔符正则
 */
function detectSeparator(lines) {
    // 统计分隔符出现频率
    let tabCount = 0;
    let multiSpaceCount = 0;

    lines.forEach(line => {
        tabCount += (line.match(/\t/g) || []).length;
        multiSpaceCount += (line.match(/\s{2,}/g) || []).length;
    });

    // 优先使用制表符
    if (tabCount > multiSpaceCount) {
        return /\t+/;
    }

    // 其次使用多空格
    return /\s{2,}/;
}

/**
 * 生成 Markdown 表格
 * @param {string[]} headers - 表头
 * @param {string[][]} rows - 数据行
 * @returns {string} Markdown 表格
 */
function generateMarkdownTable(headers, rows) {
    const headerRow = '| ' + headers.join(' | ') + ' |';
    const separator = '| ' + headers.map(() => '---').join(' | ') + ' |';
    const dataRows = rows.map(row => '| ' + row.join(' | ') + ' |').join('\n');

    return `\n${headerRow}\n${separator}\n${dataRows}\n`;
}

/**
 * 智能修复表格粘连问题
 * PDF解析中常见的表格数据粘连修复
 * @param {string} content - 原始内容
 * @returns {string} 修复后内容
 */
function fixTableGlue(content) {
    if (!content) return content;

    let fixed = content;

    // 1. 修复数值粘连 (如 "12.5%85.3%" -> "12.5% 85.3%")
    fixed = fixed.replace(/(\d+\.?\d*%)\s*(\d+\.?\d*%)/g, '$1 $2');

    // 2. 修复金额粘连 (如 "1,234万5,678万" -> "1,234万 5,678万")
    fixed = fixed.replace(/(\d{1,3}(?:,\d{3})*[万亿元])\s*(\d{1,3}(?:,\d{3})*[万亿元])/g, '$1 $2');

    // 3. 修复日期粘连 (如 "2025年1月2025年2月" -> "2025年1月 2025年2月")
    fixed = fixed.replace(/(\d{4}年\d{1,2}月(?:\d{1,2}日)?)\s*(\d{4}年)/g, '$1 $2');

    // 4. 修复序号粘连 (如 "12" 实际是 "1 2" 两个编号)
    fixed = fixed.replace(/^(\d)(\d)$/gm, (match, a, b) => {
        // 只对单行且看起来像序号的处理
        if (parseInt(a) + 1 === parseInt(b)) return `${a} ${b}`;
        return match;
    });

    // 5. 在单位和数字之间添加空格 (如 "辆2,345" -> "辆 2,345")
    fixed = fixed.replace(/([万亿元辆台件个%])\s*(\d{1,3}(?:,\d{3})*)/g, '$1 $2');

    // 6. 修复缺失的表格对齐（检测可能的对齐列）
    const lines = fixed.split('\n');
    const alignedLines = lines.map(line => {
        // 如果一行包含多个数值，尝试均匀分隔
        const numbers = line.match(/\d[\d,.]*[万亿元%]?/g);
        if (numbers && numbers.length >= 3) {
            // 在数值之间确保有空格
            numbers.forEach(num => {
                const regex = new RegExp(`(${num.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=\\d)`, 'g');
                line = line.replace(regex, '$1 ');
            });
        }
        return line;
    });

    return alignedLines.join('\n');
}

/**
 * 增强内容中的表格显示
 * @param {string} content - 原始内容
 * @returns {string} 增强后内容
 */
function enhanceTablesInContent(content) {
    if (!content) return content;

    // 1. 先修复粘连
    let enhanced = fixTableGlue(content);

    // 2. 提取并转换表格
    const tables = extractTables(enhanced);

    // 3. 替换原有表格区域为 Markdown 格式
    // (简化实现：在文档末尾添加识别到的表格)
    if (tables.length > 0) {
        enhanced += '\n\n---\n## 📊 识别到的表格数据\n\n';
        tables.forEach((table, index) => {
            enhanced += `### 表格 ${index + 1} (${table.rowCount}行数据)\n`;
            enhanced += table.markdown;
            enhanced += '\n';
        });
    }

    return enhanced;
}

module.exports = {
    extractTables,
    fixTableGlue,
    enhanceTablesInContent,
    generateMarkdownTable,
    scoreTableLine
};
