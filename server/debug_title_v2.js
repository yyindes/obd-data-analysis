const jwt = require('jsonwebtoken');

function extractTitle(content, fallbackTitle = '无标题文档') {
    let cleanContent = content
        .replace(/^##\s*文件名[：:][^\n]*\n?/gm, '')
        .replace(/^##\s*原始内容[：:]/gm, '')
        .replace(/^##\s*解析结果[：:]/gm, '')
        .replace(/^\*\*文件名\*\*[：:][^\n]*\n?/gm, '')
        .replace(/^\*\*原始内容\*\*[：:]/gm, '')
        .trim();

    const sample = cleanContent.substring(0, 2000);
    const rawLines = sample.split(/\n/).map(line => line.trim());
    const lines = rawLines.filter(line => {
        if (line.length === 0) return false;
        if (/^-\s*\d+\s*-$/.test(line)) return false;
        if (/^\d+\s*[—\-]$/.test(line)) return false;
        if (/^\u7b2c\s*\d+\s*\u9875/.test(line)) return false;
        return true;
    });

    let combinedTitle = '';
    let foundEnd = false;
    for (let i = 0; i < Math.min(10, lines.length) && !foundEnd; i++) {
        const line = lines[i];

        if (/^(一|二|三|四|五|六|七|八|九|十)[\.、\uff0e、]/.test(line)) break;
        if (/^\d+[\.\.、\uff0e]\s*[\u4e00-\u9fa5]/.test(line)) break;

        // [MODIFIED] Skip separator lines instead of breaking
        if (/^[\s\|\-\:]{5,}$/.test(line) && (line.includes('-') || line.includes('|'))) {
            continue;
        }

        if (line.includes('---')) {
            let cleanLineContent = line.replace(/---/g, ' ').replace(/\|/g, ' ').trim();
            if (cleanLineContent.length > 2) {
                combinedTitle += (combinedTitle ? ' ' : '') + cleanLineContent;
            } else {
                continue; // Skip nearly empty separator lines
            }
        } else {
            const cleanLine = line.replace(/\|/g, ' ').trim();
            combinedTitle += (combinedTitle ? ' ' : '') + cleanLine;
        }

        if (line.length > 150) break; // Increased from 80 for messy lines

        if (/(生态环境局|经济和信息化|交通运输|人民政府|机动车污染防治处)/.test(line) && line.length > 6) {
            if (combinedTitle.length > 20) break;
            continue;
        }

        if (/\u603b\u7b2c\d+\u671f[\)）]/.test(combinedTitle) || /第\d+期/.test(combinedTitle)) {
            foundEnd = true;
        }
    }

    let title = combinedTitle
        .replace(/^[\s\u3000\-\u2014\u2013\|\uff1a\:\d\.]+/, '')
        .replace(/^#{1,6}\s*/, '')
        .replace(/\*{2,}/g, ' ')
        .replace(/\*([^\*]+)\*/g, '$1')
        .replace(/\[([^\]]+)\]/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();

    // [NEW] Clean spaces between Chinese characters
    for (let i = 0; i < 5; i++) {
        title = title.replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2');
        title = title.replace(/([\u4e00-\u9fa5])\s+([\d（\(]) /g, '$1$2');
        title = title.replace(/([\d）\)])\s+([\u4e00-\u9fa5])/g, '$1$2');
    }

    // Clean spaces within numbers
    title = title.replace(/(\d)\s+(\d)/g, '$1$2').replace(/(\d)\s+(\d)/g, '$1$2');

    return title || fallbackTitle;
}

// Test case from user screenshot
const content = `成 都 市 移 动 源 污 染 防 治 攻 坚 | 工 | 作 | 周 | 报 |
|-- --- |-- --- |-- --- |
| 202 | 5 年第3期 | （总第 1 | 96 期）|
成都市生态环境局机动车污染防治处 成都市公安局交通管理局秩序处 2025年1月20日-2月9日`;

console.log('Result:', extractTitle(content));
