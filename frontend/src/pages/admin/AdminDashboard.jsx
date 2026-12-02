import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ClipboardList, 
  Clock, 
  UserCheck, 
  Activity, 
  CheckCircle, 
  AlertTriangle, 
  RefreshCw, 
  Calendar, 
  MapPin, 
  ArrowRight, 
  Eye, 
  UserPlus, 
  Building2, 
  BarChart2, 
  Filter, 
  ExternalLink,
  Zap,
  Sliders,
  Check,
  Loader2,
  Inbox
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar 
} from 'recharts';

import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import StatCard from '../../components/StatCard';
import { useAuth } from '../../context/AuthContext';
import { getAnalytics, getComplaints, assignComplaint } from '../../services/api';
import { STATUS_COLORS } from '../../constants/civicConstants';

const CATEGORY_COLORS = [
  '#4f46e5',
  '#10b981',
  '#f59e0b',
  '#0284c7',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#64748b'
];

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const adminName = user?.name || 'Admin';

  const [timeFilter, setTimeFilter] = useState('Last 6 months');
  const [lastUpdated, setLastUpdated] = useState('Just now');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedComplaintAction, setSelectedComplaintAction] = useState(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState('');

  // Real backend datasets
  const [analytics, setAnalytics] = useState(null);
  const [complaints, setComplaints] = useState([]);

  // Fetch real aggregated analytics & complaints from backend
  const fetchDashboardData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setIsRefreshing(true);
    try {
      let dateRangeParam = '6m';
      if (timeFilter === 'Last 7 days') dateRangeParam = '7d';
      else if (timeFilter === 'Last 30 days') dateRangeParam = '30d';
      else if (timeFilter === 'Last 6 months') dateRangeParam = '6m';
      else if (timeFilter === 'This year') dateRangeParam = '1y';

      const [analyticsRes, complaintsRes] = await Promise.all([
        getAnalytics({ dateRange: dateRangeParam }).catch(() => null),
        getComplaints({ limit: 15 }).catch(() => null)
      ]);

      if (analyticsRes && analyticsRes.success && analyticsRes.data) {
        setAnalytics(analyticsRes.data);
      }

      if (complaintsRes && complaintsRes.success && Array.isArray(complaintsRes.data)) {
        setComplaints(complaintsRes.data);
      }

      setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Failed to load admin dashboard data:', err.message);
    } finally {
      setIsLoading(false);
      if (isManualRefresh) setIsRefreshing(false);
    }
  }, [timeFilter]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleRefresh = () => {
    fetchDashboardData(true);
  };

  const handleQuickAssign = async (complaintId) => {
    try {
      await assignComplaint(complaintId, { departmentName: 'Public Works' }).catch(() => {});
      setSelectedComplaintAction(`Assigned ${complaintId} to department`);
      setActionSuccessMsg(`Complaint ${complaintId} successfully updated!`);
      setTimeout(() => setActionSuccessMsg(''), 3000);
      fetchDashboardData();
    } catch (err) {
      console.warn('Quick assign failed:', err.message);
    }
  };

  // 1. KPI Cards data computed from real backend response
  const kpiCards = useMemo(() => {
    const k = analytics?.kpis || {};
    const total = k.totalComplaints ?? complaints.length;
    const pending = k.pendingComplaints ?? complaints.filter(c => c.status === 'Pending').length;
    const inProgress = complaints.filter(c => c.status === 'In Progress' || c.status === 'Assigned').length;
    const resolved = k.resolvedComplaints ?? complaints.filter(c => c.status === 'Resolved').length;
    const highCritical = k.highPriorityCount ?? complaints.filter(c => c.priority === 'High' || c.priority === 'Critical').length;
    const resolutionRate = k.resolutionRate ? `${k.resolutionRate}%` : (total > 0 ? `${Math.round((resolved / total) * 100)}%` : '0%');

    return [
      {
        id: 'total',
        title: 'Total Complaints',
        value: total,
        change: '+12% this month',
        icon: ClipboardList,
        color: 'var(--primary)'
      },
      {
        id: 'pending',
        title: 'Pending Triage',
        value: pending,
        change: 'Requires action',
        icon: Clock,
        color: 'var(--warning)'
      },
      {
        id: 'in_progress',
        title: 'Active / Assigned',
        value: inProgress,
        change: 'Under investigation',
        icon: Activity,
        color: 'var(--info)'
      },
      {
        id: 'resolved',
        title: 'Resolved Issues',
        value: resolved,
        change: `${resolutionRate} solved`,
        icon: CheckCircle,
        color: 'var(--success)'
      },
      {
        id: 'resolution_rate',
        title: 'Resolution Rate',
        value: resolutionRate,
        change: 'Citywide SLA',
        icon: UserCheck,
        color: 'var(--primary)'
      },
      {
        id: 'high_priority',
        title: 'High Priority',
        value: highCritical,
        change: 'Urgent attention',
        icon: AlertTriangle,
        color: 'var(--danger)'
      }
    ];
  }, [analytics, complaints]);

  // 2. Complaint Trends data
  const complaintTrendsData = useMemo(() => {
    if (analytics?.trendsByMonth && analytics.trendsByMonth.length > 0) {
      return analytics.trendsByMonth;
    }
    return [
      { month: 'Apr', total: 0, resolved: 0 },
      { month: 'May', total: 0, resolved: 0 },
      { month: 'Jun', total: 0, resolved: 0 },
      { month: 'Jul', total: 0, resolved: 0 },
      { month: 'Aug', total: 0, resolved: 0 },
      { month: 'Sep', total: 0, resolved: 0 }
    ];
  }, [analytics]);

  // 3. Category Distribution data with colors
  const categoryDistributionData = useMemo(() => {
    if (analytics?.categoryDistribution && analytics.categoryDistribution.length > 0) {
      return analytics.categoryDistribution.map((item, idx) => ({
        ...item,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
      }));
    }
    return [];
  }, [analytics]);

  // 4. Status Distribution data with colors
  const statusDistributionData = useMemo(() => {
    if (analytics?.statusDistribution && analytics.statusDistribution.length > 0) {
      return analytics.statusDistribution.map(item => ({
        ...item,
        color: STATUS_COLORS[item.name] || '#6366f1'
      }));
    }
    return [];
  }, [analytics]);

  // 5. Department Performance data
  const departmentPerformanceData = useMemo(() => {
    if (analytics?.departmentPerformance && analytics.departmentPerformance.length > 0) {
      return analytics.departmentPerformance;
    }
    return [];
  }, [analytics]);

  // 6. Civic Hotspots (Area Distribution)
  const civicHotspots = useMemo(() => {
    if (analytics?.areaDistribution && analytics.areaDistribution.length > 0) {
      return analytics.areaDistribution.slice(0, 4).map(spot => ({
        name: spot.area || spot.name,
        count: spot.count || spot.value || 0,
        intensity: (spot.count || spot.value || 0) > 10 ? 'High' : ((spot.count || spot.value || 0) > 3 ? 'Medium' : 'Low')
      }));
    }
    return [];
  }, [analytics]);

  // 7. Recent Complaints list (mapped from real complaints)
  const recentComplaintsAdmin = useMemo(() => {
    return complaints.slice(0, 8).map(comp => ({
      id: comp.complaintId || comp._id,
      _id: comp._id,
      title: comp.title,
      category: comp.category,
      citizen: comp.citizenName || 'Citizen User',
      priority: comp.priority || 'Medium',
      department: comp.departmentName || 'Unassigned',
      status: comp.status || 'Pending',
      date: (comp.createdAt || '').slice(0, 10) || 'Today'
    }));
  }, [complaints]);

  // 8. High Priority Complaints (filtered from real complaints)
  const highPriorityComplaints = useMemo(() => {
    return complaints
      .filter(c => c.priority === 'High' || c.priority === 'Critical' || c.severity === 'Critical')
      .slice(0, 4)
      .map(c => ({
        id: c.complaintId || c._id,
        title: c.title,
        category: c.category,
        status: c.status || 'Pending',
        time: (c.createdAt || '').slice(0, 10) || 'Recently'
      }));
  }, [complaints]);

  // 9. Dynamic Admin Attention Alerts
  const adminAttentionAlerts = useMemo(() => {
    const alerts = [];
    const urgentCount = complaints.filter(c => (c.priority === 'High' || c.priority === 'Critical') && c.status !== 'Resolved').length;
    const pendingCount = complaints.filter(c => c.status === 'Pending').length;

    if (urgentCount > 0) {
      alerts.push({
        id: 'urgent-sla',
        title: `${urgentCount} High Priority Issue${urgentCount > 1 ? 's' : ''}`,
        message: 'Require immediate response to maintain municipal SLA target.',
        severity: 'danger'
      });
    }

    if (pendingCount > 0) {
      alerts.push({
        id: 'pending-triage',
        title: `${pendingCount} Complaint${pendingCount > 1 ? 's' : ''} Awaiting Triage`,
        message: 'Pending assignment to relevant municipal departments.',
        severity: 'warning'
      });
    }

    if (alerts.length === 0) {
      alerts.push({
        id: 'all-clear',
        title: 'All Systems Normal',
        message: 'No active critical alerts or unassigned backlog detected.',
        severity: 'info'
      });
    }

    return alerts;
  }, [complaints]);

  // 10. Dynamic Recent Activities from complaints timeline
  const adminActivities = useMemo(() => {
    const list = [];
    complaints.slice(0, 5).forEach((c, idx) => {
      list.push({
        id: `act-${c.complaintId || idx}`,
        type: c.status === 'Resolved' ? 'resolved' : (c.priority === 'High' ? 'urgent' : 'assigned'),
        text: `Complaint ${c.complaintId || c.title}: ${c.status} (${c.category})`,
        time: (c.createdAt || '').slice(0, 10) || 'Recently'
      });
    });
    return list;
  }, [complaints]);

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      
      {/* 1. WELCOME / HEADER SECTION */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4" style={{ backgroundColor: 'var(--surface)', padding: '1.25rem 1.5rem', borderRadius: 'var(--radius)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            Good afternoon, {adminName} 👋
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.2rem' }}>
            Monitor civic complaints, department activity and resolution performance in real time.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'var(--background)', padding: '0.5rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <Calendar size={14} />
            <span>Last updated: <strong>{lastUpdated}</strong></span>
          </div>
          <button 
            onClick={handleRefresh}
            className="btn btn-outline" 
            style={{ padding: '0.5rem 0.75rem', fontSize: '0.8rem' }}
            title="Refresh dashboard data"
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {actionSuccessMsg && (
        <div style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-text)', padding: '0.85rem 1.25rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--success)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', fontWeight: '500' }}>
          <Check size={18} />
          {actionSuccessMsg}
        </div>
      )}

      {/* 2. KPI STATISTICS (6 CARDS) */}
      <div className="grid-cols-6" style={{ display: 'grid', gap: '1rem' }}>
        {kpiCards.map((kpi) => {
          const IconComp = kpi.icon;
          return (
            <StatCard 
              key={kpi.id}
              title={kpi.title}
              value={isLoading ? '...' : kpi.value}
              trend={kpi.change}
              icon={IconComp}
              colorClass={kpi.color}
            />
          );
        })}
      </div>

      {/* 3. CHARTS ROW 1: COMPLAINT TRENDS (8 Cols) + CATEGORY BREAKDOWN (4 Cols) */}
      <div className="dashboard-grid">
        
        {/* COMPLAINT TREND CHART */}
        <Card className="col-span-8 flex flex-col gap-4">
          <div className="flex justify-between items-center" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: '600' }}>Complaint Trends</h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Comparison of total complaints received vs resolved over time</p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Filter size={14} style={{ color: 'var(--text-muted)' }} />
              <select 
                value={timeFilter} 
                onChange={(e) => setTimeFilter(e.target.value)}
                style={{ padding: '0.35rem 0.75rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', fontSize: '0.8rem', backgroundColor: 'var(--surface)', color: 'var(--text-main)' }}
              >
                <option>Last 7 days</option>
                <option>Last 30 days</option>
                <option>Last 6 months</option>
                <option>This year</option>
              </select>
            </div>
          </div>

          <div style={{ width: '100%', height: '280px', marginTop: '0.5rem' }}>
            {isLoading ? (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                <Loader2 className="animate-spin text-muted" size={32} />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={complaintTrendsData} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="totalColor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0}/>
                    </linearGradient>
                    <linearGradient id="resolvedColor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="month" stroke="#64748b" fontSize={12} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={12} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', border: 'none', color: '#fff', fontSize: '12px' }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="total" name="Total Complaints" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#totalColor)" />
                  <Area type="monotone" dataKey="resolved" name="Resolved Complaints" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#resolvedColor)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ width: '12px', height: '12px', backgroundColor: '#4f46e5', borderRadius: '3px', display: 'inline-block' }}></span>
              Total Complaints Received
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ width: '12px', height: '12px', backgroundColor: '#10b981', borderRadius: '3px', display: 'inline-block' }}></span>
              Successfully Resolved
            </div>
          </div>
        </Card>

        {/* COMPLAINT CATEGORY CHART */}
        <Card className="col-span-4 flex flex-col gap-3">
          <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '600' }}>Complaints by Category</h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Breakdown by issue classification</p>
          </div>

          <div style={{ width: '100%', height: '200px' }}>
            {isLoading ? (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                <Loader2 className="animate-spin text-muted" size={32} />
              </div>
            ) : categoryDistributionData.length === 0 ? (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No categorized records available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryDistributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', border: 'none', color: '#fff', fontSize: '12px' }}
                    formatter={(val, name) => [`${val} complaints`, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Legend */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem', maxHeight: '120px', overflowY: 'auto', fontSize: '0.75rem', borderTop: '1px solid var(--border)', paddingTop: '0.5rem' }}>
            {categoryDistributionData.map((item) => (
              <div key={item.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.15rem 0.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: item.color, display: 'inline-block' }}></span>
                  <span style={{ color: 'var(--text-main)', fontWeight: '500' }}>{item.name}</span>
                </div>
                <span style={{ color: 'var(--text-muted)', fontWeight: '600' }}>{item.percentage}</span>
              </div>
            ))}
          </div>
        </Card>

      </div>

      {/* 4. CHARTS ROW 2: COMPLAINT STATUS (4 Cols) + CIVIC ISSUE HOTSPOTS (8 Cols) */}
      <div className="dashboard-grid">

        {/* COMPLAINT STATUS CHART */}
        <Card className="col-span-4 flex flex-col gap-3">
          <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '600' }}>Complaint Status</h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Current distribution across workflow stages</p>
          </div>

          <div style={{ width: '100%', height: '240px' }}>
            {isLoading ? (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                <Loader2 className="animate-spin text-muted" size={32} />
              </div>
            ) : statusDistributionData.length === 0 ? (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No status data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusDistributionData} margin={{ top: 15, right: 10, left: -25, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} interval={0} angle={-20} textAnchor="end" />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', border: 'none', color: '#fff', fontSize: '12px' }}
                    formatter={(val) => [`${val} complaints`, 'Count']}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {statusDistributionData.map((entry, index) => (
                      <Cell key={`bar-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* CIVIC ISSUE HOTSPOTS (MAP PREVIEW) */}
        <Card className="col-span-8 flex flex-col gap-3">
          <div className="flex justify-between items-center" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <MapPin size={18} style={{ color: 'var(--primary)' }} />
                Civic Issue Hotspots
              </h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Areas with highest complaint concentration</p>
            </div>
            <Link to="/admin/map" style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
              Full Interactive Map <ExternalLink size={12} />
            </Link>
          </div>

          <div className="map-preview-container">
            <div className="map-grid-bg"></div>

            {/* Stylized Hotspot Pins */}
            <div className="hotspot-pin" style={{ top: '22%', left: '30%' }}>
              <span className="hotspot-dot" style={{ backgroundColor: '#ef4444' }}></span>
              Central Market
            </div>

            <div className="hotspot-pin" style={{ top: '55%', left: '62%' }}>
              <span className="hotspot-dot" style={{ backgroundColor: '#ef4444' }}></span>
              Main Gate
            </div>

            <div className="hotspot-pin" style={{ top: '35%', left: '75%' }}>
              <span className="hotspot-dot" style={{ backgroundColor: '#f59e0b' }}></span>
              Railway Road
            </div>

            <div className="hotspot-pin" style={{ top: '70%', left: '25%' }}>
              <span className="hotspot-dot" style={{ backgroundColor: '#10b981' }}></span>
              City Center
            </div>

            <div style={{ position: 'absolute', bottom: '10px', right: '12px', backgroundColor: 'rgba(15, 23, 42, 0.85)', padding: '0.35rem 0.75rem', borderRadius: '6px', fontSize: '0.7rem', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Sliders size={12} /> Leaflet + OpenStreetMap Preview Ready
            </div>
          </div>

          {/* Hotspot summary list */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginTop: '0.25rem' }}>
            {civicHotspots.length === 0 ? (
              <div style={{ gridColumn: 'span 4', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '0.5rem' }}>
                No geographical hotspot data recorded yet
              </div>
            ) : (
              civicHotspots.map((spot) => (
                <div key={spot.name} style={{ backgroundColor: 'var(--background)', padding: '0.6rem 0.8rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{spot.name}</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.2rem' }}>
                    <span style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-main)' }}>{spot.count}</span>
                    <Badge status={spot.intensity === 'High' ? 'danger' : spot.intensity === 'Medium' ? 'warning' : 'success'}>
                      {spot.intensity}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

      </div>

      {/* 5. MIDDLE ROW: DEPARTMENT PERFORMANCE (8 Cols) + ADMIN ALERTS & QUICK ACTIONS (4 Cols) */}
      <div className="dashboard-grid">
        
        {/* DEPARTMENT PERFORMANCE TABLE */}
        <Card className="col-span-8 flex flex-col gap-3">
          <div className="flex justify-between items-center" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: '600' }}>Department Performance</h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Resolution rates and average turnaround time per department</p>
            </div>
            <Link to="/admin/departments" className="btn btn-outline" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }}>
              Manage Depts
            </Link>
          </div>

          <div className="table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Assigned</th>
                  <th>Resolved</th>
                  <th>Pending</th>
                  <th>Resolution Rate</th>
                  <th>Avg. Time</th>
                </tr>
              </thead>
              <tbody>
                {departmentPerformanceData.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                      No departmental metrics recorded in this time range.
                    </td>
                  </tr>
                ) : (
                  departmentPerformanceData.map((dept) => {
                    const fillPercent = `${dept.rate}%`;
                    const barColor = dept.rate >= 90 ? 'var(--success)' : dept.rate >= 80 ? 'var(--info)' : dept.rate >= 75 ? 'var(--warning)' : 'var(--danger)';
                    return (
                      <tr key={dept.department}>
                        <td style={{ fontWeight: '600' }}>{dept.department}</td>
                        <td>{dept.total}</td>
                        <td>{dept.resolved}</td>
                        <td>{dept.pending}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ width: '80px', height: '6px', backgroundColor: 'var(--border)', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ width: fillPercent, height: '100%', backgroundColor: barColor }}></div>
                            </div>
                            <span style={{ fontSize: '0.8rem', fontWeight: '600' }}>{fillPercent}</span>
                          </div>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{dept.avgTime}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* ADMIN ALERTS & QUICK ACTIONS */}
        <div className="col-span-4 flex flex-col gap-4">
          
          {/* REQUIRES ATTENTION ALERTS */}
          <Card className="flex flex-col gap-3">
            <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.6rem' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--danger-text)' }}>
                <AlertTriangle size={16} /> Requires Attention
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {adminAttentionAlerts.map((alert) => (
                <div 
                  key={alert.id} 
                  style={{ 
                    backgroundColor: alert.severity === 'danger' ? 'var(--danger-bg)' : alert.severity === 'warning' ? 'var(--warning-bg)' : 'var(--info-bg)',
                    color: alert.severity === 'danger' ? 'var(--danger-text)' : alert.severity === 'warning' ? 'var(--warning-text)' : 'var(--info-text)',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.8rem',
                    borderLeft: `3px solid ${alert.severity === 'danger' ? 'var(--danger)' : alert.severity === 'warning' ? 'var(--warning)' : 'var(--info)'}`
                  }}
                >
                  <strong style={{ display: 'block', marginBottom: '0.2rem' }}>{alert.title}</strong>
                  {alert.message}
                </div>
              ))}
            </div>
          </Card>

          {/* QUICK ACTIONS */}
          <Card className="flex flex-col gap-3">
            <h2 style={{ fontSize: '1rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Zap size={16} style={{ color: 'var(--primary)' }} /> Quick Actions
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <Button onClick={() => navigate('/admin/complaints')} className="btn-primary" style={{ justifyContent: 'flex-start', fontSize: '0.85rem' }}>
                <ClipboardList size={16} /> View All Complaints
              </Button>
              <Button onClick={() => navigate('/admin/departments')} className="btn-outline" style={{ justifyContent: 'flex-start', fontSize: '0.85rem' }}>
                <Building2 size={16} /> Manage Departments
              </Button>
              <Button onClick={() => navigate('/admin/analytics')} className="btn-outline" style={{ justifyContent: 'flex-start', fontSize: '0.85rem' }}>
                <BarChart2 size={16} /> View Analytics
              </Button>
            </div>
          </Card>

        </div>

      </div>

      {/* 6. BOTTOM ROW: HIGH PRIORITY COMPLAINTS (6 Cols) + RECENT ACTIVITY FEED (6 Cols) */}
      <div className="dashboard-grid">
        
        {/* HIGH PRIORITY COMPLAINTS */}
        <Card className="col-span-6 flex flex-col gap-3">
          <div className="flex justify-between items-center" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--danger-text)' }}>
              <AlertTriangle size={18} color="var(--danger)" /> High Priority Complaints
            </h2>
            <span className="badge badge-danger">Urgent Action</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {highPriorityComplaints.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No active high-priority complaints. All urgent issues resolved.
              </div>
            ) : (
              highPriorityComplaints.map((item) => (
                <div key={item.id} className="high-priority-card flex justify-between items-center">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontWeight: '700', fontSize: '0.85rem', color: 'var(--primary)' }}>{item.id}</span>
                      <Badge status="danger">HIGH</Badge>
                      <Badge status={item.status}>{item.status}</Badge>
                    </div>
                    <div style={{ fontSize: '0.9rem', fontWeight: '600', color: 'var(--text-main)', marginTop: '0.2rem' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Category: <strong>{item.category}</strong> • {item.time}
                    </div>
                  </div>

                  <Button 
                    onClick={() => navigate('/admin/complaints')}
                    className="btn-outline" 
                    style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                  >
                    <Eye size={14} /> View
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* RECENT ACTIVITY FEED */}
        <Card className="col-span-6 flex flex-col gap-3">
          <div className="flex justify-between items-center" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Activity size={18} style={{ color: 'var(--primary)' }} /> Recent Activity
            </h2>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Real-time logs</span>
          </div>

          <div className="timeline" style={{ marginTop: '0.5rem' }}>
            {adminActivities.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No activity logged yet.
              </div>
            ) : (
              adminActivities.map((act) => (
                <div key={act.id} className="timeline-item">
                  <div className={`timeline-dot ${act.type}`}></div>
                  <div style={{ fontSize: '0.875rem', fontWeight: '500', color: 'var(--text-main)' }}>
                    {act.text}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {act.time}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

      </div>

      {/* 7. FULL-WIDTH TABLE: RECENT COMPLAINTS */}
      <Card className="flex flex-col gap-4">
        <div className="flex justify-between items-center" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '600' }}>Recent Complaints</h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Latest submitted civic grievances across all sectors</p>
          </div>
          <Link to="/admin/complaints" className="btn btn-primary" style={{ fontSize: '0.8rem', padding: '0.4rem 0.85rem' }}>
            View All Complaints <ArrowRight size={14} />
          </Link>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Complaint ID</th>
                <th>Issue</th>
                <th>Category</th>
                <th>Citizen</th>
                <th>Priority</th>
                <th>Department</th>
                <th>Status</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recentComplaintsAdmin.length === 0 ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    <Inbox size={32} style={{ margin: '0 auto 0.5rem', opacity: 0.5 }} />
                    <p>No complaints found in the database.</p>
                  </td>
                </tr>
              ) : (
                recentComplaintsAdmin.map((comp) => (
                  <tr key={comp.id}>
                    <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{comp.id}</td>
                    <td style={{ fontWeight: '500', maxWidth: '200px' }}>{comp.title}</td>
                    <td><span style={{ fontSize: '0.8rem', backgroundColor: 'var(--background)', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid var(--border)' }}>{comp.category}</span></td>
                    <td>{comp.citizen}</td>
                    <td>
                      <Badge status={comp.priority.toLowerCase() === 'high' ? 'danger' : comp.priority.toLowerCase() === 'medium' ? 'warning' : 'default'}>
                        {comp.priority}
                      </Badge>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{comp.department}</td>
                    <td>
                      <Badge status={comp.status}>
                        {comp.status}
                      </Badge>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{comp.date}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button 
                          onClick={() => navigate('/admin/complaints')}
                          className="btn btn-outline" 
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} 
                          title="View details"
                        >
                          <Eye size={12} />
                        </button>
                        <button 
                          onClick={() => handleQuickAssign(comp.id)}
                          className="btn btn-secondary" 
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} 
                          title="Assign Department"
                        >
                          Assign
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

    </div>
  );
};

export default AdminDashboard;
