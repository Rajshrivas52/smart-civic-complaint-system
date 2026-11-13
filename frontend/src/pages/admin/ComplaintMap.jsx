import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  MapPin, 
  Search, 
  X, 
  RotateCcw, 
  Building2, 
  Calendar, 
  AlertTriangle, 
  Compass, 
  Crosshair, 
  Maximize2, 
  Eye, 
  Clock, 
  Activity, 
  CheckCircle2, 
  Flame, 
  ShieldAlert, 
  Filter,
  Layers,
  ChevronRight,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

import './ComplaintMap.css';
import { getComplaints } from '../../services/api';

// Date range options
const DATE_RANGE_OPTIONS = ['All', 'Today', 'Last 7 Days', 'Last 30 Days', 'Custom'];

// Local municipal definitions & boundaries
const GWALIOR_CENTER = {
  lat: 26.2183,
  lng: 78.1828
};

const GWALIOR_BOUNDS = {
  minLat: 26.185,
  maxLat: 26.260,
  minLng: 78.145,
  maxLng: 78.235
};

const MAP_CATEGORIES = [
  'All',
  'Road Damage',
  'Pothole',
  'Garbage',
  'Streetlight',
  'Water',
  'Water Leakage',
  'Drainage',
  'Traffic',
  'Environment',
  'Other'
];

const MAP_PRIORITIES = ['All', 'High', 'Medium', 'Low'];

const MAP_STATUSES = ['All', 'Pending', 'Assigned', 'In Progress', 'Resolved', 'Rejected'];

const MAP_DEPARTMENTS = [
  'All',
  'Public Works',
  'Road Maintenance',
  'Sanitation',
  'Water Supply',
  'Electrical',
  'Electricity',
  'Drainage',
  'Traffic',
  'Traffic Management',
  'Parks & Environment'
];

const MAP_AREAS = [
  'All',
  'City Center',
  'Thatipur',
  'Lashkar',
  'Morar',
  'Gola Ka Mandir',
  'Phool Bagh',
  'Madhav Nagar',
  'Hazira',
  'DD Nagar',
  'University Road'
];

/**
 * Normalize and extract geographical coordinates from backend complaint objects
 * Safely extracts actual MongoDB coordinates (location.lat/lng or latitude/longitude)
 * Returns { lat: null, lng: null } if missing or invalid without generating fake coordinates.
 */
const extractCoordinates = (complaint) => {
  if (!complaint) return { lat: null, lng: null };

  let lat = null;
  let lng = null;

  // 1. Direct location object (from MongoDB Complaint schema: { location: { lat, lng } })
  if (complaint.location && typeof complaint.location.lat === 'number' && typeof complaint.location.lng === 'number') {
    lat = complaint.location.lat;
    lng = complaint.location.lng;
  } else if (complaint.location && typeof complaint.location === 'object' && complaint.location.lat != null && complaint.location.lng != null) {
    const pLat = parseFloat(complaint.location.lat);
    const pLng = parseFloat(complaint.location.lng);
    if (!isNaN(pLat) && !isNaN(pLng)) {
      lat = pLat;
      lng = pLng;
    }
  } else if (typeof complaint.latitude === 'number' && typeof complaint.longitude === 'number') {
    lat = complaint.latitude;
    lng = complaint.longitude;
  } else if (complaint.latitude != null && complaint.longitude != null) {
    const pLat = parseFloat(complaint.latitude);
    const pLng = parseFloat(complaint.longitude);
    if (!isNaN(pLat) && !isNaN(pLng)) {
      lat = pLat;
      lng = pLng;
    }
  } else if (complaint.location && Array.isArray(complaint.location.coordinates) && complaint.location.coordinates.length >= 2) {
    const pLng = parseFloat(complaint.location.coordinates[0]);
    const pLat = parseFloat(complaint.location.coordinates[1]);
    if (!isNaN(pLat) && !isNaN(pLng)) {
      lat = pLat;
      lng = pLng;
    }
  }

  // Ensure lat and lng are valid numbers
  if (lat == null || lng == null || isNaN(lat) || isNaN(lng)) {
    return { lat: null, lng: null };
  }

  return { lat, lng };
};

/**
 * Standardize complaint record for map rendering using actual MongoDB values
 */
const formatComplaintForMap = (c) => {
  const { lat, lng } = extractCoordinates(c);
  const id = c.complaintId || c.id || c._id || 'CMP-000';
  const title = c.title || 'Civic Grievance';
  const category = c.category || 'Other';
  const priority = c.priority || 'Medium';
  const status = c.status || 'Pending';
  const area = c.area || 'City Center';
  const department = c.departmentName || (c.department?.name) || (typeof c.department === 'string' && !c.department.startsWith('6') ? c.department : 'Unassigned');
  const reportedDate = c.createdAt ? c.createdAt.slice(0, 10) : (c.reportedDate || c.submittedDate || new Date().toISOString().slice(0, 10));
  const citizenName = c.citizenName || c.citizen?.name || 'Citizen';

  return {
    raw: c,
    id,
    title,
    category,
    priority,
    status,
    area,
    department,
    latitude: lat,
    longitude: lng,
    location: (lat != null && lng != null) ? { lat, lng } : (c.location || null),
    reportedDate,
    citizenName
  };
};

const ComplaintMap = () => {
  const navigate = useNavigate();
  const mapContainerRef = useRef(null);
  const googleMapInstance = useRef(null);
  const markersRef = useRef([]);
  const markersMapRef = useRef(new Map());
  const infoWindowRef = useRef(null);
  const heatmapLayerRef = useRef(null);

  // Environment variable for Google Maps API Key
  const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  // Data Loading states
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Location / Coordinate status feedback
  const [locateNotice, setLocateNotice] = useState(null);

  // Google Maps Loading states
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapLoadError, setMapLoadError] = useState(false);
  const [isHeatmapEnabled, setIsHeatmapEnabled] = useState(false);

  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('All');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  // Active selected complaint (for InfoWindow / popup card)
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  // Fetch real complaints from backend API
  const fetchComplaintsData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      // Fetch up to 100 records in page 1, and fetch additional pages if needed
      const response = await getComplaints({ limit: 100, page: 1 });
      let rawList = [];

      if (response && Array.isArray(response.data)) {
        rawList = response.data;
        // If there are more pages, fetch page 2 to gather more geo-pins
        if (response.totalPages > 1) {
          try {
            const page2 = await getComplaints({ limit: 100, page: 2 });
            if (page2 && Array.isArray(page2.data)) {
              rawList = [...rawList, ...page2.data];
            }
          } catch (p2Err) {
            console.warn('Page 2 fetch skipped:', p2Err.message);
          }
        }
      } else if (Array.isArray(response)) {
        rawList = response;
      }

      const formatted = rawList.map(formatComplaintForMap);
      setComplaints(formatted);
    } catch (err) {
      console.error('Failed to load real complaints for map:', err);
      setError(err.message || 'Failed to fetch complaints from backend.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial fetch
  useEffect(() => {
    fetchComplaintsData();
  }, [fetchComplaintsData]);

  // Filtered complaints computation
  const filteredComplaints = useMemo(() => {
    return complaints.filter((item) => {
      // 1. Search Query (ID, Title, Category, Area, Department, Citizen)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchId = String(item.id).toLowerCase().includes(query);
        const matchTitle = String(item.title).toLowerCase().includes(query);
        const matchCategory = String(item.category).toLowerCase().includes(query);
        const matchArea = String(item.area).toLowerCase().includes(query);
        const matchDept = String(item.department).toLowerCase().includes(query);
        const matchCitizen = String(item.citizenName).toLowerCase().includes(query);

        if (!matchId && !matchTitle && !matchCategory && !matchArea && !matchDept && !matchCitizen) {
          return false;
        }
      }

      // 2. Category
      if (categoryFilter !== 'All') {
        const cat = item.category.toLowerCase();
        const targetCat = categoryFilter.toLowerCase();
        if (cat !== targetCat && !cat.includes(targetCat) && !targetCat.includes(cat)) {
          return false;
        }
      }

      // 3. Priority
      if (priorityFilter !== 'All' && item.priority.toLowerCase() !== priorityFilter.toLowerCase()) {
        return false;
      }

      // 4. Status
      if (statusFilter !== 'All' && item.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }

      // 5. Department
      if (departmentFilter !== 'All') {
        const dept = item.department.toLowerCase();
        const targetDept = departmentFilter.toLowerCase();
        if (dept !== targetDept && !dept.includes(targetDept) && !targetDept.includes(dept)) {
          return false;
        }
      }

      // 6. Area
      if (areaFilter !== 'All') {
        const area = item.area.toLowerCase();
        const targetArea = areaFilter.toLowerCase();
        if (area !== targetArea && !area.includes(targetArea) && !targetArea.includes(area)) {
          return false;
        }
      }

      // 7. Date Range
      if (dateFilter !== 'All') {
        const itemDateStr = item.reportedDate;
        const itemTime = new Date(itemDateStr).getTime();
        const now = Date.now();
        const oneDay = 24 * 60 * 60 * 1000;

        if (dateFilter === 'Today') {
          if (now - itemTime > oneDay) return false;
        } else if (dateFilter === 'Last 7 Days') {
          if (now - itemTime > 7 * oneDay) return false;
        } else if (dateFilter === 'Last 30 Days') {
          if (now - itemTime > 30 * oneDay) return false;
        } else if (dateFilter === 'Custom') {
          if (customStartDate && itemDateStr < customStartDate) return false;
          if (customEndDate && itemDateStr > customEndDate) return false;
        }
      }

      return true;
    });
  }, [complaints, searchQuery, categoryFilter, priorityFilter, statusFilter, departmentFilter, areaFilter, dateFilter, customStartDate, customEndDate]);

  // Dynamically computed map summary counts
  const summaryCounts = useMemo(() => {
    return {
      total: filteredComplaints.length,
      highPriority: filteredComplaints.filter(c => c.priority === 'High').length,
      pending: filteredComplaints.filter(c => c.status === 'Pending').length,
      inProgress: filteredComplaints.filter(c => c.status === 'In Progress' || c.status === 'Assigned').length,
      resolved: filteredComplaints.filter(c => c.status === 'Resolved').length
    };
  }, [filteredComplaints]);

  // Auto-dismiss locate notice toast after 4.5s
  useEffect(() => {
    if (!locateNotice) return;
    const timer = setTimeout(() => {
      setLocateNotice(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [locateNotice]);

  // Reset all filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setPriorityFilter('All');
    setStatusFilter('All');
    setDepartmentFilter('All');
    setAreaFilter('All');
    setDateFilter('All');
    setCustomStartDate('');
    setCustomEndDate('');
    setSelectedComplaint(null);
    setLocateNotice(null);
    if (infoWindowRef.current) {
      infoWindowRef.current.close();
    }
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    categoryFilter !== 'All' ||
    priorityFilter !== 'All' ||
    statusFilter !== 'All' ||
    departmentFilter !== 'All' ||
    areaFilter !== 'All' ||
    dateFilter !== 'All' ||
    customStartDate ||
    customEndDate
  );

  /**
   * Locate and highlight a complaint on the map
   * - Uses actual MongoDB coordinates from location.lat & location.lng
   * - Centers map and zooms to close level (17)
   * - Highlights the marker and opens its popup/InfoWindow
   * - Safely alerts if coordinates are missing without crashing
   */
  const handleLocateComplaint = useCallback((complaint) => {
    if (!complaint) return;

    // 1. Resolve coordinates from complaint.location or complaint.latitude/longitude
    let lat = null;
    let lng = null;

    if (complaint.location && typeof complaint.location.lat === 'number' && typeof complaint.location.lng === 'number') {
      lat = complaint.location.lat;
      lng = complaint.location.lng;
    } else if (complaint.latitude != null && complaint.longitude != null && !isNaN(Number(complaint.latitude)) && !isNaN(Number(complaint.longitude))) {
      lat = Number(complaint.latitude);
      lng = Number(complaint.longitude);
    } else if (complaint.raw?.location && typeof complaint.raw.location.lat === 'number' && typeof complaint.raw.location.lng === 'number') {
      lat = complaint.raw.location.lat;
      lng = complaint.raw.location.lng;
    } else if (complaint.raw?.latitude != null && complaint.raw?.longitude != null) {
      lat = Number(complaint.raw.latitude);
      lng = Number(complaint.raw.longitude);
    }

    // 2. Safely handle missing/invalid coordinates
    if (lat == null || lng == null || isNaN(lat) || isNaN(lng)) {
      setSelectedComplaint(complaint);
      setLocateNotice('Location not available for this complaint.');
      return;
    }

    setLocateNotice(null);

    // 3. Mark selected complaint for visual highlight in list and open floating details popup
    const targetComplaint = {
      ...complaint,
      latitude: lat,
      longitude: lng,
      location: { lat, lng }
    };
    setSelectedComplaint(targetComplaint);

    // 4. Center map, set zoom level (17), find marker, highlight and open InfoWindow
    if (googleMapInstance.current && window.google?.maps) {
      const map = googleMapInstance.current;
      const targetLatLng = new window.google.maps.LatLng(lat, lng);

      map.panTo(targetLatLng);
      map.setZoom(17);

      // Find marker belonging to this complaint
      const marker = markersMapRef.current.get(String(complaint.id)) || 
        (complaint.raw?._id ? markersMapRef.current.get(String(complaint.raw._id)) : null);

      if (marker) {
        // Highlight/select marker
        marker.setZIndex(99999);
        if (typeof marker.setAnimation === 'function') {
          marker.setAnimation(window.google.maps.Animation.BOUNCE);
          setTimeout(() => {
            marker.setAnimation(null);
          }, 1400);
        }

        // Open InfoWindow
        if (!infoWindowRef.current) {
          infoWindowRef.current = new window.google.maps.InfoWindow();
        }

        const priColor = complaint.priority === 'High' ? '#dc2626' : (complaint.priority === 'Medium' ? '#d97706' : '#16a34a');
        const priBg = complaint.priority === 'High' ? '#fee2e2' : (complaint.priority === 'Medium' ? '#fef3c7' : '#dcfce7');

        infoWindowRef.current.setContent(`
          <div style="padding: 6px 4px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 250px;">
            <div style="font-size: 11px; font-weight: 700; color: #4f46e5; margin-bottom: 2px;">${complaint.id}</div>
            <div style="font-weight: 700; font-size: 13px; margin-bottom: 4px; color: #0f172a; line-height: 1.3;">${complaint.title}</div>
            <div style="font-size: 11px; color: #64748b; margin-bottom: 6px;">📍 ${complaint.area}</div>
            <div style="display: flex; gap: 4px; flex-wrap: wrap; font-size: 10px;">
              <span style="background: #f1f5f9; color: #334155; padding: 2px 6px; border-radius: 4px; font-weight: 500;">${complaint.category}</span>
              <span style="background: ${priBg}; color: ${priColor}; padding: 2px 6px; border-radius: 4px; font-weight: 600;">${complaint.priority}</span>
              <span style="background: #e0f2fe; color: #0369a1; padding: 2px 6px; border-radius: 4px; font-weight: 500;">${complaint.status}</span>
            </div>
          </div>
        `);

        infoWindowRef.current.open({
          anchor: marker,
          map: map,
          shouldFocus: false
        });
      }
    }
  }, []);

  // Recenter Map
  const handleRecenter = () => {
    if (infoWindowRef.current) {
      infoWindowRef.current.close();
    }
    if (googleMapInstance.current && window.google?.maps) {
      googleMapInstance.current.panTo(GWALIOR_CENTER);
      googleMapInstance.current.setZoom(12);
    }
    setSelectedComplaint(null);
    setLocateNotice(null);
  };

  // Fit All Markers
  const handleFitBounds = () => {
    if (googleMapInstance.current && window.google?.maps && filteredComplaints.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      let count = 0;
      filteredComplaints.forEach((c) => {
        if (c.latitude != null && c.longitude != null) {
          bounds.extend({ lat: c.latitude, lng: c.longitude });
          count++;
        }
      });
      if (count > 0) {
        googleMapInstance.current.fitBounds(bounds, { top: 50, right: 50, bottom: 50, left: 50 });
      }
    }
  };

  // Toggle Heatmap
  const handleToggleHeatmap = () => {
    if (!window.google?.maps?.visualization) return;

    if (isHeatmapEnabled) {
      if (heatmapLayerRef.current) {
        heatmapLayerRef.current.setMap(null);
      }
      setIsHeatmapEnabled(false);
    } else {
      const points = filteredComplaints.map(c => new window.google.maps.LatLng(c.latitude, c.longitude));
      if (!heatmapLayerRef.current) {
        heatmapLayerRef.current = new window.google.maps.visualization.HeatmapLayer({
          data: points,
          map: googleMapInstance.current,
          radius: 30
        });
      } else {
        heatmapLayerRef.current.setData(points);
        heatmapLayerRef.current.setMap(googleMapInstance.current);
      }
      setIsHeatmapEnabled(true);
    }
  };

  // Google Maps authentication failure handler
  useEffect(() => {
    window.gm_authFailure = () => {
      console.warn('Google Maps authentication failed - check VITE_GOOGLE_MAPS_API_KEY');
      setMapLoadError(true);
      setIsMapLoaded(false);
    };

    return () => {
      delete window.gm_authFailure;
    };
  }, []);

  // Google Maps JS API script injection (when valid apiKey is provided)
  useEffect(() => {
    const trimmedKey = (googleMapsApiKey || '').trim();
    if (!trimmedKey || trimmedKey === 'your_google_maps_api_key' || trimmedKey === 'YOUR_API_KEY') {
      setIsMapLoaded(false);
      return;
    }

    if (window.google && window.google.maps) {
      setIsMapLoaded(true);
      return;
    }

    const scriptId = 'google-maps-sdk';
    let script = document.getElementById(scriptId);

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${trimmedKey}&libraries=places,visualization`;
      script.async = true;
      script.defer = true;

      script.onload = () => {
        setIsMapLoaded(true);
        setMapLoadError(false);
      };

      script.onerror = () => {
        setMapLoadError(true);
        setIsMapLoaded(false);
      };

      document.head.appendChild(script);
    } else {
      if (window.google?.maps) {
        setIsMapLoaded(true);
      } else {
        script.addEventListener('load', () => {
          setIsMapLoaded(true);
          setMapLoadError(false);
        });
        script.addEventListener('error', () => {
          setMapLoadError(true);
          setIsMapLoaded(false);
        });
      }
    }
  }, [googleMapsApiKey]);

  // Initialize live Google Map instance
  useEffect(() => {
    if (!isMapLoaded || !mapContainerRef.current || !window.google?.maps) return;

    if (!googleMapInstance.current) {
      googleMapInstance.current = new window.google.maps.Map(mapContainerRef.current, {
        center: GWALIOR_CENTER,
        zoom: 12,
        mapTypeControl: false,
        fullscreenControl: false,
        streetViewControl: false,
        zoomControl: true,
        styles: [
          { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] }
        ]
      });
    }

    // Clear old markers
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];
    markersMapRef.current.clear();

    // Create markers for filtered complaints with valid coordinates
    filteredComplaints.forEach((complaint) => {
      if (complaint.latitude == null || complaint.longitude == null) return;

      const color = complaint.priority === 'High' 
        ? '#ef4444' 
        : complaint.priority === 'Medium' 
          ? '#f59e0b' 
          : '#10b981';

      const markerIcon = {
        path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
        fillColor: color,
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 1.5,
        scale: 1.5,
        anchor: new window.google.maps.Point(12, 22)
      };

      const marker = new window.google.maps.Marker({
        position: { lat: complaint.latitude, lng: complaint.longitude },
        map: googleMapInstance.current,
        title: `${complaint.id}: ${complaint.title}`,
        icon: markerIcon
      });

      marker.addListener('click', () => {
        handleLocateComplaint(complaint);
      });

      markersRef.current.push(marker);
      markersMapRef.current.set(String(complaint.id), marker);
      if (complaint.raw?._id) {
        markersMapRef.current.set(String(complaint.raw._id), marker);
      }
    });
  }, [isMapLoaded, filteredComplaints, handleLocateComplaint]);

  // Navigate to Complaint Details
  const handleViewComplaint = (complaintId) => {
    if (window.location.pathname.startsWith('/citizen')) {
      navigate(`/citizen/complaints/${complaintId}`);
    } else {
      navigate(`/admin/complaints/${complaintId}`);
    }
  };

  return (
    <div className="complaint-map-page">
      
      {/* 1. PAGE HEADER */}
      <header className="map-header-card">
        <div className="map-title-area">
          <h1 className="map-main-title">
            Complaint Map
            <span className="map-city-badge">
              <Compass size={12} />
              Gwalior GIS Zone (26.2183° N, 78.1828° E)
            </span>
          </h1>
          <p className="map-subtitle">
            Monitor, locate and analyze real-time civic complaints across municipal sectors.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
            onClick={() => fetchComplaintsData(true)}
            disabled={refreshing || loading}
            title="Refresh complaint map coordinates"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <div className="map-live-status">
            <span className="pulse-dot" />
            <span>Live Municipal Geotagging</span>
          </div>
        </div>
      </header>

      {/* Error state */}
      {error && (
        <div style={{
          backgroundColor: 'rgba(239, 68, 68, 0.08)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: 'var(--radius)',
          padding: '0.85rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#dc2626',
          fontSize: '0.875rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', borderColor: '#dc2626', color: '#dc2626' }}
            onClick={() => fetchComplaintsData()}
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. FILTER & SEARCH TOOLBAR */}
      <section className="map-filter-card" aria-label="Complaint Map Filters">
        {/* Search input */}
        <div className="map-filter-top-row">
          <div className="map-search-wrapper">
            <Search size={16} className="map-search-icon" />
            <input 
              type="text"
              className="map-search-input"
              placeholder="Search complaints, citizen, area or complaint ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search complaints by keyword or area"
            />
            {searchQuery && (
              <button 
                type="button" 
                className="map-search-clear-btn" 
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Filters Grid */}
        <div className="map-filters-row">
          {/* Category */}
          <div className="map-control-group">
            <label htmlFor="map-filter-cat" className="map-control-label">Category</label>
            <select
              id="map-filter-cat"
              className={`map-select ${categoryFilter !== 'All' ? 'active-filter' : ''}`}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {MAP_CATEGORIES.map(c => (
                <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>
              ))}
            </select>
          </div>

          {/* Priority */}
          <div className="map-control-group">
            <label htmlFor="map-filter-pri" className="map-control-label">Priority</label>
            <select
              id="map-filter-pri"
              className={`map-select ${priorityFilter !== 'All' ? 'active-filter' : ''}`}
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              {MAP_PRIORITIES.map(p => (
                <option key={p} value={p}>{p === 'All' ? 'All Priorities' : p}</option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div className="map-control-group">
            <label htmlFor="map-filter-st" className="map-control-label">Status</label>
            <select
              id="map-filter-st"
              className={`map-select ${statusFilter !== 'All' ? 'active-filter' : ''}`}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {MAP_STATUSES.map(s => (
                <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
              ))}
            </select>
          </div>

          {/* Department */}
          <div className="map-control-group">
            <label htmlFor="map-filter-dept" className="map-control-label">Department</label>
            <select
              id="map-filter-dept"
              className={`map-select ${departmentFilter !== 'All' ? 'active-filter' : ''}`}
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              {MAP_DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
              ))}
            </select>
          </div>

          {/* Area */}
          <div className="map-control-group">
            <label htmlFor="map-filter-area" className="map-control-label">Area</label>
            <select
              id="map-filter-area"
              className={`map-select ${areaFilter !== 'All' ? 'active-filter' : ''}`}
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
            >
              {MAP_AREAS.map(a => (
                <option key={a} value={a}>{a === 'All' ? 'All Areas' : a}</option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="map-control-group">
            <label htmlFor="map-filter-date" className="map-control-label">Date Range</label>
            <select
              id="map-filter-date"
              className={`map-select ${dateFilter !== 'All' ? 'active-filter' : ''}`}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            >
              {DATE_RANGE_OPTIONS.map(d => (
                <option key={d} value={d}>{d === 'All' ? 'All Dates' : d}</option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          <button 
            type="button" 
            className="map-reset-btn"
            onClick={handleResetFilters}
            disabled={!hasActiveFilters}
            title="Reset all search queries and map filters"
          >
            <RotateCcw size={13} />
            <span>Reset Filters</span>
          </button>
        </div>

        {/* Custom Date Range Row */}
        {dateFilter === 'Custom' && (
          <div className="map-custom-dates-row">
            <div className="map-control-group">
              <label htmlFor="map-custom-start" className="map-control-label">From Date</label>
              <input
                id="map-custom-start"
                type="date"
                className="map-date-input"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
              />
            </div>
            <div className="map-control-group">
              <label htmlFor="map-custom-end" className="map-control-label">To Date</label>
              <input
                id="map-custom-end"
                type="date"
                className="map-date-input"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
              />
            </div>
          </div>
        )}
      </section>

      {/* 3. MAP SUMMARY CARDS */}
      <section className="map-summary-strip" aria-label="Map Metrics Summary">
        {/* Total */}
        <div className="map-summary-card">
          <div className="summary-card-info">
            <span className="summary-card-label">Total Complaints</span>
            <span className="summary-card-count">{summaryCounts.total}</span>
          </div>
          <div className="summary-card-icon icon-total">
            <MapPin size={16} />
          </div>
        </div>

        {/* High Priority */}
        <div className="map-summary-card">
          <div className="summary-card-info">
            <span className="summary-card-label">High Priority</span>
            <span className="summary-card-count" style={{ color: 'var(--danger)' }}>
              {summaryCounts.highPriority}
            </span>
          </div>
          <div className="summary-card-icon icon-high">
            <AlertTriangle size={16} />
          </div>
        </div>

        {/* Pending */}
        <div className="map-summary-card">
          <div className="summary-card-info">
            <span className="summary-card-label">Pending</span>
            <span className="summary-card-count">{summaryCounts.pending}</span>
          </div>
          <div className="summary-card-icon icon-pending">
            <Clock size={16} />
          </div>
        </div>

        {/* In Progress */}
        <div className="map-summary-card">
          <div className="summary-card-info">
            <span className="summary-card-label">In Progress / Assigned</span>
            <span className="summary-card-count">{summaryCounts.inProgress}</span>
          </div>
          <div className="summary-card-icon icon-progress">
            <Activity size={16} />
          </div>
        </div>

        {/* Resolved */}
        <div className="map-summary-card">
          <div className="summary-card-info">
            <span className="summary-card-label">Resolved</span>
            <span className="summary-card-count" style={{ color: 'var(--success)' }}>
              {summaryCounts.resolved}
            </span>
          </div>
          <div className="summary-card-icon icon-resolved">
            <CheckCircle2 size={16} />
          </div>
        </div>
      </section>

      {/* 4. MAIN WORKSPACE: MAP (LEFT) & COMPLAINT LIST (RIGHT) */}
      <section className="map-workspace-grid">
        
        {/* Left: Map Container */}
        <div className="map-canvas-container">
          
          {/* Location Availability Notice */}
          {locateNotice && (
            <div style={{
              position: 'absolute',
              top: '1rem',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 50,
              backgroundColor: '#0f172a',
              color: '#ffffff',
              padding: '0.6rem 1.1rem',
              borderRadius: 'var(--radius)',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              fontSize: '0.85rem',
              pointerEvents: 'auto'
            }}>
              <AlertCircle size={16} style={{ color: '#f59e0b', flexShrink: 0 }} />
              <span>{locateNotice}</span>
              <button
                type="button"
                onClick={() => setLocateNotice(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '2px',
                  marginLeft: '0.25rem'
                }}
                aria-label="Dismiss notice"
              >
                <X size={14} />
              </button>
            </div>
          )}
          
          {/* Floating Controls */}
          <div className="map-floating-controls">
            <button 
              type="button" 
              className="map-control-btn"
              onClick={handleRecenter}
              title="Recenter Map on Gwalior Center"
            >
              <Crosshair size={14} />
              <span>Recenter Map</span>
            </button>

            <button 
              type="button" 
              className="map-control-btn"
              onClick={handleFitBounds}
              title="Fit bounds to display all current filtered markers"
            >
              <Maximize2 size={14} />
              <span>Fit All Markers</span>
            </button>

            {isMapLoaded && (
              <button 
                type="button" 
                className={`map-control-btn ${isHeatmapEnabled ? 'active' : ''}`}
                onClick={handleToggleHeatmap}
                title="Toggle complaint concentration density heatmap"
              >
                <Flame size={14} />
                <span>Complaint Heatmap</span>
              </button>
            )}
          </div>

          {/* Floating Priority Legend */}
          <div className="map-floating-legend">
            <span className="legend-item">
              <span className="legend-dot dot-high" />
              <span>High Priority</span>
            </span>
            <span className="legend-item">
              <span className="legend-dot dot-medium" />
              <span>Medium Priority</span>
            </span>
            <span className="legend-item">
              <span className="legend-dot dot-low" />
              <span>Low Priority</span>
            </span>
          </div>

          {/* Loading Indicator inside Map Canvas */}
          {loading && (
            <div style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(255, 255, 255, 0.85)',
              zIndex: 20,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.75rem'
            }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                border: '3px solid var(--border)',
                borderTopColor: 'var(--primary)',
                animation: 'spin 1s linear infinite'
              }} />
              <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)' }}>
                Loading complaint coordinates...
              </span>
            </div>
          )}

          {/* Live Google Map vs. Interactive GIS Municipal Canvas */}
          {googleMapsApiKey && isMapLoaded && !mapLoadError ? (
            /* Live Google Map Container */
            <div ref={mapContainerRef} className="google-map-element" />
          ) : (
            /* Interactive GIS Municipal Canvas */
            <div className="map-fallback-view">
              {/* GIS explanation banner */}
              <div className="map-fallback-notice">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShieldAlert size={16} style={{ color: '#b45309' }} />
                  <span>
                    <strong>Municipal GIS Vector Grid.</strong> Displaying real complaint geolocations across Gwalior municipal jurisdiction.
                  </span>
                </div>
                <span style={{ fontSize: '0.725rem', color: '#92400e', fontStyle: 'italic' }}>
                  {googleMapsApiKey ? 'Loading Google Map tiles...' : 'Add VITE_GOOGLE_MAPS_API_KEY in .env for satellite map imagery.'}
                </span>
              </div>

              {/* Interactive GIS Grid plotting complaints */}
              <div className="map-interactive-grid">
                <div className="gis-grid-label">
                  Gwalior Municipal Grid Sector [26.185°N – 26.260°N | 78.145°E – 78.235°E]
                </div>

                <div className="gis-center-marker">
                  <Compass size={120} />
                  <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Gwalior Civic Center</span>
                </div>

                {/* Plot individual complaint pins */}
                {filteredComplaints
                  .filter((complaint) => complaint.latitude != null && complaint.longitude != null)
                  .map((complaint) => {
                  // Project lat/lng to percentage on GIS canvas
                  const latSpan = GWALIOR_BOUNDS.maxLat - GWALIOR_BOUNDS.minLat;
                  const lngSpan = GWALIOR_BOUNDS.maxLng - GWALIOR_BOUNDS.minLng;

                  // Clamp percentage to 10% - 90% range for aesthetic containment
                  const clampedLat = Math.min(Math.max(complaint.latitude, GWALIOR_BOUNDS.minLat), GWALIOR_BOUNDS.maxLat);
                  const clampedLng = Math.min(Math.max(complaint.longitude, GWALIOR_BOUNDS.minLng), GWALIOR_BOUNDS.maxLng);

                  const topPercent = 88 - ((clampedLat - GWALIOR_BOUNDS.minLat) / latSpan) * 76;
                  const leftPercent = 12 + ((clampedLng - GWALIOR_BOUNDS.minLng) / lngSpan) * 76;

                  const isSelected = selectedComplaint?.id === complaint.id;
                  const priClass = complaint.priority === 'High' 
                    ? 'pin-high' 
                    : complaint.priority === 'Medium' 
                      ? 'pin-medium' 
                      : 'pin-low';

                  return (
                    <div
                      key={complaint.id}
                      className={`gis-complaint-pin ${isSelected ? 'active-pin' : ''}`}
                      style={{ top: `${topPercent}%`, left: `${leftPercent}%` }}
                      onClick={() => handleLocateComplaint(complaint)}
                      title={`${complaint.id}: ${complaint.title} (${complaint.area})`}
                    >
                      <div className={`pin-icon-wrap ${priClass}`}>
                        <div className="pin-inner-dot" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Floating Marker Info Popup Card */}
          {selectedComplaint && (
            <div className="map-marker-popup-card">
              <div className="popup-header">
                <span className="popup-id-badge">{selectedComplaint.id}</span>
                <button 
                  type="button" 
                  className="popup-close-btn"
                  onClick={() => {
                    setSelectedComplaint(null);
                    if (infoWindowRef.current) {
                      infoWindowRef.current.close();
                    }
                  }}
                  aria-label="Close details"
                >
                  <X size={14} />
                </button>
              </div>

              <h4 className="popup-title">{selectedComplaint.title}</h4>

              <div className="popup-meta-grid">
                <div className="popup-meta-item">
                  <span className="popup-meta-label">Category</span>
                  <span style={{ fontWeight: 600 }}>{selectedComplaint.category}</span>
                </div>
                <div className="popup-meta-item">
                  <span className="popup-meta-label">Priority</span>
                  <span style={{ 
                    fontWeight: 700, 
                    color: selectedComplaint.priority === 'High' 
                      ? 'var(--danger)' 
                      : selectedComplaint.priority === 'Medium' 
                        ? 'var(--warning-text)' 
                        : 'var(--success-text)' 
                  }}>
                    {selectedComplaint.priority}
                  </span>
                </div>
                <div className="popup-meta-item">
                  <span className="popup-meta-label">Status</span>
                  <span>{selectedComplaint.status}</span>
                </div>
                <div className="popup-meta-item">
                  <span className="popup-meta-label">Area</span>
                  <span>{selectedComplaint.area}</span>
                </div>
                <div className="popup-meta-item" style={{ gridColumn: 'span 2' }}>
                  <span className="popup-meta-label">Department</span>
                  <span>{selectedComplaint.department}</span>
                </div>
                {selectedComplaint.latitude != null && selectedComplaint.longitude != null && (
                  <div className="popup-meta-item" style={{ gridColumn: 'span 2' }}>
                    <span className="popup-meta-label">Coordinates</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {Number(selectedComplaint.latitude).toFixed(4)}°N, {Number(selectedComplaint.longitude).toFixed(4)}°E
                    </span>
                  </div>
                )}
              </div>

              <button 
                type="button" 
                className="popup-action-btn"
                onClick={() => handleViewComplaint(selectedComplaint.id)}
              >
                <Eye size={13} />
                <span>View Complaint Details</span>
              </button>
            </div>
          )}

        </div>

        {/* Right: Complaint List */}
        <div className="complaint-list-card">
          <div className="complaint-list-header">
            <h3 className="list-header-title">
              <span>Geo-tagged Complaints</span>
              <span className="list-counter-badge">{filteredComplaints.length}</span>
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>
              Click to locate on map
            </span>
          </div>

          <div className="complaint-scroll-feed">
            {filteredComplaints.length === 0 ? (
              <div className="map-list-empty">
                <MapPin size={32} />
                <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>No complaints match filters</span>
                <span style={{ fontSize: '0.8rem' }}>Try clearing filters or search criteria</span>
              </div>
            ) : (
              filteredComplaints.map((complaint) => {
                const isSelected = selectedComplaint?.id === complaint.id;
                const priClass = complaint.priority === 'High' 
                  ? 'badge-pri-high' 
                  : complaint.priority === 'Medium' 
                    ? 'badge-pri-medium' 
                    : 'badge-pri-low';

                const stClass = complaint.status === 'Pending'
                  ? 'badge-st-pending'
                  : complaint.status === 'Assigned'
                    ? 'badge-st-assigned'
                    : complaint.status === 'In Progress'
                      ? 'badge-st-progress'
                      : complaint.status === 'Resolved'
                        ? 'badge-st-resolved'
                        : 'badge-st-rejected';

                return (
                  <article
                    key={complaint.id}
                    className={`map-complaint-item ${isSelected ? 'selected-item' : ''}`}
                    onClick={() => handleLocateComplaint(complaint)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleLocateComplaint(complaint);
                      }
                    }}
                  >
                    <div className="item-top-row">
                      <span className="item-id">{complaint.id}</span>
                      <span className="item-area-tag">
                        <MapPin size={11} style={{ color: '#ef4444' }} />
                        {complaint.area}
                      </span>
                    </div>

                    <h4 className="item-title">{complaint.title}</h4>

                    <div className="item-badges-row">
                      <span className={`map-badge-priority ${priClass}`}>
                        {complaint.priority}
                      </span>
                      <span className={`map-badge-status ${stClass}`}>
                        {complaint.status}
                      </span>
                    </div>

                    <div className="item-dept-row">
                      <span>{complaint.department}</span>
                      <button
                        type="button"
                        className="item-locate-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLocateComplaint(complaint);
                        }}
                        title={`Locate ${complaint.id} on map`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                          color: isSelected ? 'var(--primary-dark, #3730a3)' : 'var(--primary)',
                          fontWeight: 600,
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: '2px 4px',
                          fontSize: 'inherit'
                        }}
                      >
                        Locate <ChevronRight size={13} />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>

      </section>

    </div>
  );
};

export default ComplaintMap;
