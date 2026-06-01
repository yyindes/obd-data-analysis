import { Link } from 'react-router-dom';
import { FileText, Users, Home } from 'lucide-react';
import SectionTitle from '../ui/SectionTitle';
import HomeAccordion from '../HomeAccordion';
import { DisclosureListSkeleton } from '../WebsiteSkeleton';

export default function HomeDisclosure({ disclosures, activeTab, onTabChange, loading }) {

    return (
        <section className="py-12 bg-white">
            <div className="max-w-[1440px] mx-auto px-4 md:px-8">
                <SectionTitle
                    tag="成都市"
                    title="国企重要信息发布"
                    align="left"
                    italic
                    decorativeLine
                />

                {loading ? (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 min-h-[400px]">
                        <DisclosureListSkeleton count={5} />
                    </div>
                ) : (
                    <HomeAccordion
                        tabs={[
                            { id: 'procurement', label: '项目招采', icon: FileText, color: 'text-red-500', bg: 'bg-red-50', activeBg: 'bg-red-600' },
                            { id: 'recruitment', label: '员工招聘', icon: Users, color: 'text-blue-500', bg: 'bg-blue-50', activeBg: 'bg-blue-600' },
                            { id: 'lease', label: '资产招租', icon: Home, color: 'text-orange-500', bg: 'bg-orange-50', activeBg: 'bg-orange-600' }
                        ]}
                        activeTabId={activeTab}
                        onTabChange={onTabChange}
                        data={disclosures.filter(d => d.type === activeTab).slice(0, 5)}
                        searchUrl="/website/disclosure"
                        renderHeader={(tab) => (
                            <div className="flex items-center px-8 py-6 border-b border-slate-100 bg-slate-50/50">
                                <div className="flex-1 font-bold text-lg text-slate-800">公告标题</div>
                                <div className="w-32 text-center font-bold text-slate-800">
                                    {tab.id === 'recruitment' ? '招聘环节' : tab.id === 'lease' ? '招租环节' : '招采环节'}
                                </div>
                                <div className="w-32 text-center font-bold text-slate-800">发布时间</div>
                            </div>
                        )}
                        renderItem={(item, idx, tab) => (
                            <Link
                                to={`/website/disclosure/${item.type}/${item.id}`}
                                key={item.id}
                                className="flex items-center px-4 py-4 hover:bg-slate-50 rounded-lg group transition-colors border-b border-slate-100 last:border-0"
                            >
                                <div className="flex-1 pr-8">
                                    <h4 className="text-slate-700 font-medium text-[15px] group-hover:text-blue-600 transition-colors line-clamp-1">
                                        <span className="mr-2 text-blue-600 font-bold">·</span>{item.title}
                                    </h4>
                                </div>
                                <div className="w-32 text-center shrink-0">
                                    <span className="text-slate-500 text-sm group-hover:text-blue-500">
                                        {item.status.replace('中', '')}公告
                                    </span>
                                </div>
                                <div className="w-32 text-center shrink-0">
                                    <span className="text-slate-500 text-sm group-hover:text-blue-500 font-mono">
                                        {item.date}
                                    </span>
                                </div>
                            </Link>
                        )}
                    />
                )}
            </div>
        </section>
    );
}
