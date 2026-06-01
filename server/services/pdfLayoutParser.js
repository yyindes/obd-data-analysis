/**
 * Layout-Aware PDF Parser
 * 基于 pdfjs-dist 获取文本坐标，重构页面布局，解决多栏和表格解析错乱问题
 */


/**
 * 解析PDF并保留布局结构
 * @param {Buffer} dataBuffer - PDF文件Buffer
 * @returns {Promise<string>} 解析后的Markdown内容
 */
const parsePDFLayout = async (dataBuffer) => {
    // 动态加载 ESM 模块
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

    const data = new Uint8Array(dataBuffer);
    const loadingTask = pdfjsLib.getDocument({ data });
    const pdfDocument = await loadingTask.promise;

    let fullText = '';
    const numPages = pdfDocument.numPages;

    for (let i = 1; i <= numPages; i++) {
        const page = await pdfDocument.getPage(i);
        const textContent = await page.getTextContent();

        // 1. 获取所有文本项及其坐标
        // item.transform: [scaleX, skewY, skewX, scaleY, x, y]
        const items = textContent.items.map(item => ({
            str: item.str,
            x: item.transform[4],
            y: item.transform[5],
            height: item.height || item.transform[3], // 近似高度
            width: item.width
        }));

        // 2. 只有当页面有内容时才处理
        if (items.length > 0) {
            const pageText = processPageLayout(items);
            fullText += `\n\n${pageText}`;
        }
    }

    return fullText.trim();
};

/**
 * 处理单页布局算法
 * @param {Array} items - 带坐标的文本项数组
 */
/**
 * 处理单页布局算法 - 升级版: 支持表格识别与空间对齐
 * @param {Array} items - 带坐标的文本项数组
 */
function processPageLayout(items) {
    if (!items || items.length === 0) return '';

    // 1. 初步排序：Y (降序), X (升序)
    items.sort((a, b) => {
        if (Math.abs(a.y - b.y) > 3) { // 3px 误差容忍
            return b.y - a.y; // 从上到下
        }
        return a.x - b.x; // 从左到右
    });

    // 2. 行分组
    const lines = [];
    let currentLine = { y: items[0].y, items: [items[0]] };

    for (let i = 1; i < items.length; i++) {
        const item = items[i];
        if (Math.abs(item.y - currentLine.y) < 5) {
            currentLine.items.push(item);
        } else {
            lines.push(currentLine);
            currentLine = { y: item.y, items: [item] };
        }
    }
    lines.push(currentLine);

    // 3. 构建页面网格信息 (用于检测垂直列)
    // 统计所有文本项的左侧 X 坐标起始点，找出可能的列锚点
    const xAnchors = items.map(it => Math.round(it.x / 10) * 10);
    const xCounts = {};
    xAnchors.forEach(x => xCounts[x] = (xCounts[x] || 0) + 1);

    // 找出出现频率较高的 X 坐标作为列参考线
    const columnRefLines = Object.entries(xCounts)
        .filter(([x, count]) => count >= 3) // 至少3行对齐才视为潜在列
        .map(([x]) => parseInt(x))
        .sort((a, b) => a - b);

    // 4. 区域分类：判断哪些行属于“表格区”，哪些属于“正文区”
    const zones = [];
    if (lines.length > 0) {
        let currentZone = { type: 'text', lines: [] };

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const isTableLine = detectTableFeatures(line, columnRefLines);

            if (isTableLine) {
                if (currentZone.type === 'table') {
                    currentZone.lines.push(line);
                } else {
                    if (currentZone.lines.length > 0) zones.push(currentZone);
                    currentZone = { type: 'table', lines: [line] };
                }
            } else {
                if (currentZone.type === 'text') {
                    currentZone.lines.push(line);
                } else {
                    if (currentZone.lines.length > 0) zones.push(currentZone);
                    currentZone = { type: 'text', lines: [line] };
                }
            }
        }
        zones.push(currentZone);
    }

    // 5. 渲染页面内容
    let pageOutput = '';
    zones.forEach(zone => {
        if (zone.type === 'table' && zone.lines.length >= 2) {
            // 渲染为 Markdown 表格
            pageOutput += renderMarkdownTable(zone.lines) + '\n\n';
        } else {
            // 普通文本渲染
            zone.lines.forEach(line => {
                let lineText = '';
                let lastX = -100;
                line.items.sort((a, b) => a.x - b.x);
                line.items.forEach(item => {
                    const gap = item.x - lastX;
                    if (lastX > 0 && gap > 15) { // 稍微调大间距阈值，避免破碎
                        lineText += (gap > 40) ? '    ' : ' ';
                    }
                    lineText += item.str;
                    lastX = item.x + (item.width || item.str.length * 8);
                });
                pageOutput += lineText + '\n';
            });
        }
    });

    return pageOutput;
}

/**
 * 检测单行是否具有表格特征
 */
function detectTableFeatures(line, columnRefLines) {
    if (line.items.length < 2) return false;

    // 特征1：该行包含多个在 columnRefLines 中定义的对齐起始点
    let alignedCount = 0;
    line.items.forEach(it => {
        const x = Math.round(it.x / 10) * 10;
        // 允许 +-10 像素的正交误差
        if (columnRefLines.some(ref => Math.abs(ref - x) <= 10)) alignedCount++;
    });

    // 特征2：包含多个数字或百分号
    const numbers = line.items.filter(it => /[\d.%]/.test(it.str)).length;

    // 如果对齐列数超过3个，或者对齐2列且包含数字，则视为表格行
    return alignedCount >= 3 || (alignedCount >= 2 && numbers >= 1);
}

/**
 * 将识别出的表格区域渲染为 Markdown
 */
function renderMarkdownTable(lines) {
    // 1. 自动对齐列锚点
    const anchors = new Set();
    lines.forEach(line => {
        line.items.forEach(it => {
            anchors.add(Math.round(it.x / 15) * 15); // 使用 15px 步长聚类
        });
    });

    const sortedAnchors = Array.from(anchors).sort((a, b) => a - b);
    const tableColumns = [];
    if (sortedAnchors.length > 0) {
        tableColumns.push(sortedAnchors[0]);
        for (let i = 1; i < sortedAnchors.length; i++) {
            if (sortedAnchors[i] - tableColumns[tableColumns.length - 1] > 45) { // 列间距至少45px
                tableColumns.push(sortedAnchors[i]);
            }
        }
    }

    if (tableColumns.length < 2) {
        return lines.map(l => l.items.map(it => it.str).join(' ')).join('\n');
    }

    // 2. 构建二维数组
    const grid = lines.map(line => {
        const row = new Array(tableColumns.length).fill('');
        line.items.forEach(it => {
            let colIndex = tableColumns.length - 1;
            for (let i = 0; i < tableColumns.length - 1; i++) {
                if (it.x < (tableColumns[i] + tableColumns[i + 1]) / 2) {
                    colIndex = i;
                    break;
                }
            }
            row[colIndex] = (row[colIndex] + ' ' + it.str).trim();
        });
        return row;
    });

    // 3. 统计空列并移除
    const activeCols = [];
    for (let c = 0; c < tableColumns.length; c++) {
        if (grid.some(row => row[c] !== '')) {
            activeCols.push(c);
        }
    }

    if (activeCols.length < 2) return lines.map(l => l.items.map(it => it.str).join(' ')).join('\n');

    const finalGrid = grid.map(row => activeCols.map(c => row[c]));

    // 4. 输出 Markdown
    const header = '| ' + finalGrid[0].join(' | ') + ' |';
    const divider = '| ' + finalGrid[0].map(() => '---').join(' | ') + ' |';
    const body = finalGrid.slice(1).map(r => '| ' + r.join(' | ') + ' |').join('\n');

    return `${header}\n${divider}\n${body}`;
}

module.exports = {
    parsePDFLayout
};
