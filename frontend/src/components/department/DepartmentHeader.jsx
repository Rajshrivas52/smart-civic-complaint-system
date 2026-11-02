import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
  Wrench, 
  Bell, 
  Calendar, 
  User, 
  ChevronDown, 
  ShieldAlert, 
  CheckCircle2, 
  Search,
  Menu,
  HardHat,
  Building2,
  LogOut
} from 'lucide-react';
import DepartmentSelector from './DepartmentSelector';
import './DepartmentHeader.css';

const DepartmentHeader = ({ 
  department, 
  onSelectDepartment, 
  unreadCount = 3,
  toggleSidebar 
}) => {
  const navigate = useNavigate();
  const { user, logoutUser } = useAuth();
  
  // Dynamic staff identity from logged-in user with department fallback
  const staffName = user?.name || department?.staffName || 'Department Officer';
  const staffRole = user?.departmentName 
    ? `${user.departmentName} Officer` 
    : (department?.staffRole || 'Field Officer');
  const deptTitle = user?.departmentName || department?.name || 'Civic Department';
  const staffInitials = staffName
    .split(' ')
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'DO';
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Format today's date
  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  return (
    <header className="dept-header-container">
      {/* Top Header Row */}
      <div className="dept-top-bar">
        <div className="dept-header-left">
          {toggleSidebar && (
            <button className="dept-menu-toggle" onClick={toggleSidebar} aria-label="Toggle Sidebar">
              <Menu size={22} />
            </button>
          )}

          <div className="dept-badge-title">
            <div className="dept-icon-avatar" style={{ backgroundColor: department.color || '#4f46e5' }}>
              <HardHat size={22} color="#ffffff" />
            </div>
            <div>
              <span className="dept-code-tag">{department.code || 'DEPT'}</span>
              <h2 className="dept-header-name">{department.name}</h2>
            </div>
          </div>
        </div>

        <div className="dept-header-right">
          {/* Department Selector: Admin can switch workspaces; department staff see ONLY their assigned department */}
          {user?.role === 'admin' ? (
            <div className="header-dept-selector-wrap">
              <DepartmentSelector 
                selectedDeptId={department.id} 
                onSelectDepartment={onSelectDepartment} 
              />
            </div>
          ) : (
            <div className="dept-locked-badge" style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '20px',
              backgroundColor: 'rgba(79, 70, 229, 0.08)',
              color: 'var(--primary)',
              fontSize: '0.825rem',
              fontWeight: 600,
              border: '1px solid rgba(79, 70, 229, 0.2)'
            }} title="Assigned Department Workspace">
              <Building2 size={14} />
              <span>{department.shortName || department.name}</span>
            </div>
          )}

          {/* Date Display */}
          <div className="header-date-badge hidden-mobile">
            <Calendar size={15} />
            <span>{currentDate}</span>
          </div>

          {/* Notification Icon */}
          <div className="header-popover-wrapper">
            <button 
              className="dept-icon-btn" 
              onClick={() => setShowNotifications(!showNotifications)}
              title="Department Notifications"
            >
              <Bell size={20} />
              {unreadCount > 0 && <span className="dept-notif-dot">{unreadCount}</span>}
            </button>

            {showNotifications && (
              <div className="dept-popover-dropdown">
                <div className="popover-header">
                  <h4>Department Alerts</h4>
                  <span className="badge badge-primary">{unreadCount} New</span>
                </div>
                <div className="popover-body">
                  <div className="popover-item unread">
                    <ShieldAlert size={16} className="text-danger" />
                    <div>
                      <p className="popover-text">Critical complaint CIV-2026-00129 assigned to your team.</p>
                      <span className="popover-time">10 mins ago</span>
                    </div>
                  </div>
                  <div className="popover-item unread">
                    <CheckCircle2 size={16} className="text-success" />
                    <div>
                      <p className="popover-text">Resurfacing work at Naya Bazar verified & closed.</p>
                      <span className="popover-time">1 hour ago</span>
                    </div>
                  </div>
                </div>
                <div className="popover-footer">
                  <button onClick={() => setShowNotifications(false)}>Mark all as read</button>
                </div>
              </div>
            )}
          </div>

          {/* Logged in Staff Profile Placeholder */}
          <div className="header-popover-wrapper">
            <div 
              className="dept-staff-profile" 
              onClick={() => setShowProfileMenu(!showProfileMenu)}
            >
              <div className="staff-avatar">
                {staffInitials}
              </div>
              <div className="staff-info hidden-mobile">
                <span className="staff-name">{staffName}</span>
                <span className="staff-role">{staffRole}</span>
              </div>
              <ChevronDown size={14} className="text-muted" />
            </div>

            {showProfileMenu && (
              <div className="dept-popover-dropdown profile-dropdown">
                <div className="profile-dropdown-header">
                  <p className="font-bold">{staffName}</p>
                  <p className="text-muted-sm">{deptTitle}</p>
                </div>
                <div className="dropdown-divider" />
                <button className="dropdown-menu-item" onClick={() => setShowProfileMenu(false)}>
                  <User size={15} /> Staff Profile Settings
                </button>
                <button 
                  className="dropdown-menu-item text-danger" 
                  onClick={async () => { 
                    setShowProfileMenu(false); 
                    await logoutUser(); 
                    navigate('/login', {
                      state: { message: 'You have logged out of your session successfully.' }
                    }); 
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <LogOut size={15} /> Log out of Session
                </button>
              </div>
            )}
          </div>

          {/* Direct Session Logout Button */}
          <button 
            className="dept-session-logout-btn"
            onClick={async () => {
              await logoutUser();
              navigate('/login', {
                state: { message: 'You have logged out of your session successfully.' }
              });
            }}
            title="Log out of session"
            aria-label="Log out of session"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              backgroundColor: 'rgba(239, 68, 68, 0.08)',
              color: '#dc2626',
              fontSize: '0.825rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            <LogOut size={15} />
            <span className="hidden-mobile">Logout</span>
          </button>
        </div>
      </div>

      {/* Title & Subtitle Banner Row */}
      <div className="dept-hero-banner">
        <div>
          <h1 className="dept-page-title">{department.shortName || 'Road Maintenance'} Dashboard</h1>
          <p className="dept-page-subtitle">{department.description || 'Manage and resolve road-related complaints assigned to your department.'}</p>
        </div>
      </div>
    </header>
  );
};

export default DepartmentHeader;
