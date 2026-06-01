import { useState, useEffect } from 'react';
import WebsiteLayout from '../../components/website/WebsiteLayout';
import { websiteAPI } from '../../services/api';
import { NEWS_CATEGORIES } from '../../config/website';
import { DEFAULT_SERVICES, DEFAULT_BANNERS } from '../../constants/website-demo';

// Sub-components
import HomeBanner from '../../components/website/home/HomeBanner';
import HomeNews from '../../components/website/home/HomeNews';
import HomeServices from '../../components/website/home/HomeServices';
import HomeDisclosure from '../../components/website/home/HomeDisclosure';
import HomeAbout from '../../components/website/home/HomeAbout';

export default function WebsiteHome() {
    // Data State
    const [banners, setBanners] = useState([]);
    const [news, setNews] = useState([]);
    const [disclosures, setDisclosures] = useState([]);
    const [services, setServices] = useState([]);

    // UI State
    const [activeDisclosureTab, setActiveDisclosureTab] = useState('procurement');
    const [loading, setLoading] = useState(true);

    // Fetch Data
    useEffect(() => {
        const loadData = async () => {
            setLoading(true);

            const fetchBanners = async () => {
                try {
                    const res = await websiteAPI.getBanners();
                    if (res?.data?.length > 0) {
                        setBanners(res.data.map(b => ({
                            id: b.id,
                            title: b.title,
                            subtitle: b.subtitle,
                            image: b.image_url,
                            link: b.link
                        })));
                    } else {
                        setBanners(DEFAULT_BANNERS);
                    }
                } catch {
                    setBanners(DEFAULT_BANNERS);
                }
            };

            const fetchServices = async () => {
                try {
                    const res = await websiteAPI.getPage('home-services');
                    if (res?.data?.content) {
                        const parsed = JSON.parse(res.data.content);
                        if (Array.isArray(parsed) && parsed.length > 0) {
                            setServices(parsed.map(s => ({
                                ...s,
                                icon: s.icon || 'Microscope',
                                color: s.color || 'from-blue-600 to-cyan-500'
                            })));
                        } else {
                            setServices(DEFAULT_SERVICES);
                        }
                    } else {
                        setServices(DEFAULT_SERVICES);
                    }
                } catch {
                    setServices(DEFAULT_SERVICES);
                }
            };

            const fetchNews = async () => {
                try {
                    const res = await websiteAPI.getNews({ limit: 10 });
                    if (res?.data?.data && Array.isArray(res.data.data)) {
                        setNews(res.data.data.map(n => ({
                            id: n.id,
                            category: n.category,
                            categoryLabel: NEWS_CATEGORIES.find(c => c.id === n.category)?.label || n.category,
                            title: n.title,
                            date: n.publish_date ? new Date(n.publish_date).toISOString().split('T')[0] : '',
                            image: n.image_url || 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=600',
                        })));
                    }
                } catch (error) {
                    console.error('Failed to load news', error);
                }
            };

            const fetchDisclosures = async () => {
                try {
                    const res = await websiteAPI.getDisclosures({ limit: 100 });
                    const data = (res?.data?.data || res?.data || []);
                    setDisclosures(data.map(d => ({
                        id: d.id,
                        title: d.title,
                        date: d.publish_date ? new Date(d.publish_date).toISOString().split('T')[0] : '',
                        type: d.type,
                        status: d.status
                    })));
                } catch (error) {
                    console.error('Failed to load disclosures', error);
                }
            };

            await Promise.all([
                fetchBanners(),
                fetchServices(),
                fetchNews(),
                fetchDisclosures()
            ]);

            setLoading(false);
        };

        loadData();
    }, []);

    return (
        <WebsiteLayout>
            <HomeBanner banners={banners} loading={loading} />
            <HomeNews news={news} loading={loading} />
            <HomeServices services={services} loading={loading} />
            <HomeDisclosure
                disclosures={disclosures}
                activeTab={activeDisclosureTab}
                onTabChange={setActiveDisclosureTab}
                loading={loading}
            />
            <HomeAbout />
        </WebsiteLayout>
    );
}
