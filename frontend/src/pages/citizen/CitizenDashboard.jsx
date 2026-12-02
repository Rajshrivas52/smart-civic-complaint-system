import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { 
  PlusCircle, 
  List as ListIcon, 
  Clock, 
  CheckCircle, 
  Activity, 
  MapPin, 
  ChevronRight,
  AlertCircle,
  FileText,
  Inbox,
  Loader2,
  RefreshCw
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

import Card from '../../components/Card';
import StatCard from '../../components/StatCard';
import Badge from '../../components/Badge';
import { useAuth } from '../../context/AuthContext';
import { getMyComplaints, getNotifications } from '../../services/api';

const COLORS = {
  Pending: '#f59e0b',
  'In Progress': '#3b82f6',
  Resolved: '#10b981'
};

const CitizenDashboard = () => {
  const { user } = useAuth();
  const citizenName = user?.name || 'Citizen';

  const [complaints, setComplaints] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    rejected: 0
  });
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setLoadingNotifications(true);
    setError(null);
    try {
      // 1. Fetch complaints and stats from GET /api/complaints/my
      const res = await getMyComplaints();
      if (res && res.success) {
        const complaintsData = Array.isArray(res.data) ? res.data : [];
        setComplaints(complaintsData);

        if (res.stats) {
          setStats(res.stats);
        } else {
          setStats({
            total: complaintsData.length,
            pending: complaintsData.filter(c => c.status === 'Pending').length,
            inProgress: complaintsData.filter(c => c.status === 'In Progress' || c.status === 'Assigned').length,
            resolved: complaintsData.filter(c => c.status === 'Resolved').length,
            rejected: complaintsData.filter(c => c.status === 'Rejected').length
          });
        }
      }
    } catch (err) {
      console.error('Failed to load citizen dashboard data:', err);
      setError(err.message || 'Unable to connect to the server. Please check your network or try again.');
    } finally {
      setLoading(false);
    }

    try {
      // 2. Fetch notifications belonging to logged-in citizen from GET /api/notifications
      const notifRes = await getNotifications({ limit: 5 });
      if (notifRes && notifRes.success && Array.isArray(notifRes.data)) {
        setNotifications(notifRes.data);
      } else {
        setNotifications([]);
      }
    } catch (notifErr) {
      console.warn('Notifications fetch skipped in dashboard:', notifErr.message);
      setNotifications([]);
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Status breakdown for PieChart
  const complaintsByStatus = useMemo(() => [
    { name: 'Pending', value: stats.pending || 0 },
    { name: 'In Progress', value: stats.inProgress || 0 },
    { name: 'Resolved', value: stats.resolved || 0 }
  ], [stats]);

  // Extract recent activities from complaints' timeline sub-documents
  const recentActivities = useMemo(() => {
    const list = [];
    complaints.forEach(complaint => {
      if (Array.isArray(complaint.timeline)) {
        complaint.timeline.forEach(t => {
          list.push({
            id: `${complaint._id || complaint.complaintId}-${t._id || t.date || Math.random()}`,
            complaintId: complaint.complaintId || complaint._id,
            action: t.note ? `${complaint.complaintId || 'Issue'}: ${t.note}` : `${complaint.complaintId || 'Issue'} marked as ${t.status}`,
            date: t.date || complaint.createdAt,
            type: t.status === 'Resolved' ? 'success' : (t.status === 'In Progress' || t.status === 'Assigned' ? 'info' : 'warning')
          });
        });
      }
    });

    list.sort((a, b) => new Date(b.date) - new Date(a.date));
    return list.slice(0, 5);
  }, [complaints]);

  // Top complaints for the list (expanded limit up to 50)
  const recentComplaints = useMemo(() => {
    return complaints.slice(0, 50);
  }, [complaints]);

  return (
    <div className="animate-fade-in">
      
      {/* Welcome Section */}
      <div style={{
        background: 'linear-gradient(135deg, var(--primary-light) 0%, #ffffff 100%)',
        padding: '2rem',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)',
        marginBottom: '2rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', color: 'var(--primary)' }}>
            Good afternoon, {citizenName}! 👋
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '1rem', maxWidth: '600px' }}>
            Track your civic complaints and stay updated on the issues you've reported in your neighborhood.
          </p>
        </div>
        <div className="flex gap-4">
          <Link to="/citizen/report" style={{ textDecoration: 'none' }}>
            <button className="btn btn-primary" style={{ padding: '0.75rem 1.5rem' }}>
              <PlusCircle size={20} /> Report a Problem
            </button>
          </Link>
          <Link to="/citizen/complaints" style={{ textDecoration: 'none' }}>
            <button className="btn btn-outline" style={{ padding: '0.75rem 1.5rem' }}>
              View My Complaints
            </button>
          </Link>
        </div>
      </div>

      {/* Error Alert Bar */}
      {error && (
        <div style={{
          backgroundColor: '#fef2f2',
          border: '1px solid #fca5a5',
          color: '#991b1b',
          padding: '0.85rem 1.25rem',
          borderRadius: 'var(--radius-md)',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}>
          <div className="flex items-center gap-2">
            <AlertCircle size={20} />
            <span style={{ fontSize: '0.9rem' }}>{error}</span>
          </div>
          <button 
            className="btn btn-outline" 
            onClick={fetchDashboardData}
            style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderColor: '#fca5a5', color: '#991b1b', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="dashboard-grid">
        <div style={{ gridColumn: 'span 3' }}>
          <StatCard 
            title="Total Complaints" 
            value={loading ? '-' : stats.total} 
            icon={ListIcon} 
            trend={stats.total > 0 ? `${stats.total} reported` : undefined} 
            colorClass="primary" 
          />
        </div>
        <div style={{ gridColumn: 'span 3' }}>
          <StatCard 
            title="Pending" 
            value={loading ? '-' : stats.pending} 
            icon={Clock} 
            colorClass="warning" 
          />
        </div>
        <div style={{ gridColumn: 'span 3' }}>
          <StatCard 
            title="In Progress" 
            value={loading ? '-' : stats.inProgress} 
            icon={Activity} 
            colorClass="info" 
          />
        </div>
        <div style={{ gridColumn: 'span 3' }}>
          <StatCard 
            title="Resolved" 
            value={loading ? '-' : stats.resolved} 
            icon={CheckCircle} 
            trend={stats.resolved > 0 ? `${stats.resolved} resolved` : undefined} 
            colorClass="success" 
          />
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Left Column - Main Content */}
        <div style={{ gridColumn: 'span 8' }} className="flex flex-col gap-6">
          
          {/* Recent Complaints */}
          <Card>
            <div className="flex justify-between items-center" style={{ marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.25rem' }}>Recent Complaints</h2>
              <Link to="/citizen/complaints" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.875rem', fontWeight: '500' }}>
                View All
              </Link>
            </div>
            
            {loading ? (
              <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)' }}>
                <Loader2 size={32} className="animate-spin" style={{ margin: '0 auto 0.75rem', color: 'var(--primary)' }} />
                <p style={{ fontSize: '0.875rem' }}>Loading complaints from database...</p>
              </div>
            ) : recentComplaints.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '2.5rem 1rem',
                border: '1px dashed var(--border)',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface)'
              }}>
                <Inbox size={42} style={{ margin: '0 auto 0.75rem', opacity: 0.4, color: 'var(--primary)' }} />
                <h3 style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                  No Complaints Filed Yet
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '400px', margin: '0 auto 1.25rem' }}>
                  You haven't reported any civic issues yet. Whenever you notice a problem like road damage, garbage, or water leaks, let us know!
                </p>
                <Link to="/citizen/report" style={{ textDecoration: 'none' }}>
                  <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.875rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                    <PlusCircle size={16} /> Report a Problem
                  </button>
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {recentComplaints.map(complaint => (
                  <div key={complaint._id || complaint.complaintId} style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    padding: '1rem',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--background)',
                    flexWrap: 'wrap',
                    gap: '1rem'
                  }}>
                    <div className="flex flex-col gap-1">
                      <Link to={`/citizen/complaints/${complaint.complaintId || complaint._id}`} style={{ textDecoration: 'none', color: 'var(--text-main)' }}>
                        <h3 style={{ fontSize: '1rem', fontWeight: '600' }}>{complaint.title}</h3>
                      </Link>
                      <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                        {complaint.complaintId || 'ID'} • {new Date(complaint.createdAt || complaint.submittedDate || Date.now()).toLocaleDateString()}
                      </p>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <Badge>{complaint.category || 'General'}</Badge>
                      <Badge status={complaint.priority === 'High' || complaint.priority === 'Critical' ? 'danger' : 'default'}>{complaint.priority || 'Medium'} Priority</Badge>
                      <Badge status={complaint.status || 'Pending'}>{complaint.status || 'Pending'}</Badge>
                      <Link to={`/citizen/complaints/${complaint.complaintId || complaint._id}`} style={{ color: 'var(--text-muted)' }}>
                        <ChevronRight size={20} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Recent Activity Timeline */}
          <Card>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem' }}>Recent Activity</h2>
            {loading ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                Loading recent updates...
              </div>
            ) : recentActivities.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                No recent activity. Updates will appear here as your complaints are reviewed and resolved.
              </div>
            ) : (
              <div style={{ position: 'relative', paddingLeft: '1.5rem' }}>
                <div style={{ 
                  position: 'absolute', 
                  left: '7px', 
                  top: '0', 
                  bottom: '0', 
                  width: '2px', 
                  backgroundColor: 'var(--border)' 
                }}></div>
                
                {recentActivities.map((activity, idx) => (
                  <div key={activity.id} style={{ position: 'relative', marginBottom: idx === recentActivities.length - 1 ? 0 : '1.5rem' }}>
                    <div style={{ 
                      position: 'absolute', 
                      left: '-28px', 
                      top: '4px', 
                      width: '16px', 
                      height: '16px', 
                      borderRadius: '50%', 
                      backgroundColor: `var(--${activity.type})`,
                      border: '3px solid white',
                      boxShadow: '0 0 0 1px var(--border)'
                    }}></div>
                    <p style={{ fontSize: '0.95rem', fontWeight: '500', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                      {activity.action}
                    </p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>
                      {new Date(activity.date).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column - Side Widgets */}
        <div style={{ gridColumn: 'span 4' }} className="flex flex-col gap-6">
          
          {/* Quick Actions */}
          <Card>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Quick Actions</h2>
            <div className="flex flex-col gap-3">
              <Link to="/citizen/report" style={{ textDecoration: 'none' }}>
                <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'flex-start' }}>
                  <PlusCircle size={18} /> Report a Problem
                </button>
              </Link>
              <Link to="/citizen/complaints" style={{ textDecoration: 'none' }}>
                <button className="btn btn-outline" style={{ width: '100%', justifyContent: 'flex-start' }}>
                  <FileText size={18} /> My Complaints
                </button>
              </Link>
            </div>
          </Card>

          {/* Complaint Status Overview Chart */}
          <Card>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Overview</h2>
            {loading ? (
              <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                Loading status overview...
              </div>
            ) : stats.total > 0 ? (
              <>
                <div style={{ height: '200px', width: '100%' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={complaintsByStatus}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {complaintsByStatus.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[entry.name] || '#ccc'} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-4 mt-2">
                  {complaintsByStatus.map(item => (
                    <div key={item.name} className="flex items-center gap-1">
                      <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: COLORS[item.name] }}></div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.name} ({item.value})</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No complaints to visualize yet. Status breakdown will appear once complaints are filed.
              </div>
            )}
          </Card>

          {/* Notifications */}
          <Card>
            <div className="flex justify-between items-center" style={{ marginBottom: '1rem' }}>
              <h2 style={{ fontSize: '1.1rem' }}>Notifications</h2>
              {notifications.length > 0 && (
                <Link to="/citizen/notifications" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.8rem', fontWeight: '500' }}>
                  View All
                </Link>
              )}
            </div>
            {loadingNotifications ? (
              <div style={{ textAlign: 'center', padding: '1rem 0', color: 'var(--text-muted)' }}>
                <p style={{ fontSize: '0.85rem' }}>Loading notifications...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem 1rem', color: 'var(--text-muted)' }}>
                <p style={{ fontSize: '0.875rem' }}>No notifications yet.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {notifications.map(notification => (
                  <div key={notification._id || notification.notificationId || notification.id} style={{ 
                    padding: '0.75rem', 
                    borderRadius: 'var(--radius-sm)', 
                    backgroundColor: notification.read ? 'transparent' : 'var(--primary-light)',
                    border: '1px solid',
                    borderColor: notification.read ? 'var(--border)' : 'var(--primary)',
                    display: 'flex',
                    gap: '0.75rem',
                    alignItems: 'flex-start'
                  }}>
                    <AlertCircle size={18} style={{ color: notification.read ? 'var(--text-muted)' : 'var(--primary)', marginTop: '2px', flexShrink: 0 }} />
                    <div>
                      <p style={{ fontSize: '0.875rem', color: 'var(--text-main)', marginBottom: '0.25rem', fontWeight: notification.read ? '400' : '600' }}>
                        {notification.message || notification.title}
                      </p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {new Date(notification.createdAt || notification.date || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Civic Insight (Map Placeholder) */}
          <Card style={{ background: 'linear-gradient(45deg, var(--surface), var(--primary-light))' }}>
            <div className="flex items-start gap-3">
              <div style={{ backgroundColor: 'var(--primary)', color: 'white', padding: '0.5rem', borderRadius: '50%' }}>
                <MapPin size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '0.25rem' }}>Civic Issues Map</h3>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                  Explore reported civic issues, road work, and maintenance across {user?.area || user?.ward || 'your neighborhood'}.
                </p>
                <Link to="/citizen/complaint-map" style={{ textDecoration: 'none' }}>
                  <button className="btn btn-secondary" style={{ fontSize: '0.875rem', padding: '0.4rem 0.8rem' }}>
                    View Map
                  </button>
                </Link>
              </div>
            </div>
          </Card>

        </div>
      </div>
    </div>
  );
};

export default CitizenDashboard;
