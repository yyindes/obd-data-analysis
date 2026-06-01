import { useRef, useEffect, useCallback } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { uploadAPI } from '../../services/api';
import toast from 'react-hot-toast';

/**
 * 增强版富文本编辑器
 * 支持：
 * - 粘贴图片自动上传 (Ctrl+V)
 * - 拖拽图片自动上传
 * - 工具栏图片按钮选择上传
 */
export default function RichEditor({ value, onChange, placeholder, style, onImageUpload }) {
    const quillRef = useRef(null);
    const fileInputRef = useRef(null);

    // 图片上传处理
    const handleImageUpload = useCallback(async (file) => {
        if (!file || !file.type.startsWith('image/')) {
            toast.error('请选择图片文件');
            return null;
        }

        // 文件大小限制 5MB
        if (file.size > 5 * 1024 * 1024) {
            toast.error('图片大小不能超过5MB');
            return null;
        }

        try {
            toast.loading('正在上传图片...', { id: 'img-upload' });
            const res = await uploadAPI.uploadFile(file);
            toast.success('图片上传成功', { id: 'img-upload' });

            if (onImageUpload) {
                onImageUpload(res.data.url);
            }

            return res.data.url;
        } catch (error) {
            console.error('图片上传失败:', error);
            toast.error('图片上传失败', { id: 'img-upload' });
            return null;
        }
    }, [onImageUpload]);

    // 插入图片到编辑器
    const insertImage = useCallback((url) => {
        const quill = quillRef.current?.getEditor();
        if (!quill || !url) return;

        const range = quill.getSelection(true);
        quill.insertEmbed(range.index, 'image', url);
        quill.setSelection(range.index + 1);
    }, []);

    // 清理 Word/HTML 格式
    const cleanWordHtml = useCallback((html) => {
        if (!html) return '';

        // 移除 MS Office 特殊标签和属性
        let cleaned = html
            // 移除 MS Office XML 标签
            .replace(/<o:p[^>]*>[\s\S]*?<\/o:p>/gi, '')
            .replace(/<w:[^>]*>[\s\S]*?<\/w:[^>]*>/gi, '')
            .replace(/<m:[^>]*>[\s\S]*?<\/m:[^>]*>/gi, '')
            .replace(/<!\[if[^>]*>[\s\S]*?<!\[endif\]>/gi, '')
            // 移除 XML 命名空间声明
            .replace(/<\?xml[^>]*>/gi, '')
            .replace(/<\/?[ovwxp]:[^>]*>/gi, '')
            // 移除 class 属性（保留链接和标题）
            .replace(/class="[^"]*"/gi, '')
            .replace(/class='[^']*'/gi, '')
            // 移除 MS Office style 属性
            .replace(/style="[^"]*mso-[^"]*"/gi, '')
            // 简化其他 style 属性
            .replace(/style="[^"]*"/gi, (match) => {
                // 保留基本样式：text-align, font-weight, font-style
                const allowedProps = ['text-align', 'font-weight', 'font-style', 'text-decoration'];
                const styles = match.match(/style="([^"]*)"/)?.[1] || '';
                const filtered = styles.split(';')
                    .filter(s => allowedProps.some(prop => s.trim().startsWith(prop)))
                    .join(';');
                return filtered ? `style="${filtered}"` : '';
            })
            // 移除空的 span 标签
            .replace(/<span[^>]*>\s*<\/span>/gi, '')
            // 移除空的段落（但保留换行）
            .replace(/<p[^>]*>\s*<\/p>/gi, '<p><br></p>')
            // 转换 Word 的换行
            .replace(/<br\s*\/?>/gi, '<br>')
            // 移除多余的空白
            .replace(/\s{2,}/g, ' ')
            // 移除 font 标签（改用 span）
            .replace(/<\/?font[^>]*>/gi, '')
            // 移除 lang 属性
            .replace(/lang="[^"]*"/gi, '')
            // 移除 data-* 属性
            .replace(/data-[a-z-]*="[^"]*"/gi, '');

        return cleaned.trim();
    }, []);

    // 处理粘贴事件
    const handlePaste = useCallback(async (e) => {
        const clipboardData = e.clipboardData;
        if (!clipboardData) return;

        const items = clipboardData.items;

        // 1. 首先检查是否有图片文件 (截图/文件复制)
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.startsWith('image/')) {
                e.preventDefault();
                e.stopPropagation();

                const file = items[i].getAsFile();
                const url = await handleImageUpload(file);
                if (url) {
                    insertImage(url);
                }
                return;
            }
        }

        // 2. 检查是否有 HTML 内容 (网页/Word复制)
        const htmlData = clipboardData.getData('text/html');
        if (htmlData) {
            e.preventDefault();
            e.stopPropagation();

            let cleanedHtml = cleanWordHtml(htmlData);

            // 处理远程图片
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = cleanedHtml;
            const images = tempDiv.getElementsByTagName('img');
            const remoteImages = Array.from(images).filter(img => {
                const src = img.getAttribute('src');
                return src && src.startsWith('http') && !src.includes(window.location.origin);
            });

            if (remoteImages.length > 0) {
                const toastId = toast.loading(`正在保存 ${remoteImages.length} 张远程图片到本地...`, { id: 'remote-img' });
                try {
                    const processImages = remoteImages.map(async (img) => {
                        const src = img.getAttribute('src');
                        try {
                            const res = await uploadAPI.fetchUrl(src);
                            if (res.data.url) {
                                img.setAttribute('src', res.data.url);
                                // 同时移除 src 以外的尺寸属性，防止变形 (可选，视需求而定)
                                // img.removeAttribute('width');
                                // img.removeAttribute('height');
                            }
                        } catch (err) {
                            console.error('Failed to fetch image:', src, err);
                            // 失败则保留原链接
                        }
                    });

                    await Promise.all(processImages);
                    cleanedHtml = tempDiv.innerHTML;
                    toast.success('图片本地化完成', { id: 'remote-img' });
                } catch (err) {
                    toast.error('部分图片处理失败', { id: 'remote-img' });
                }
            }

            const quill = quillRef.current?.getEditor();
            if (quill) {
                const range = quill.getSelection(true) || { index: quill.getLength() };
                quill.clipboard.dangerouslyPasteHTML(range.index, cleanedHtml, 'user');
                // 稍微延时调整光标位置
                setTimeout(() => {
                    quill.setSelection(range.index + quill.clipboard.convert(cleanedHtml).length);
                }, 0);
            }
            return;
        }
    }, [handleImageUpload, insertImage, cleanWordHtml]);

    // 处理拖放事件
    const handleDrop = useCallback(async (e) => {
        e.preventDefault();
        e.stopPropagation();

        const files = e.dataTransfer?.files;
        if (!files || files.length === 0) return;

        for (let i = 0; i < files.length; i++) {
            if (files[i].type.startsWith('image/')) {
                const url = await handleImageUpload(files[i]);
                if (url) {
                    insertImage(url);
                }
            }
        }
    }, [handleImageUpload, insertImage]);

    const handleDragOver = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
    }, []);

    // 工具栏图片按钮处理
    const imageHandler = useCallback(() => {
        fileInputRef.current?.click();
    }, []);

    const handleFileSelect = useCallback(async (e) => {
        const file = e.target.files?.[0];
        if (file) {
            const url = await handleImageUpload(file);
            if (url) {
                insertImage(url);
            }
        }
        // 重置input以允许选择相同文件
        e.target.value = '';
    }, [handleImageUpload, insertImage]);

    // 初始化Quill配置
    useEffect(() => {
        const quill = quillRef.current?.getEditor();
        if (!quill) return;

        // 绑定工具栏图片按钮
        const toolbar = quill.getModule('toolbar');
        if (toolbar) {
            toolbar.addHandler('image', imageHandler);
        }

        // 获取编辑区域DOM
        const editorEl = quill.root;

        // 绑定粘贴事件
        editorEl.addEventListener('paste', handlePaste);

        // 绑定拖放事件
        editorEl.addEventListener('drop', handleDrop);
        editorEl.addEventListener('dragover', handleDragOver);

        return () => {
            editorEl.removeEventListener('paste', handlePaste);
            editorEl.removeEventListener('drop', handleDrop);
            editorEl.removeEventListener('dragover', handleDragOver);
        };
    }, [imageHandler, handlePaste, handleDrop, handleDragOver]);

    const modules = {
        toolbar: [
            [{ 'header': [1, 2, 3, false] }],
            ['bold', 'italic', 'underline', 'strike', 'blockquote'],
            [{ 'list': 'ordered' }, { 'list': 'bullet' }, { 'indent': '-1' }, { 'indent': '+1' }],
            ['link', 'image'],
            [{ 'color': [] }, { 'background': [] }],
            [{ 'align': [] }],
            ['clean']
        ],
    };

    const formats = [
        'header',
        'bold', 'italic', 'underline', 'strike', 'blockquote',
        'list', 'bullet', 'indent',
        'link', 'image',
        'color', 'background',
        'align'
    ];

    return (
        <div className="bg-white relative">
            {/* 隐藏的文件选择器 */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
            />

            <ReactQuill
                ref={quillRef}
                theme="snow"
                value={value || ''}
                onChange={onChange}
                modules={modules}
                formats={formats}
                placeholder={placeholder || '在此编辑内容，支持粘贴或拖拽图片...'}
                style={{ height: '400px', marginBottom: '50px', ...style }}
            />

            {/* 提示信息 */}
            <div className="absolute bottom-2 right-2 text-xs text-slate-400">
                支持 Ctrl+V 粘贴图片 / 拖拽图片上传
            </div>
        </div>
    );
}
