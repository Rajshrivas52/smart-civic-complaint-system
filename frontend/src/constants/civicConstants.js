/**
 * Canonical Civic Constants for Smart Civic Complaint System Frontend
 * Synchronized with backend/src/constants/civicConstants.js
 */

export const USER_ROLES = ['citizen', 'department', 'admin'];

export const USER_STATUSES = ['Active', 'Inactive', 'Suspended'];

export const COMPLAINT_STATUSES = [
  'Pending',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected'
];

export const COMPLAINT_CATEGORIES = [
  'Road Damage',
  'Garbage',
  'Streetlight',
  'Water',
  'Drainage',
  'Traffic',
  'Environment',
  'Other'
];

export const COMPLAINT_PRIORITIES = ['Low', 'Medium', 'High'];

export const COMPLAINT_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

export const COMPLAINT_AREAS = [
  'City Center',
  'Main Market',
  'Railway Road',
  'College Area',
  'Residential Area',
  'Thatipur',
  'Morar',
  'Lashkar',
  'Hazira',
  'Phool Bagh',
  'Gola Ka Mandir'
];

export const NOTIFICATION_TYPES = ['complaint', 'department', 'user', 'system'];

export const NOTIFICATION_CATEGORIES = [
  'Complaint Updates',
  'Department Updates',
  'User Accounts',
  'System Operations'
];

export const DEPARTMENT_STATUSES = ['Active', 'Inactive'];

export const SUPPORT_TICKET_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

export const STATUS_COLORS = {
  Pending: '#f59e0b',
  Assigned: '#6366f1',
  'In Progress': '#3b82f6',
  Resolved: '#10b981',
  Rejected: '#ef4444'
};

export const PRIORITY_COLORS = {
  Low: '#10b981',
  Medium: '#f59e0b',
  High: '#ef4444',
  Critical: '#b91c1c'
};

// Filter Option Constants
export const USER_ROLES_FILTER = ['All', 'Citizen', 'Department Staff', 'Admin'];

export const USER_STATUSES_FILTER = ['All', 'Active', 'Inactive', 'Suspended'];

export const USER_DEPARTMENTS_FILTER = [
  'All',
  'Road Maintenance',
  'Sanitation',
  'Electrical',
  'Water Supply',
  'Drainage',
  'Traffic'
];

export const USER_AREAS_FILTER = [
  'All',
  'Thatipur',
  'City Centre',
  'Lashkar',
  'Morar',
  'Gola Ka Mandir',
  'Phool Bagh',
  'Madhav Nagar',
  'Hazira',
  'DD Nagar',
  'University Road'
];

export const REGISTRATION_PERIODS = [
  'All',
  'Today',
  'Last 7 Days',
  'Last 30 Days',
  'Last 6 Months',
  'This Year'
];

export const USER_DEPARTMENTS = USER_DEPARTMENTS_FILTER;
export const USER_AREAS = USER_AREAS_FILTER;

// Department Workload Classifier
export const getWorkloadClass = (totalComplaints) => {
  if (totalComplaints <= 20) {
    return { label: 'Low Workload', badgeClass: 'workload-low', level: 'Low' };
  }
  if (totalComplaints <= 40) {
    return { label: 'Medium Workload', badgeClass: 'workload-medium', level: 'Medium' };
  }
  return { label: 'High Workload', badgeClass: 'workload-high', level: 'High' };
};

// Department Performance Classifier
export const getPerformanceClass = (rate) => {
  if (rate >= 90) {
    return { label: 'Excellent', badgeClass: 'perf-excellent' };
  }
  if (rate >= 75) {
    return { label: 'Good', badgeClass: 'perf-good' };
  }
  return { label: 'Needs Attention', badgeClass: 'perf-attention' };
};

// Real-time Date Grouping Helper
export const getDateGroup = (timestamp) => {
  if (!timestamp) return 'EARLIER';
  const date = new Date(timestamp);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) return 'TODAY';
  if (diffDays === 1) return 'YESTERDAY';
  return 'EARLIER';
};


