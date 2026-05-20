import React, { useState, useEffect } from 'react';
import { Users, LayoutDashboard, CreditCard, Shield, Activity, Settings, HeadphonesIcon, FileText, Router, Bell, CheckCircle2, XCircle, AlertTriangle, ShieldAlert } from 'lucide-react';
import { API_URL } from '../config';

const SidebarItem = ({ icon, label, isActive, onClick }) => (
    <div onClick={onClick} style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', cursor: 'pointer',
        backgroundColor: isActive ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
        borderLeft: `3px solid ${isActive ? '#3b82f6' : 'transparent'}`,
        color: isActive ? '#fff' : '#8e8e93', transition: 'all 0.2s'
    }}>
        {icon}
        <span style={{ fontWeight: isActive ? '600' : '400', fontSize: 14 }}>{label}</span>
    </div>
);

export const AdminDashboard = ({ token, onClose }) => {
    const [activeTab, setActiveTab] = useState('analytics');
    const [loading, setLoading] = useState(false);

    // State for tabs
    const [adminStats, setAdminStats] = useState(null);
    const [users, setUsers] = useState([]);
    const [subs, setSubs] = useState(null);
    const [routing, setRouting] = useState(null);
    const [security, setSecurity] = useState(null);
    const [compliance, setCompliance] = useState(null);
    const [support, setSupport] = useState(null);
    const [config, setConfig] = useState(null);
    const [billing, setBilling] = useState(null);

    const fetchGeneric = async (endpoint, setter) => {
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/api/admin/${endpoint}`, { headers: { Authorization: `Bearer ${token}` } });
            const data = await res.json();
            if (res.ok) setter(data);
        } catch (err) { console.error(err); }
        setLoading(false);
    };

    const fetchStats = () => fetchGeneric('stats', setAdminStats);
    const fetchUsers = () => fetchGeneric('users', (data) => setUsers(data.users));

    useEffect(() => {
        const timeoutId = window.setTimeout(() => {
            if (activeTab === 'analytics') fetchStats();
            if (activeTab === 'users') fetchUsers();
            if (activeTab === 'subs') fetchGeneric('subscriptions', setSubs);
            if (activeTab === 'routing') fetchGeneric('routing', setRouting);
            if (activeTab === 'security') fetchGeneric('security', setSecurity);
            if (activeTab === 'compliance') fetchGeneric('compliance', setCompliance);
            if (activeTab === 'support') fetchGeneric('support', setSupport);
            if (activeTab === 'config') fetchGeneric('config', setConfig);
            if (activeTab === 'billing') fetchGeneric('billing', setBilling);
        }, 0);

        return () => window.clearTimeout(timeoutId);
    }, [activeTab]);

    const updateUser = async (id, action) => {
        try {
            const res = await fetch(`${API_URL}/api/admin/users/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ action })
            });
            if (res.ok) fetchUsers();
        } catch (err) { console.error('Failed to update user', err); }
    };

    const renderAnalytics = () => (
        <div className="admin-stats" style={{ padding: 30 }}>
            <h2>Network & Call Performance</h2>
            {loading && <div className="loading-spinner"></div>}
            {!loading && adminStats && (
                <>
                    <div className="stats-grid">
                        <div className="stat-card"><h3>Total Calls</h3><div className="value">{adminStats.totalCalls}</div></div>
                        <div className="stat-card"><h3>Total Users</h3><div className="value">{adminStats.totalUsers}</div></div>
                        <div className="stat-card"><h3>Total Minutes</h3><div className="value">{adminStats.totalMinutes}m</div></div>
                        <div className="stat-card"><h3>Avg Duration</h3><div className="value">{adminStats.avgDurationSeconds}s</div></div>
                    </div>
                    {adminStats.routeBreakdown && (
                        <div className="stat-card" style={{ marginTop: 20 }}>
                            <h3>Route Breakdown</h3>
                            <div style={{ display: 'flex', gap: 20, marginTop: 10 }}>
                                <div>P2P Direct: <span className="value" style={{ fontSize: 20 }}>{adminStats.routeBreakdown.p2p}</span></div>
                                <div>TURN Relay: <span className="value" style={{ fontSize: 20 }}>{adminStats.routeBreakdown.turn}</span></div>
                                <div>SFU Server: <span className="value" style={{ fontSize: 20 }}>{adminStats.routeBreakdown.sfu}</span></div>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );

    const renderUsers = () => (
        <div style={{ padding: 30, color: 'white', flex: 1, overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h2>User Management</h2>
                <button style={{ padding: '8px 16px', background: '#3b82f6', border: 'none', borderRadius: 8, color: 'white', cursor: 'pointer' }} onClick={fetchUsers}>Refresh</button>
            </div>
            {loading ? <div className="loading-spinner"></div> : (
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid #333', color: '#8e8e93' }}>
                            <th style={{ padding: 12 }}>Username / Telly ID</th>
                            <th style={{ padding: 12 }}>Email</th>
                            <th style={{ padding: 12 }}>Status</th>
                            <th style={{ padding: 12 }}>Verified</th>
                            <th style={{ padding: 12 }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map(u => (
                            <tr key={u.id} style={{ borderBottom: '1px solid #222' }}>
                                <td style={{ padding: 12 }}>
                                    <div style={{ fontWeight: 600 }}>{u.username} {u.isAdmin && <span style={{ fontSize: 10, background: '#eab308', color: 'black', padding: '2px 6px', borderRadius: 4, marginLeft: 8 }}>ADMIN</span>}</div>
                                    <div style={{ fontSize: 12, color: '#8e8e93' }}>@{u.tellyId}</div>
                                </td>
                                <td style={{ padding: 12, color: '#aaa', fontSize: 13 }}>{u.email || '-'}</td>
                                <td style={{ padding: 12 }}>
                                    <span style={{
                                        fontSize: 12, padding: '4px 8px', borderRadius: 12,
                                        background: u.status === 'ACTIVE' ? 'rgba(34, 197, 94, 0.2)' : u.status === 'SUSPENDED' ? 'rgba(234, 179, 8, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                                        color: u.status === 'ACTIVE' ? '#4ade80' : u.status === 'SUSPENDED' ? '#facc15' : '#f87171'
                                    }}>{u.status}</span>
                                </td>
                                <td style={{ padding: 12 }}>
                                    {u.isVerified ? <CheckCircle2 color="#4ade80" size={18} /> : <XCircle color="#8e8e93" size={18} />}
                                </td>
                                <td style={{ padding: 12 }}>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        {u.status !== 'DELETED' && (
                                            <>
                                                <button onClick={() => updateUser(u.id, u.status === 'ACTIVE' ? 'suspend' : 'activate')} style={{ padding: '6px 10px', background: 'transparent', border: '1px solid #444', color: 'white', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}>
                                                    {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                                                </button>
                                                <button onClick={() => updateUser(u.id, u.isVerified ? 'unverify' : 'verify')} style={{ padding: '6px 10px', background: 'transparent', border: '1px solid #444', color: 'white', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}>
                                                    {u.isVerified ? 'Unverify' : 'Verify'}
                                                </button>
                                                <button onClick={() => { if (window.confirm('Delete user permanently?')) updateUser(u.id, 'delete') }} style={{ padding: '6px 10px', background: '#ef4444', border: 'none', color: 'white', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}>
                                                    Delete
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );

    const renderSubscriptions = () => (
        <div style={{ padding: 30, color: 'white', flex: 1, overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h2>Subscriptions & Packages</h2>
                <button style={{ padding: '8px 16px', background: '#3b82f6', border: 'none', borderRadius: 8, color: 'white', cursor: 'pointer' }} onClick={() => fetchGeneric('subscriptions', setSubs)}>Refresh</button>
            </div>
            {subs?.totalRevenue > 0 && (
                <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: 20, borderRadius: 12, marginBottom: 20, border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                    <div style={{ color: '#10b981', fontSize: 13, fontWeight: 'bold' }}>Total Revenue</div>
                    <div style={{ fontSize: 28, fontWeight: 'bold', color: '#10b981' }}>KSh {subs.totalRevenue.toLocaleString()}</div>
                </div>
            )}
            <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
                {subs?.plans?.map(p => (
                    <div key={p.id} style={{ background: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 12, border: '1px solid #333' }}>
                        <div style={{ fontSize: 18, fontWeight: 'bold' }}>{p.name}</div>
                        <div style={{ color: '#8e8e93', fontSize: 13, marginTop: 4 }}>{p.id}</div>
                        <div style={{ color: '#3b82f6', fontSize: 20, margin: '10px 0' }}>KSh {p.totalRevenue}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 15, paddingTop: 15, borderTop: '1px solid #333' }}>
                            <div>
                                <div style={{ fontSize: 20, fontWeight: 'bold', color: '#4ade80' }}>{p.activeUsers}</div>
                                <div style={{ fontSize: 12, color: '#8e8e93' }}>Active</div>
                            </div>
                            <div>
                                <div style={{ fontSize: 20, fontWeight: 'bold' }}>{p.totalSubscribers}</div>
                                <div style={{ fontSize: 12, color: '#8e8e93' }}>Total</div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    const renderRouting = () => (
        <div style={{ padding: 30, color: 'white', flex: 1, overflowY: 'auto' }}>
            <h2>Network Routing Console</h2>
            <div style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid #3b82f6', padding: 15, borderRadius: 8, marginBottom: 20 }}>
                <strong>Active Strategy:</strong> {routing?.activeRoute}
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                    <tr style={{ borderBottom: '1px solid #333', color: '#8e8e93' }}>
                        <th style={{ padding: 12 }}>Node Region</th>
                        <th style={{ padding: 12 }}>Type</th>
                        <th style={{ padding: 12 }}>Uptime</th>
                        <th style={{ padding: 12 }}>Latency</th>
                        <th style={{ padding: 12 }}>Status</th>
                        <th style={{ padding: 12 }}>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {routing?.nodes?.map(n => (
                        <tr key={n.id} style={{ borderBottom: '1px solid #222' }}>
                            <td style={{ padding: 12 }}>{n.region}</td>
                            <td style={{ padding: 12 }}>{n.type}</td>
                            <td style={{ padding: 12, color: '#4ade80' }}>{n.health}</td>
                            <td style={{ padding: 12 }}>{n.latency}</td>
                            <td style={{ padding: 12 }}>{n.status}</td>
                            <td style={{ padding: 12 }}>
                                <button style={{ padding: '6px 12px', background: 'transparent', border: '1px solid #555', color: 'white', borderRadius: 4 }}>Restart Node</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    const renderSecurity = () => (
        <div style={{ padding: 30, color: 'white', flex: 1, overflowY: 'auto' }}>
            <h2>Security & Fraud Prevention</h2>
            <p style={{ color: '#8e8e93' }}>Flagged users exhibiting abnormal calling patterns.</p>
            {security?.flaggedUsers?.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#4ade80' }}>
                    <ShieldAlert size={48} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
                    No high-risk activity detected.
                </div>
            ) : (
                <div style={{ display: 'grid', gap: 15, marginTop: 20 }}>
                    {security?.flaggedUsers?.map(u => (
                        <div key={u.id} style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: 15, borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <div style={{ fontWeight: 'bold', fontSize: 16 }}>{u.username} <span style={{ color: '#ef4444', fontSize: 12, marginLeft: 8 }}>[{u.riskScore} RISK]</span></div>
                                <div style={{ color: '#fca5a5', fontSize: 13, marginTop: 4 }}>Trigger: {u.reason}</div>
                            </div>
                            <button onClick={() => updateUser(u.id, 'suspend')} style={{ padding: '8px 16px', background: '#ef4444', border: 'none', color: 'white', borderRadius: 8, cursor: 'pointer' }}>Suspend Account</button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    const renderCompliance = () => (
        <div style={{ padding: 30, color: 'white', flex: 1, overflowY: 'auto' }}>
            <h2>Compliance & Abuse Reports</h2>
            <div style={{ display: 'grid', gap: 15, marginTop: 20 }}>
                {compliance?.reports?.map(r => (
                    <div key={r.id} style={{ background: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 8, borderLeft: `4px solid ${r.status === 'Resolved' ? '#4ade80' : '#f59e0b'}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div style={{ fontWeight: 'bold' }}>Ticket {r.id} <span style={{ color: '#8e8e93', fontWeight: 'normal' }}>— Target: {r.targetUsername}</span></div>
                            <div style={{ fontSize: 12, color: '#8e8e93' }}>{new Date(r.timestamp).toLocaleString()}</div>
                        </div>
                        <div style={{ marginTop: 10 }}>Reason: {r.reason}</div>
                        <div style={{ marginTop: 15, display: 'flex', gap: 10 }}>
                            <button style={{ padding: '6px 12px', background: '#3b82f6', border: 'none', color: 'white', borderRadius: 4 }}>View Details</button>
                            <button style={{ padding: '6px 12px', background: 'transparent', border: '1px solid #555', color: 'white', borderRadius: 4 }}>Mark Resolved</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    const renderSupport = () => (
        <div style={{ padding: 30, color: 'white', flex: 1, overflowY: 'auto' }}>
            <h2>Customer Support Ticketing</h2>
            <div style={{ display: 'grid', gap: 15, marginTop: 20 }}>
                {support?.tickets?.map(t => (
                    <div key={t.id} style={{ background: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 8, borderLeft: `4px solid ${t.priority === 'High' ? '#ef4444' : '#3b82f6'}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div style={{ fontWeight: 'bold' }}>{t.id} <span style={{ color: '#8e8e93', fontWeight: 'normal' }}>— User: {t.user}</span></div>
                            <div style={{ fontSize: 12, color: '#8e8e93' }}>{new Date(t.timestamp).toLocaleString()}</div>
                        </div>
                        <div style={{ marginTop: 10 }}>Issue: {t.issue}</div>
                        <div style={{ marginTop: 15, display: 'flex', gap: 10 }}>
                            <button style={{ padding: '6px 12px', background: '#3b82f6', border: 'none', color: 'white', borderRadius: 4 }}>Reply to User</button>
                            <button style={{ padding: '6px 12px', background: 'transparent', border: '1px solid #555', color: 'white', borderRadius: 4 }}>Close Ticket</button>
                        </div>
                    </div>
                ))}
            </div>
            <button style={{ marginTop: 20, padding: '10px 20px', background: '#222', border: 'none', color: 'white', borderRadius: 8 }}>View Archived Tickets</button>
        </div>
    );

    const renderConfig = () => (
        <div style={{ padding: 30, color: 'white', flex: 1, overflowY: 'auto' }}>
            <h2>System Configuration</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 15, marginTop: 20 }}>
                {config?.settings?.map(s => (
                    <div key={s.id} style={{ background: 'rgba(255,255,255,0.05)', padding: '15px 20px', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                            <div style={{ fontWeight: 'bold' }}>{s.key}</div>
                            <div style={{ fontSize: 13, color: '#8e8e93', marginTop: 4 }}>{s.description}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                            <input type="text" defaultValue={s.value} style={{ background: '#000', border: '1px solid #444', color: 'white', padding: '6px 12px', borderRadius: 4, width: 200 }} />
                            <button style={{ padding: '6px 12px', background: 'transparent', border: '1px solid #3b82f6', color: '#3b82f6', borderRadius: 4 }}>Save</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    const renderBilling = () => (
        <div style={{ padding: 30, color: 'white', flex: 1, overflowY: 'auto' }}>
            <h2>Billing & Payments</h2>
            {billing?.revenue && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 15, marginTop: 20 }}>
                    <div style={{ background: 'rgba(59, 130, 246, 0.1)', padding: 20, borderRadius: 8, border: '1px solid #3b82f6' }}>
                        <div style={{ color: '#3b82f6', fontSize: 13, fontWeight: 'bold' }}>Revenue Today</div>
                        <div style={{ fontSize: 24, fontWeight: 'bold', marginTop: 8 }}>{billing.revenue.today}</div>
                    </div>
                    <div style={{ background: 'rgba(74, 222, 128, 0.1)', padding: 20, borderRadius: 8, border: '1px solid #4ade80' }}>
                        <div style={{ color: '#4ade80', fontSize: 13, fontWeight: 'bold' }}>Revenue This Month</div>
                        <div style={{ fontSize: 24, fontWeight: 'bold', marginTop: 8 }}>{billing.revenue.thisMonth}</div>
                    </div>
                    <div style={{ background: 'rgba(255, 255, 255, 0.05)', padding: 20, borderRadius: 8, border: '1px solid #333' }}>
                        <div style={{ color: '#8e8e93', fontSize: 13, fontWeight: 'bold' }}>Active Gateway</div>
                        <div style={{ fontSize: 18, marginTop: 8 }}>{billing.revenue.activeGateway}</div>
                    </div>
                </div>
            )}
            <h3 style={{ marginTop: 30, fontSize: 16 }}>Recent Transactions</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', marginTop: 10 }}>
                <thead>
                    <tr style={{ borderBottom: '1px solid #333', color: '#8e8e93' }}>
                        <th style={{ padding: 12 }}>TXN ID</th>
                        <th style={{ padding: 12 }}>User</th>
                        <th style={{ padding: 12 }}>Amount</th>
                        <th style={{ padding: 12 }}>Product</th>
                        <th style={{ padding: 12 }}>Status</th>
                        <th style={{ padding: 12 }}>Time</th>
                    </tr>
                </thead>
                <tbody>
                    {billing?.transactions?.map(t => (
                        <tr key={t.id} style={{ borderBottom: '1px solid #222' }}>
                            <td style={{ padding: 12, fontWeight: 'bold' }}>{t.id}</td>
                            <td style={{ padding: 12 }}>{t.user}</td>
                            <td style={{ padding: 12 }}>{t.amount}</td>
                            <td style={{ padding: 12 }}>{t.plan}</td>
                            <td style={{ padding: 12 }}>
                                <span style={{ padding: '4px 8px', borderRadius: 4, fontSize: 11, background: t.status === 'Completed' ? 'rgba(74, 222, 128, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: t.status === 'Completed' ? '#4ade80' : '#ef4444' }}>
                                    {t.status}
                                </span>
                            </td>
                            <td style={{ padding: 12, color: '#8e8e93', fontSize: 12 }}>{new Date(t.timestamp).toLocaleString()}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    return (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: '#000', display: 'flex', zIndex: 100 }}>
            {/* Sidebar UI Shell */}
            <div style={{ width: 260, backgroundColor: '#111', borderRight: '1px solid #222', display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '24px 20px', borderBottom: '1px solid #222' }}>
                    <div style={{ color: 'white', fontSize: 20, fontWeight: 800, letterSpacing: 1 }}>TELLY ADMIN</div>
                    <div style={{ color: '#8e8e93', fontSize: 12, marginTop: 4 }}>Enterprise Dashboard</div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
                    <SidebarItem icon={<LayoutDashboard size={20} />} label="Analytics & Reports" isActive={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} />
                    <SidebarItem icon={<Users size={20} />} label="User Management" isActive={activeTab === 'users'} onClick={() => setActiveTab('users')} />
                    <SidebarItem icon={<CreditCard size={20} />} label="Billing & Payments" isActive={activeTab === 'billing'} onClick={() => setActiveTab('billing')} />
                    <SidebarItem icon={<FileText size={20} />} label="Subscriptions" isActive={activeTab === 'subs'} onClick={() => setActiveTab('subs')} />
                    <SidebarItem icon={<Router size={20} />} label="Network Routing" isActive={activeTab === 'routing'} onClick={() => setActiveTab('routing')} />
                    <SidebarItem icon={<Shield size={20} />} label="Security & Fraud" isActive={activeTab === 'security'} onClick={() => setActiveTab('security')} />
                    <SidebarItem icon={<AlertTriangle size={20} />} label="Compliance & Abuse" isActive={activeTab === 'compliance'} onClick={() => setActiveTab('compliance')} />
                    <SidebarItem icon={<HeadphonesIcon size={20} />} label="Customer Support" isActive={activeTab === 'support'} onClick={() => setActiveTab('support')} />
                    <SidebarItem icon={<Settings size={20} />} label="System Config" isActive={activeTab === 'config'} onClick={() => setActiveTab('config')} />
                </div>

                <div style={{ padding: 20, borderTop: '1px solid #222' }}>
                    <button onClick={onClose} style={{ width: '100%', padding: '10px', background: 'transparent', border: '1px solid #444', color: 'white', borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                        <LayoutDashboard size={16} /> Exit Admin
                    </button>
                </div>
            </div>

            {/* Main Content Area */}
            <div style={{ flex: 1, backgroundColor: '#0a0a0a', overflowY: 'auto' }}>
                {activeTab === 'analytics' && renderAnalytics()}
                {activeTab === 'users' && renderUsers()}
                {activeTab === 'subs' && renderSubscriptions()}
                {activeTab === 'routing' && renderRouting()}
                {activeTab === 'security' && renderSecurity()}
                {activeTab === 'compliance' && renderCompliance()}
                {activeTab === 'support' && renderSupport()}
                {activeTab === 'config' && renderConfig()}
                {activeTab === 'billing' && renderBilling()}
            </div>
        </div>
    );
};
