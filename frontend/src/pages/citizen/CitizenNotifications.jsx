import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  UserCheck,
  Sparkles,
  Megaphone,
  AlertTriangle,
  Search,
  Filter,
  CheckCheck,
  X,
  ChevronRight,
  Eye,
  Trash2,
  ExternalLink,
  MapPin,
  Building2,
  ArrowUpDown,
  Mail,
  MailOpen,
  Info,
  Check,
  Wrench,
  FilePlus,
  RotateCcw,
  SlidersHorizontal
} from 'lucide-react';
import { getNotifications, markNotificationRead, markAllNotificationsRead } from '../../services/api';
import './CitizenNotifications.css';

// Helper to render type icon
const NotificationIcon = ({ iconType, type }) => {
  switch (iconType) {
    case 'check-circle':
      return <CheckCircle2 className="icon-svg success" size={20} />;
    case 'user-check':
      return <UserCheck className="icon-svg primary" size={20} />;
    case 'clock':
      return <Clock className="icon-svg warning" size={20} />;
    case 'submitted':
      return <FilePlus className="icon-svg info" size={20} />;
    case 'sparkles':
      return <Sparkles className="icon-svg purple" size={20} />;
    case 'megaphone':
      return <Megaphone className="icon-svg default" size={20} />;
    case 'alert':
      return <AlertTriangle className="icon-svg danger" size={20} />;
    default:
      return <Bell className="icon-svg primary" size={20} />;
  }
};

const CitizenNotifications = () => {
  const navigate = useNavigate();

  // Primary State: Initialized to empty array, populated from real backend API
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Controls & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [readFilter, setReadFilter] = useState('All'); // 'All' | 'Unread' | 'Read'
  const [typeFilter, setTypeFilter] = useState('All'); // 'All' | 'Complaint Updates' | 'System Alerts' | 'Announcements'
  const [sortBy, setSortBy] = useState('Newest'); // 'Newest' | 'Oldest'

  // Pagination / Load More State
  const [visibleCount, setVisibleCount] = useState(8);

  // Selected Notification for Detail Modal
  const [selectedNotif, setSelectedNotif] = useState(null);

  // Toast Notification Message
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage('');
    }, 3000);
  };

  // Dynamic Summary Counts
  const counts = useMemo(() => {
    const total = notifications.length;
    const unread = notifications.filter(n => !n.read).length;
    const complaintUpdates = notifications.filter(n => n.type === 'complaint' || n.type === 'ai_update').length;
    return { total, unread, complaintUpdates };
  }, [notifications]);

  // Filtered and Sorted Notifications
  const filteredNotifications = useMemo(() => {
    let result = [...notifications];

    // 1. Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(n =>
        n.title.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.department.toLowerCase().includes(q) ||
        n.location.toLowerCase().includes(q) ||
        (n.relatedId && n.relatedId.toLowerCase().includes(q))
      );
    }

    // 2. Read status filter
    if (readFilter === 'Unread') {
      result = result.filter(n => !n.read);
    } else if (readFilter === 'Read') {
      result = result.filter(n => n.read);
    }

    // 3. Category type filter
    if (typeFilter !== 'All') {
      result = result.filter(n => n.category === typeFilter);
    }

    // 4. Sorting
    result.sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return sortBy === 'Newest' ? dateB - dateA : dateA - dateB;
    });

    return result;
  }, [notifications, searchQuery, readFilter, typeFilter, sortBy]);

  // Load real notifications from backend API
  React.useEffect(() => {
    let isMounted = true;
    const fetchCitizenNotifications = async () => {
      try {
        setLoading(true);
        const res = await getNotifications({ limit: 50 });
        if (isMounted && res.success && Array.isArray(res.data)) {
          const mapped = res.data.map(item => ({
            id: item.notificationId || item._id,
            _id: item._id,
            title: item.title,
            description: item.message || item.description,
            timestamp: (item.createdAt || '').slice(0, 10),
            date: item.createdAt,
            type: item.type || 'complaint',
            category: item.category || 'Complaint Updates',
            badge: item.priority || 'Info',
            badgeType: item.priority === 'High' ? 'danger' : 'info',
            actionText: 'View Details',
            relatedId: item.relatedId || null,
            read: Boolean(item.read),
            department: item.sender || 'Smart Civic System',
            location: item.area || 'Gwalior',
            severity: item.priority || 'Medium',
            iconType: item.type === 'complaint' ? 'check-circle' : 'alert'
          }));
          setNotifications(mapped);
        }
      } catch (err) {
        console.error('Backend notifications fetch error:', err.message);
        if (isMounted) {
          setNotifications([]);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchCitizenNotifications();
    return () => { isMounted = false; };
  }, []);

  // Actions
  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    );

    const targetNotif = notifications.find(n => n.id === id);
    if (targetNotif && (targetNotif._id || targetNotif.id)) {
      try {
        await markNotificationRead(targetNotif._id || targetNotif.id);
      } catch (err) {
        console.warn('Failed to mark notification as read on backend:', err.message);
      }
    }
    showToast('Notification marked as read');
  };

  const handleToggleReadStatus = (id, e) => {
    if (e) e.stopPropagation();
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, read: !n.read } : n)
    );
  };

  const handleDeleteNotification = (id, e) => {
    if (e) e.stopPropagation();
    setNotifications(prev => prev.filter(n => n.id !== id));
    if (selectedNotif && selectedNotif.id === id) {
      setSelectedNotif(null);
    }
    showToast('Notification removed');
  };

  const handleMarkAllAsRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    try {
      await markAllNotificationsRead();
    } catch (err) {
      console.warn('Failed to mark all notifications read on backend:', err.message);
    }
    showToast('All notifications marked as read');
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setReadFilter('All');
    setTypeFilter('All');
    setSortBy('Newest');
  };

  const handleViewComplaint = (relatedId) => {
    if (relatedId) {
      navigate(`/citizen/complaints/${relatedId}`);
    } else {
      navigate('/citizen/my-complaints');
    }
    setSelectedNotif(null);
  };

  const displayedNotifications = filteredNotifications.slice(0, visibleCount);
  const hasMore = visibleCount < filteredNotifications.length;

  return (
    <div className="citizen-notifications-page animate-fade-in">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="notification-toast">
          <Check size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Page Header */}
      <header className="page-header-container">
        <div className="header-text">
          <h1 className="header-title">
            Notifications
            {counts.unread > 0 && (
              <span className="unread-counter-badge">{counts.unread} unread</span>
            )}
          </h1>
          <p className="header-subtitle">Stay updated on your complaints and civic issues.</p>
        </div>

        <div className="header-quick-actions">
          <button
            className="btn btn-outline btn-mark-all"
            onClick={handleMarkAllAsRead}
            disabled={counts.unread === 0}
            title="Mark all notifications as read"
          >
            <CheckCheck size={18} />
            <span>Mark All as Read</span>
          </button>
        </div>
      </header>

      {/* 2. Notification Summary Cards */}
      <div className="summary-cards-grid">
        <div
          className={`summary-card ${readFilter === 'All' && typeFilter === 'All' ? 'active-summary' : ''}`}
          onClick={() => { setReadFilter('All'); setTypeFilter('All'); }}
          role="button"
          tabIndex={0}
        >
          <div className="summary-card-icon icon-bg-primary">
            <Bell size={22} />
          </div>
          <div className="summary-card-info">
            <span className="summary-value">{counts.total}</span>
            <span className="summary-label">All Notifications</span>
          </div>
        </div>

        <div
          className={`summary-card ${readFilter === 'Unread' ? 'active-summary' : ''}`}
          onClick={() => { setReadFilter('Unread'); }}
          role="button"
          tabIndex={0}
        >
          <div className="summary-card-icon icon-bg-info">
            <MailOpen size={22} />
          </div>
          <div className="summary-card-info">
            <span className="summary-value">{counts.unread}</span>
            <span className="summary-label">Unread</span>
          </div>
        </div>

        <div
          className={`summary-card ${typeFilter === 'Complaint Updates' ? 'active-summary' : ''}`}
          onClick={() => { setTypeFilter('Complaint Updates'); setReadFilter('All'); }}
          role="button"
          tabIndex={0}
        >
          <div className="summary-card-icon icon-bg-success">
            <Wrench size={22} />
          </div>
          <div className="summary-card-info">
            <span className="summary-value">{counts.complaintUpdates}</span>
            <span className="summary-label">Complaint Updates</span>
          </div>
        </div>
      </div>

      {/* 3. Notification Controls Section */}
      <div className="controls-card">
        <div className="controls-row">
          {/* Search Input */}
          <div className="search-input-wrapper">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search notifications by title, ID, location, or department..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className="clear-search-btn" onClick={() => setSearchQuery('')}>
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filter Dropdowns Grid */}
          <div className="filters-flex">
            {/* Status Filter */}
            <div className="control-group">
              <label className="control-label">Status</label>
              <select
                className="control-select"
                value={readFilter}
                onChange={(e) => setReadFilter(e.target.value)}
              >
                <option value="All">All Status</option>
                <option value="Unread">Unread Only</option>
                <option value="Read">Read Only</option>
              </select>
            </div>

            {/* Type Filter */}
            <div className="control-group">
              <label className="control-label">Category</label>
              <select
                className="control-select"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="All">All Types</option>
                <option value="Complaint Updates">Complaint Updates</option>
                <option value="System Alerts">System Alerts</option>
                <option value="Announcements">Announcements</option>
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="control-group">
              <label className="control-label">Sort by</label>
              <select
                className="control-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="Newest">Newest First</option>
                <option value="Oldest">Oldest First</option>
              </select>
            </div>

            {/* Reset Filters button */}
            {(searchQuery || readFilter !== 'All' || typeFilter !== 'All' || sortBy !== 'Newest') && (
              <button className="btn-reset-filters" onClick={handleClearFilters} title="Reset all filters">
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. Notification List / Empty State */}
      {displayedNotifications.length === 0 ? (
        <div className="empty-state-card animate-fade-in">
          <div className="empty-state-illustration">
            <div className="bell-outer-ring">
              <div className="bell-inner-circle">
                <Bell size={42} className="empty-bell-icon" />
              </div>
            </div>
          </div>
          <h2 className="empty-state-title">You're all caught up!</h2>
          <p className="empty-state-description">
            {searchQuery || readFilter !== 'All' || typeFilter !== 'All'
              ? 'No notifications match your search query or selected filter criteria.'
              : "You don't have any new notifications right now. We'll notify you when there are updates on your complaints."}
          </p>
          <div className="empty-state-actions">
            {(searchQuery || readFilter !== 'All' || typeFilter !== 'All') ? (
              <button className="btn btn-outline" onClick={handleClearFilters}>
                <RotateCcw size={16} />
                Clear Filters
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => navigate('/citizen/dashboard')}>
                Go to Dashboard
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="notifications-list-container">
          <div className="list-header-bar">
            <span className="list-showing-text">
              Showing <strong>{displayedNotifications.length}</strong> of <strong>{filteredNotifications.length}</strong> notifications
            </span>
            {counts.unread > 0 && (
              <button className="btn-text-action" onClick={handleMarkAllAsRead}>
                <CheckCheck size={14} /> Mark all read
              </button>
            )}
          </div>

          <div className="notifications-list">
            {displayedNotifications.map((notif) => (
              <div
                key={notif.id}
                className={`notification-item-card ${!notif.read ? 'unread-item' : 'read-item'}`}
                onClick={() => {
                  setSelectedNotif(notif);
                  if (!notif.read) {
                    handleMarkAsRead(notif.id);
                  }
                }}
              >
                {/* Unread Indicator Pill / Dot */}
                {!notif.read && <div className="unread-blue-dot" title="Unread notification" />}

                {/* Circular Icon Container */}
                <div className={`notification-icon-wrap icon-type-${notif.badgeType}`}>
                  <NotificationIcon iconType={notif.iconType} type={notif.type} />
                </div>

                {/* Notification Main Info */}
                <div className="notification-main-content">
                  <div className="notif-header-row">
                    <h3 className="notif-item-title">{notif.title}</h3>
                    <div className="notif-badges-row">
                      <span className={`badge badge-${notif.badgeType}`}>
                        {notif.badge}
                      </span>
                      <span className="notif-time-ago">{notif.timestamp}</span>
                    </div>
                  </div>

                  <p className="notif-item-description">{notif.description}</p>

                  <div className="notif-footer-row">
                    <div className="notif-meta-tags">
                      {notif.relatedId && (
                        <span className="meta-tag complaint-id-tag">
                          ID: <strong>{notif.relatedId}</strong>
                        </span>
                      )}
                      <span className="meta-tag dept-tag">
                        <Building2 size={12} /> {notif.department}
                      </span>
                      <span className="meta-tag loc-tag">
                        <MapPin size={12} /> {notif.location}
                      </span>
                    </div>

                    {/* Quick Action Button */}
                    <div className="notif-action-buttons" onClick={(e) => e.stopPropagation()}>
                      <button
                        className="btn btn-sm btn-action-trigger"
                        onClick={() => {
                          setSelectedNotif(notif);
                          if (!notif.read) handleMarkAsRead(notif.id);
                        }}
                      >
                        <span>{notif.actionText}</span>
                        <ChevronRight size={14} />
                      </button>

                      {/* Options menu triggers */}
                      <button
                        className="btn-icon-subtle"
                        title={notif.read ? "Mark as unread" : "Mark as read"}
                        onClick={(e) => handleToggleReadStatus(notif.id, e)}
                      >
                        {notif.read ? <Mail size={15} /> : <MailOpen size={15} />}
                      </button>

                      <button
                        className="btn-icon-subtle btn-delete-subtle"
                        title="Delete notification"
                        onClick={(e) => handleDeleteNotification(notif.id, e)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Load More Button */}
          {hasMore && (
            <div className="load-more-wrapper">
              <button
                className="btn btn-outline btn-load-more"
                onClick={() => setVisibleCount(prev => prev + 8)}
              >
                Load More Notifications ({filteredNotifications.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}

      {/* 5. Notification Detail Modal */}
      {selectedNotif && (
        <div className="modal-backdrop animate-fade-in" onClick={() => setSelectedNotif(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrap">
                <div className={`modal-icon-box icon-type-${selectedNotif.badgeType}`}>
                  <NotificationIcon iconType={selectedNotif.iconType} type={selectedNotif.type} />
                </div>
                <div>
                  <span className={`badge badge-${selectedNotif.badgeType} modal-badge`}>
                    {selectedNotif.badge}
                  </span>
                  <h3 className="modal-title">{selectedNotif.title}</h3>
                </div>
              </div>
              <button className="modal-close-btn" onClick={() => setSelectedNotif(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="modal-section message-box">
                <p className="modal-message-text">{selectedNotif.description}</p>
              </div>

              <div className="modal-details-grid">
                <div className="detail-item">
                  <span className="detail-label">Date & Time</span>
                  <span className="detail-value">{new Date(selectedNotif.date).toLocaleString()}</span>
                </div>

                <div className="detail-item">
                  <span className="detail-label">Category</span>
                  <span className="detail-value">{selectedNotif.category}</span>
                </div>

                {selectedNotif.relatedId && (
                  <div className="detail-item">
                    <span className="detail-label">Complaint Reference</span>
                    <span className="detail-value highlight-id">{selectedNotif.relatedId}</span>
                  </div>
                )}

                <div className="detail-item">
                  <span className="detail-label">Department</span>
                  <span className="detail-value">{selectedNotif.department}</span>
                </div>

                <div className="detail-item">
                  <span className="detail-label">Location / Area</span>
                  <span className="detail-value">{selectedNotif.location}</span>
                </div>

                <div className="detail-item">
                  <span className="detail-label">Priority Severity</span>
                  <span className="detail-value">{selectedNotif.severity}</span>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <div className="modal-footer-left">
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => handleToggleReadStatus(selectedNotif.id)}
                >
                  {selectedNotif.read ? <Mail size={14} /> : <MailOpen size={14} />}
                  {selectedNotif.read ? 'Mark as Unread' : 'Mark as Read'}
                </button>
              </div>

              <div className="modal-footer-right">
                <button className="btn btn-outline" onClick={() => setSelectedNotif(null)}>
                  Close
                </button>
                {selectedNotif.relatedId ? (
                  <button
                    className="btn btn-primary"
                    onClick={() => handleViewComplaint(selectedNotif.relatedId)}
                  >
                    View Complaint
                    <ExternalLink size={16} />
                  </button>
                ) : (
                  <button
                    className="btn btn-primary"
                    onClick={() => navigate('/citizen/dashboard')}
                  >
                    Go to Dashboard
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CitizenNotifications;
