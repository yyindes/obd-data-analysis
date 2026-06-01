import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { websiteAPI } from '../../services/api';

/**
 * SEO管理组件
 * 动态设置页面的title、description、keywords
 */
export default function SEOHead({
    title,
    description,
    keywords,
    pageType = 'default',
    autoFetch = true,
    siteConfig = null // 新增 props 源
}) {
    const location = useLocation();
    const [seoConfig, setSeoConfig] = useState(null);

    // 获取SEO配置
    useEffect(() => {
        if (!autoFetch) return;

        const fetchSEO = async () => {
            try {
                const res = await websiteAPI.getPage('seo-config');
                if (res?.data?.content) {
                    const config = JSON.parse(res.data.content);
                    setSeoConfig(config);
                }
            } catch {
                // 使用默认值
            }
        };
        fetchSEO();
    }, [autoFetch]);

    // 应用SEO设置
    useEffect(() => {
        // 优先使用传入的 siteConfig，否则使用默认值
        const companyName = siteConfig?.name || '成都机动车环保技术有限公司';

        // 确定当前页面的SEO配置
        let pageTitle = title;
        let pageDesc = description;
        let pageKeywords = keywords;

        // 如果有从API获取的配置，尝试匹配当前路径
        if (seoConfig) {
            const pathKey = location.pathname.replace('/website', '').replace(/^\//, '') || 'home';
            const pageConfig = seoConfig[pathKey] || seoConfig.default;

            if (pageConfig) {
                pageTitle = pageTitle || pageConfig.title;
                pageDesc = pageDesc || pageConfig.description;
                pageKeywords = pageKeywords || pageConfig.keywords;
            }
        }

        // 设置title: 官网首页只显示公司名，栏目页显示"栏目名称--公司名称"
        if (pageTitle) {
            document.title = `${pageTitle}--${companyName}`;
        } else {
            document.title = companyName;
        }

        // 设置meta description
        let descMeta = document.querySelector('meta[name="description"]');
        if (!descMeta) {
            descMeta = document.createElement('meta');
            descMeta.setAttribute('name', 'description');
            document.head.appendChild(descMeta);
        }
        descMeta.setAttribute('content', pageDesc || `${companyName}，依托国家级重点实验室，致力于移动源污染防治技术研究、检验检测服务及环境大数据分析。`);

        // 设置meta keywords
        let keywordsMeta = document.querySelector('meta[name="keywords"]');
        if (!keywordsMeta) {
            keywordsMeta = document.createElement('meta');
            keywordsMeta.setAttribute('name', 'keywords');
            document.head.appendChild(keywordsMeta);
        }
        keywordsMeta.setAttribute('content', pageKeywords || '机动车环保,排放检测,移动源污染,环保技术,检验检测');

        // 设置Open Graph
        const setOGMeta = (property, content) => {
            let meta = document.querySelector(`meta[property="${property}"]`);
            if (!meta) {
                meta = document.createElement('meta');
                meta.setAttribute('property', property);
                document.head.appendChild(meta);
            }
            meta.setAttribute('content', content);
        };

        setOGMeta('og:title', document.title);
        setOGMeta('og:description', pageDesc || '');
        setOGMeta('og:type', pageType === 'article' ? 'article' : 'website');
        setOGMeta('og:url', window.location.href);

    }, [title, description, keywords, location.pathname, seoConfig, pageType, siteConfig]);

    // 此组件不渲染任何内容
    return null;
}

/**
 * 文章详情SEO包装
 */
export function ArticleSEO({ article }) {
    if (!article) return null;

    return (
        <SEOHead
            title={article.title}
            description={article.summary || article.title}
            pageType="article"
            autoFetch={false}
        />
    );
}
