function extractTitle(content, fallbackTitle = '无标题文档') {
    let cleanContent = content
        .replace(/^##\s*文件名[：:][^\n]*\n?/gm, '')
        .replace(/^##\s*原始内容[：:]/gm, '')
        .trim();

    const sample = cleanContent.substring(0, 2000);
    const rawLines = sample.split(/\n|\|\|/).map(line => line.trim());
    const lines = rawLines.filter(line => {
        if (line.length === 0) return false;
        if (/^-\s*\d+\s*-$/.test(line)) return false;
        return true;
    });

    let combinedTitle = '';
    let foundEnd = false;

    const issueRegex = /(第\s*\d+\s*期|总\s*第\s*\d+\s*期\s*[）\)])/;

    for (let i = 0; i < Math.min(10, lines.length) && !foundEnd; i++) {
        const line = lines[i];

        if (/^(一|二|三|四|五|六|七|八|九|十)[\.、\uff0e、]/.test(line)) break;

        // Skip pure separators
        if (/^[\s\|\-\:]{5,}$/.test(line) && (line.includes('-') || line.includes('|'))) {
            continue;
        }

        // [MODIFIED] Clean line BEFORE matching to handle OCR artifacts like "第 | 117 | 期"
        const cleanLine = line.replace(/\|/g, '').replace(/\s+/g, ' ').trim();
        if (!cleanLine) continue;

        const match = cleanLine.match(issueRegex);
        if (match) {
            const endIndex = match.index + match[0].length;
            const titlePart = cleanLine.substring(0, endIndex);
            combinedTitle += (combinedTitle ? ' ' : '') + titlePart;
            foundEnd = true;
            break;
        }

        // Normal line processing
        if (/(生态环境局|经济和信息化|交通运输|人民政府|机动车污染防治处|局|厅|部|委员会)/.test(cleanLine) && cleanLine.length > 4) {
            if (combinedTitle.length > 15) break;
            continue;
        }

        combinedTitle += (combinedTitle ? ' ' : '') + cleanLine;
    }

    let title = combinedTitle
        .replace(/^[\s\u3000\-\u2014\u2013\|\uff1a\:\d\.]+/, '')
        .replace(/^#{1,6}\s*/, '')
        .replace(/\s+/g, ' ')
        .trim();

    // Spacing cleanup
    for (let i = 0; i < 3; i++) {
        title = title.replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2');
        title = title.replace(/([\u4e00-\u9fa5])\s+([\d（\(])/g, '$1$2');
        title = title.replace(/([\d）\)])\s+([\u4e00-\u9fa5])/g, '$1$2');
        title = title.replace(/([（\(\)])\s+([\d])/g, '$1$2');
        title = title.replace(/([\d])\s+([）\(\)])/g, '$1$2');
    }
    title = title.replace(/(\d)\s+(\d)/g, '$1$2').replace(/(\d)\s+(\d)/g, '$1$2');

    return title || fallbackTitle;
}

// Case 2: Bleeding into bureau name
const content2 = `成都市移动源活动水平分析周报 || 2 0 2 5 年 | 2 期 （总 | 第 117 | 期） ||| --- | --- | --- | --- | --- | --- || 成都 市生 | 态
环境局 ||| 2025 | 113 - 19 |`;

// Case 1: Previous success case
const content1 = `成 都 市 移 动 源 污 染 防 治 攻 坚 | 工 | 作 | 周 | 报 |
|-- --- |-- --- |-- --- |
| 202 | 5 年第3期 | （总第 1 | 96 期）|
成都市生态环境局机动车污染防治处 成都市公安局交通管理局秩序处 2025年1月20日-2月9日`;

console.log('Test Case 1:', extractTitle(content1));
console.log('Test Case 2:', extractTitle(content2));
