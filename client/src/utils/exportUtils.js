/**
 * 对话导出工具
 */

/**
 * 导出对话为 Markdown 格式
 */
export function exportAsMarkdown(messages, conversationTitle = '对话记录') {
    const date = new Date().toLocaleDateString('zh-CN');
    let content = `# ${conversationTitle}\n\n`;
    content += `> 导出时间: ${date}\n\n---\n\n`;

    messages.forEach((msg, index) => {
        const role = msg.role === 'user' ? '👤 用户' : '🤖 AI助手';
        content += `### ${role}\n\n`;
        content += `${msg.content}\n\n`;

        if (index < messages.length - 1) {
            content += `---\n\n`;
        }
    });

    return content;
}

/**
 * 导出对话为 JSON 格式
 */
export function exportAsJSON(messages, conversationTitle = '对话记录') {
    return JSON.stringify({
        title: conversationTitle,
        exportedAt: new Date().toISOString(),
        messages: messages.map(msg => ({
            role: msg.role,
            content: msg.content,
            timestamp: msg.created_at
        }))
    }, null, 2);
}

/**
 * 导出对话为纯文本格式
 */
export function exportAsText(messages, conversationTitle = '对话记录') {
    const date = new Date().toLocaleDateString('zh-CN');
    let content = `${conversationTitle}\n`;
    content += `导出时间: ${date}\n`;
    content += `${'='.repeat(50)}\n\n`;

    messages.forEach((msg) => {
        const role = msg.role === 'user' ? '用户' : 'AI助手';
        content += `[${role}]\n`;
        content += `${msg.content}\n\n`;
    });

    return content;
}

/**
 * 触发文件下载
 */
export function downloadFile(content, filename, mimeType = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

/**
 * 导出对话主函数
 */
export function exportConversation(messages, format = 'markdown', title = '对话记录') {
    let content, filename, mimeType;
    const timestamp = new Date().toISOString().split('T')[0];

    switch (format) {
        case 'json':
            content = exportAsJSON(messages, title);
            filename = `${title}_${timestamp}.json`;
            mimeType = 'application/json';
            break;
        case 'txt':
            content = exportAsText(messages, title);
            filename = `${title}_${timestamp}.txt`;
            mimeType = 'text/plain';
            break;
        case 'markdown':
        default:
            content = exportAsMarkdown(messages, title);
            filename = `${title}_${timestamp}.md`;
            mimeType = 'text/markdown';
            break;
    }

    downloadFile(content, filename, mimeType);
}

export default {
    exportAsMarkdown,
    exportAsJSON,
    exportAsText,
    downloadFile,
    exportConversation
};
