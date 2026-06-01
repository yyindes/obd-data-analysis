import { useState, useEffect } from 'react';
import OrganizationManage from '../OrganizationManage';
import UserManage from './UserManage';
import { Building2, Users, Layers, UserCircle } from 'lucide-react';
import { organizationAPI } from '../../services/api';

export default function OrgUserManage() {
    const [activeTab, setActiveTab] = useState('org');
    const [stats, setStats] = useState({ deptCount: 0, empCount: 0, level1Count: 0 });

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const [deptRes, empRes] = await Promise.all([
                    organizationAPI.getDepartments(),
                    organizationAPI.getEmployees()
                ]);

                const depts = deptRes.data || [];
                const emps = empRes.data?.employees || [];
                const level1 = depts.filter(d => !d.parent_id || d.parent_id === 'dept-company').length;

                setStats({
                    deptCount: depts.length,
                    empCount: emps.length,
                    level1Count: level1
                });
            } catch (error) {
                console.error("Failed to fetch stats", error);
            }
        };
        fetchStats();
    }, []);

    return (
        <div className="space-y-4">
            {/* Page Header with Compact Gradient Design */}
            <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-cyan-600 to-green-600 rounded-2xl p-3 sm:p-4 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
                {/* Background Pattern */}
                <div className="absolute inset-0 bg-grid-white/10 opacity-50" />

                {/* Left: Title & Stats */}
                <div className="relative z-10 flex items-center gap-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-white/20 backdrop-blur-md rounded-lg shadow-inner border border-white/10">
                            <Users size={22} className="text-white" />
                        </div>
                        <div>
                            <h1 className="text-lg sm:text-xl font-bold text-white tracking-wide shadow-black/5 text-shadow">组织与人员管理</h1>
                        </div>
                    </div>

                    {/* Stats Divider & Info (Visible on larger screens) */}
                    <div className="hidden md:flex items-center gap-4 text-blue-50 text-sm font-medium border-l border-white/20 pl-6 h-8">
                        <div className="flex items-center gap-2" title="部门总数">
                            <Layers size={14} className="text-blue-100" />
                            <span><span className="font-bold text-white mr-1">{stats.deptCount}</span>个部门</span>
                        </div>
                        <div className="w-px h-3 bg-white/20"></div>
                        <div className="flex items-center gap-2" title="员工总数">
                            <UserCircle size={14} className="text-blue-100" />
                            <span><span className="font-bold text-white mr-1">{stats.empCount}</span>名员工</span>
                        </div>
                        <div className="w-px h-3 bg-white/20"></div>
                        <div className="flex items-center gap-2" title="一级部门">
                            <Building2 size={14} className="text-blue-100" />
                            <span><span className="font-bold text-white mr-1">{stats.level1Count}</span>个一级部门</span>
                        </div>
                    </div>
                </div>

                {/* Right: Section Buttons */}
                <div className="relative z-10 flex items-center gap-3">
                    <button
                        onClick={() => setActiveTab('org')}
                        className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-medium text-sm transition-all border ${activeTab === 'org'
                            ? 'bg-white text-blue-600 border-white shadow-md'
                            : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                            }`}
                    >
                        <Building2 size={16} />
                        组织架构
                    </button>
                    <button
                        onClick={() => setActiveTab('users')}
                        className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-medium text-sm transition-all border ${activeTab === 'users'
                            ? 'bg-white text-blue-600 border-white shadow-md'
                            : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                            }`}
                    >
                        <Users size={16} />
                        用户管理
                    </button>
                </div>
            </div>

            {/* Content Area - No animation to prevent jitter */}
            <div className="min-h-[calc(100vh-200px)]">
                {activeTab === 'org' ? (
                    <OrganizationManage isEmbedded={true} />
                ) : (
                    <UserManage isEmbedded={true} />
                )}
            </div>
        </div>
    );
}
