import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  MapPin, 
  Upload, 
  AlertCircle, 
  X, 
  CheckCircle, 
  Database, 
  Check, 
  Search, 
  Crosshair, 
  RotateCcw, 
  Compass
} from 'lucide-react';
import Card from '../../components/Card';
import Input from '../../components/Input';
import Select from '../../components/Select';
import Button from '../../components/Button';
import { COMPLAINT_CATEGORIES } from '../../constants/civicConstants';
import { createReportIssue, createComplaint } from '../../services/api';

// Municipal Geographic Constants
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

// Municipal Landmarks & Areas for high-speed local lookup & reverse matching
const GWALIOR_LANDMARKS = [
  { title: 'Thatipur', subtitle: 'Morar Road, Gwalior', area: 'Thatipur', lat: 26.2167, lng: 78.2052 },
  { title: 'City Center', subtitle: 'VIP Road / Station Area, Gwalior', area: 'City Center', lat: 26.2054, lng: 78.1928 },
  { title: 'Lashkar (Maharaj Bada)', subtitle: 'Bada Heritage Market, Gwalior', area: 'Lashkar', lat: 26.2023, lng: 78.1585 },
  { title: 'Morar Cantt', subtitle: 'Morar Market & Cantonment, Gwalior', area: 'Morar', lat: 26.2289, lng: 78.2256 },
  { title: 'Phool Bagh', subtitle: 'Museum & Italian Garden, Gwalior', area: 'Phool Bagh', lat: 26.2135, lng: 78.1672 },
  { title: 'Gola Ka Mandir', subtitle: 'Airport & Industrial Link Road, Gwalior', area: 'Gola Ka Mandir', lat: 26.2415, lng: 78.2104 },
  { title: 'Hazira', subtitle: 'Near Tansen Tomb, Gwalior', area: 'Hazira', lat: 26.2341, lng: 78.1765 },
  { title: 'DD Nagar (Deen Dayal Nagar)', subtitle: 'Residential Sector, Gwalior', area: 'DD Nagar', lat: 26.2482, lng: 78.2215 },
  { title: 'Madhav Nagar', subtitle: 'Jhansi Road, Gwalior', area: 'Madhav Nagar', lat: 26.2012, lng: 78.1724 },
  { title: 'Gwalior Railway Station', subtitle: 'Platform Road, Gwalior', area: 'City Center', lat: 26.2183, lng: 78.1828 },
  { title: 'Jiwaji University', subtitle: 'University Campus Road, Gwalior', area: 'University Road', lat: 26.1956, lng: 78.1798 },
  { title: 'Gwalior Fort', subtitle: 'Fort Hill & Archaeological Zone, Gwalior', area: 'Lashkar', lat: 26.2307, lng: 78.1698 }
];

const ReportComplaint = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const searchInputRef = useRef(null);
  const mapContainerRef = useRef(null);
  const gisCanvasRef = useRef(null);
  const googleMapRef = useRef(null);
  const markerRef = useRef(null);

  // Form Fields
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'Road Maintenance & Potholes',
    severity: 'Medium',
    address: '',
    area: 'City Center'
  });

  // Location System States
  const [selectedCoords, setSelectedCoords] = useState({ lat: null, lng: null });
  const [selectedLocation, setSelectedLocation] = useState(null); // { lat, lng, address, area }
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSuggestions, setSearchSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapLoadError, setMapLoadError] = useState(false);

  // File Upload & Submit States
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // 1. Google Maps JS SDK Loader (reusing VITE_GOOGLE_MAPS_API_KEY if present)
  useEffect(() => {
    const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
    if (!apiKey || apiKey === 'your_google_maps_api_key' || apiKey === 'YOUR_API_KEY') {
      setIsMapLoaded(false);
      return;
    }

    if (window.google?.maps) {
      setIsMapLoaded(true);
      return;
    }

    const scriptId = 'google-maps-sdk';
    let script = document.getElementById(scriptId);

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places,visualization`;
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
  }, []);

  // Catch Google Maps auth failure
  useEffect(() => {
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      console.warn('Google Maps authentication failed in ReportComplaint');
      setMapLoadError(true);
      setIsMapLoaded(false);
      if (typeof prevAuthFailure === 'function') prevAuthFailure();
    };

    return () => {
      window.gm_authFailure = prevAuthFailure;
    };
  }, []);

  // 2. Centralized coordinate selection and reverse-geocoding handler
  const handleCoordinatesSelected = useCallback(async (lat, lng, labelHint = '') => {
    if (lat == null || lng == null || isNaN(lat) || isNaN(lng)) return;

    const numLat = parseFloat(Number(lat).toFixed(6));
    const numLng = parseFloat(Number(lng).toFixed(6));

    setSelectedCoords({ lat: numLat, lng: numLng });
    setLocationError('');
    setErrorMessage('');

    // Update marker on Google Map if loaded
    if (googleMapRef.current && window.google?.maps) {
      const latLng = new window.google.maps.LatLng(numLat, numLng);
      googleMapRef.current.panTo(latLng);

      if (markerRef.current) {
        markerRef.current.setPosition(latLng);
        markerRef.current.setMap(googleMapRef.current);
      } else {
        markerRef.current = new window.google.maps.Marker({
          position: latLng,
          map: googleMapRef.current,
          draggable: true,
          animation: window.google.maps.Animation.DROP,
          title: 'Selected Civic Issue Location'
        });

        markerRef.current.addListener('dragend', (e) => {
          handleCoordinatesSelected(e.latLng.lat(), e.latLng.lng());
        });
      }
    }

    // Determine nearest landmark / sector area
    let nearestArea = 'City Center';
    let nearestTitle = '';
    let minDistance = Infinity;

    GWALIOR_LANDMARKS.forEach((lm) => {
      const dist = Math.hypot(lm.lat - numLat, lm.lng - numLng);
      if (dist < minDistance) {
        minDistance = dist;
        nearestArea = lm.area;
        nearestTitle = lm.title;
      }
    });

    let resolvedAddress = labelHint || '';

    // Step A: Attempt Google Maps Geocoder if available
    if (!resolvedAddress && window.google?.maps?.Geocoder) {
      try {
        const geocoder = new window.google.maps.Geocoder();
        const result = await new Promise((resolve) => {
          geocoder.geocode({ location: { lat: numLat, lng: numLng } }, (results, status) => {
            if (status === 'OK' && results && results[0]) {
              resolve(results[0].formatted_address);
            } else {
              resolve(null);
            }
          });
        });
        if (result) {
          resolvedAddress = result;
        }
      } catch (e) {
        console.warn('Google reverse geocoding warning:', e);
      }
    }

    // Step B: Attempt OpenStreetMap Nominatim reverse geocode as fallback
    if (!resolvedAddress) {
      try {
        const resp = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${numLat}&lon=${numLng}`,
          { headers: { Accept: 'application/json' } }
        );
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.display_name) {
            resolvedAddress = data.display_name;
            if (data.address?.suburb || data.address?.neighbourhood) {
              nearestArea = data.address.suburb || data.address.neighbourhood;
            }
          }
        }
      } catch {
        // Fallback silently if offline or blocked
      }
    }

    // Step C: Fallback to nearest landmark or coordinates descriptor
    if (!resolvedAddress) {
      if (minDistance < 0.035) {
        resolvedAddress = `Near ${nearestTitle}, ${nearestArea}, Gwalior`;
      } else {
        resolvedAddress = `Point (${numLat}, ${numLng}) - ${nearestArea}`;
      }
    }

    setSelectedLocation({
      lat: numLat,
      lng: numLng,
      address: resolvedAddress,
      area: nearestArea
    });

    // Automatically set address in form if empty
    setFormData((prev) => ({
      ...prev,
      address: prev.address.trim() ? prev.address : resolvedAddress,
      area: nearestArea || prev.area
    }));
  }, []);

  // 3. Initialize Google Map instance when map script is ready
  useEffect(() => {
    if (!isMapLoaded || mapLoadError || !mapContainerRef.current || !window.google?.maps) return;

    if (!googleMapRef.current) {
      const initialCenter = selectedCoords.lat != null && selectedCoords.lng != null
        ? { lat: selectedCoords.lat, lng: selectedCoords.lng }
        : GWALIOR_CENTER;

      const map = new window.google.maps.Map(mapContainerRef.current, {
        center: initialCenter,
        zoom: selectedCoords.lat != null ? 16 : 13,
        mapTypeControl: false,
        fullscreenControl: false,
        streetViewControl: false,
        zoomControl: true,
        styles: [
          { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] }
        ]
      });

      map.addListener('click', (e) => {
        handleCoordinatesSelected(e.latLng.lat(), e.latLng.lng());
      });

      googleMapRef.current = map;

      // If coordinates were already chosen before map initialized, create marker
      if (selectedCoords.lat != null && selectedCoords.lng != null) {
        markerRef.current = new window.google.maps.Marker({
          position: { lat: selectedCoords.lat, lng: selectedCoords.lng },
          map,
          draggable: true,
          animation: window.google.maps.Animation.DROP,
          title: 'Selected Civic Issue Location'
        });

        markerRef.current.addListener('dragend', (e) => {
          handleCoordinatesSelected(e.latLng.lat(), e.latLng.lng());
        });
      }
    }
  }, [isMapLoaded, mapLoadError, selectedCoords.lat, selectedCoords.lng, handleCoordinatesSelected]);

  // 4. "Use Current Location" GPS Handler
  const handleUseCurrentLocation = () => {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        await handleCoordinatesSelected(lat, lng, 'Current GPS Location');
        if (googleMapRef.current) {
          googleMapRef.current.setZoom(16);
        }
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        let msg = 'Failed to retrieve your current location.';
        if (err.code === 1) {
          msg = 'Location permission was denied. Please allow location access or select your location on the map.';
        } else if (err.code === 2) {
          msg = 'Location information is currently unavailable. Please pick a location on the map.';
        } else if (err.code === 3) {
          msg = 'Location request timed out. Please try again or select on the map.';
        }
        setLocationError(msg);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // 5. Search Location input & autocomplete suggestions
  const handleSearchInputChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    setLocationError('');

    if (!query.trim()) {
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const q = query.toLowerCase().trim();

    // Instant local matches
    const localMatches = GWALIOR_LANDMARKS.filter(
      (lm) =>
        lm.title.toLowerCase().includes(q) ||
        lm.subtitle.toLowerCase().includes(q) ||
        lm.area.toLowerCase().includes(q)
    ).map((lm) => ({
      title: lm.title,
      subtitle: lm.subtitle,
      lat: lm.lat,
      lng: lm.lng,
      area: lm.area,
      isLocal: true
    }));

    setSearchSuggestions(localMatches);
    setShowSuggestions(true);

    // Google Places autocomplete predictions if available
    if (window.google?.maps?.places?.AutocompleteService) {
      try {
        const service = new window.google.maps.places.AutocompleteService();
        service.getPlacePredictions(
          {
            input: query,
            componentRestrictions: { country: 'in' },
            bounds: new window.google.maps.LatLngBounds(
              { lat: GWALIOR_BOUNDS.minLat, lng: GWALIOR_BOUNDS.minLng },
              { lat: GWALIOR_BOUNDS.maxLat, lng: GWALIOR_BOUNDS.maxLng }
            )
          },
          (predictions, status) => {
            if (status === window.google.maps.places.PlacesServiceStatus.OK && predictions) {
              const googleResults = predictions.slice(0, 5).map((p) => ({
                title: p.structured_formatting?.main_text || p.description,
                subtitle: p.structured_formatting?.secondary_text || '',
                placeId: p.place_id,
                isGoogle: true
              }));
              setSearchSuggestions([...localMatches, ...googleResults]);
            }
          }
        );
      } catch (err) {
        console.warn('Autocomplete service warning:', err);
      }
    }
  };

  const handleSelectSuggestion = async (item) => {
    setShowSuggestions(false);
    setSearchQuery(item.title);

    if (item.isLocal && item.lat && item.lng) {
      await handleCoordinatesSelected(item.lat, item.lng, `${item.title}, ${item.subtitle || ''}`);
      if (googleMapRef.current) {
        googleMapRef.current.setZoom(16);
      }
    } else if (item.isGoogle && item.placeId && window.google?.maps?.Geocoder) {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ placeId: item.placeId }, (results, status) => {
        if (status === 'OK' && results && results[0]) {
          const loc = results[0].geometry.location;
          handleCoordinatesSelected(loc.lat(), loc.lng(), results[0].formatted_address);
          if (googleMapRef.current) {
            googleMapRef.current.setZoom(16);
          }
        }
      });
    }
  };

  const handleSearchSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setShowSuggestions(false);
    setLocationError('');

    // Match local landmark
    const q = searchQuery.toLowerCase().trim();
    const match = GWALIOR_LANDMARKS.find(
      (lm) =>
        lm.title.toLowerCase().includes(q) ||
        lm.subtitle.toLowerCase().includes(q) ||
        lm.area.toLowerCase().includes(q)
    );

    if (match) {
      await handleCoordinatesSelected(match.lat, match.lng, `${match.title}, ${match.subtitle}`);
      if (googleMapRef.current) googleMapRef.current.setZoom(16);
      setIsSearching(false);
      return;
    }

    // Google geocoder
    if (window.google?.maps?.Geocoder) {
      try {
        const geocoder = new window.google.maps.Geocoder();
        const res = await new Promise((resolve) => {
          geocoder.geocode(
            { address: `${searchQuery}, Gwalior, Madhya Pradesh` },
            (results, status) => {
              if (status === 'OK' && results && results[0]) {
                resolve(results[0]);
              } else {
                resolve(null);
              }
            }
          );
        });
        if (res) {
          const loc = res.geometry.location;
          await handleCoordinatesSelected(loc.lat(), loc.lng(), res.formatted_address);
          if (googleMapRef.current) googleMapRef.current.setZoom(16);
          setIsSearching(false);
          return;
        }
      } catch (err) {
        console.warn('Google search warning:', err);
      }
    }

    // Nominatim geocoder
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery + ', Gwalior')}&limit=1`,
        { headers: { Accept: 'application/json' } }
      );
      if (resp.ok) {
        const data = await resp.json();
        if (data && data[0]) {
          const lat = parseFloat(data[0].lat);
          const lon = parseFloat(data[0].lon);
          await handleCoordinatesSelected(lat, lon, data[0].display_name);
          if (googleMapRef.current) googleMapRef.current.setZoom(16);
          setIsSearching(false);
          return;
        }
      }
    } catch (err) {
      console.warn('Nominatim search warning:', err);
    }

    setIsSearching(false);
    setLocationError(`No locations found matching "${searchQuery}". Please click directly on the map to pinpoint the exact spot.`);
  };

  // 6. GIS canvas click handler (fallback when Google Maps is unavailable)
  const handleGisCanvasClick = (e) => {
    if (!gisCanvasRef.current) return;
    const rect = gisCanvasRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const percentX = Math.max(0, Math.min(1, clickX / rect.width));
    const percentY = Math.max(0, Math.min(1, clickY / rect.height));

    const latSpan = GWALIOR_BOUNDS.maxLat - GWALIOR_BOUNDS.minLat;
    const lngSpan = GWALIOR_BOUNDS.maxLng - GWALIOR_BOUNDS.minLng;

    const lat = GWALIOR_BOUNDS.maxLat - percentY * latSpan;
    const lng = GWALIOR_BOUNDS.minLng + percentX * lngSpan;

    handleCoordinatesSelected(lat, lng);
  };

  // 7. [Change Location] Handler
  const handleChangeLocation = () => {
    setSelectedCoords({ lat: null, lng: null });
    setSelectedLocation(null);
    if (markerRef.current) {
      markerRef.current.setMap(null);
      markerRef.current = null;
    }
    setSearchQuery('');
    setSearchSuggestions([]);
    setShowSuggestions(false);
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  };

  // Input changes
  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setErrorMessage('');
  };

  // File Upload Handlers
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('Image file size must be less than 5MB.');
      return;
    }

    setImageFile(file);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImagePreview(URL.createObjectURL(file));
    setErrorMessage('');
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    // Field validations
    if (!formData.title.trim() || !formData.description.trim() || !formData.address.trim()) {
      setErrorMessage('Please complete all required fields.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Required coordinates validation
    if (
      selectedCoords.lat == null ||
      selectedCoords.lng == null ||
      isNaN(selectedCoords.lat) ||
      isNaN(selectedCoords.lng)
    ) {
      setErrorMessage('Please select a location before submitting.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setLoading(true);

    try {
      const lat = Number(selectedCoords.lat);
      const lng = Number(selectedCoords.lng);

      let payload;
      if (imageFile) {
        payload = new FormData();
        payload.append('title', formData.title.trim());
        payload.append('description', formData.description.trim());
        if (formData.category) payload.append('category', formData.category);
        payload.append('severity', formData.severity);
        payload.append('address', formData.address.trim());
        payload.append('area', formData.area);
        payload.append('latitude', String(lat));
        payload.append('longitude', String(lng));
        payload.append('location', JSON.stringify({ lat, lng }));
        payload.append('image', imageFile);
      } else {
        payload = {
          title: formData.title.trim(),
          description: formData.description.trim(),
          category: formData.category,
          severity: formData.severity,
          address: formData.address.trim(),
          area: formData.area,
          latitude: lat,
          longitude: lng,
          location: { lat, lng }
        };
      }

      let response;
      try {
        response = await createReportIssue(payload);
      } catch (issueErr) {
        response = await createComplaint(payload);
      }

      setSuccessMessage(
        response.message || 'Civic issue reported successfully and stored in the database with location!'
      );

      setTimeout(() => {
        navigate('/citizen/complaints');
      }, 1500);
    } catch (err) {
      console.error('Failed to submit report issue:', err);
      setErrorMessage(
        err.message || 'Failed to submit report. Please check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ maxWidth: '800px', margin: '0 auto', paddingBottom: '3rem' }}>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <h1 className="page-title">Report an Issue</h1>
          <p className="page-subtitle">Help improve the city by reporting civic problems directly to municipal authorities.</p>
        </div>
      </div>

      {errorMessage && (
        <div style={{
          backgroundColor: '#fee2e2',
          border: '1px solid #ef4444',
          color: '#991b1b',
          padding: '1rem',
          borderRadius: 'var(--radius-sm)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.5rem'
        }}>
          <AlertCircle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: '0.9rem', fontWeight: '500' }}>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div style={{
          backgroundColor: '#dcfce7',
          border: '1px solid #22c55e',
          color: '#166534',
          padding: '1rem',
          borderRadius: 'var(--radius-sm)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.5rem'
        }}>
          <CheckCircle size={20} color="#16a34a" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: '0.9rem', fontWeight: '500' }}>{successMessage}</span>
        </div>
      )}

      <Card style={{ padding: '2rem' }}>
        <form onSubmit={handleSubmit}>
          <Input 
            label="Issue Title" 
            id="title" 
            placeholder="e.g. Large pothole on main road near Thatipur" 
            value={formData.title}
            onChange={(e) => handleInputChange('title', e.target.value)}
            required 
          />
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '1rem' }}>
            <label htmlFor="description" style={{ fontWeight: '500', fontSize: '0.9rem' }}>Description</label>
            <textarea 
              id="description" 
              rows="4" 
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              style={{
                padding: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                fontFamily: 'inherit',
                fontSize: '1rem',
                resize: 'vertical'
              }} 
              placeholder="Describe the issue in detail, including hazards or urgent risks..."
              required
            ></textarea>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Select 
              label="Category (AI can also auto-classify)" 
              id="category"
              options={COMPLAINT_CATEGORIES}
              value={formData.category}
              onChange={(e) => handleInputChange('category', e.target.value)}
            />
            <Select 
              label="Perceived Severity" 
              id="severity"
              options={['Low', 'Medium', 'High', 'Critical']}
              value={formData.severity}
              onChange={(e) => handleInputChange('severity', e.target.value)}
              required
            />
          </div>

          {/* =========================================================================
              INTERACTIVE LOCATION SECTION
              ========================================================================= */}
          <div style={{ margin: '1.75rem 0 1.25rem 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.25rem' }}>
              <label style={{ fontWeight: '600', fontSize: '0.95rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <MapPin size={18} color="var(--primary)" />
                <span>Issue Location</span>
                <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Search, use GPS, or click on the map to pinpoint location
              </span>
            </div>

            {/* 1. Search / Type Location & 2. Use Current Location Row */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.65rem', flexWrap: 'wrap' }}>
              {/* Search Input Box */}
              <div style={{ flex: '1 1 260px', position: 'relative' }}>
                <div style={{
                  position: 'absolute',
                  left: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  pointerEvents: 'none'
                }}>
                  <Search size={16} />
                </div>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search or type a location..."
                  value={searchQuery}
                  onChange={handleSearchInputChange}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearchSubmit(e); } }}
                  onFocus={() => { if (searchQuery.trim() && searchSuggestions.length > 0) setShowSuggestions(true); }}
                  style={{
                    width: '100%',
                    padding: '0.65rem 2rem 0.65rem 2.25rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    fontSize: '0.9rem',
                    outline: 'none',
                    backgroundColor: '#ffffff',
                    color: 'var(--text-main)',
                    boxSizing: 'border-box'
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => { setSearchQuery(''); setSearchSuggestions([]); setShowSuggestions(false); }}
                    style={{
                      position: 'absolute',
                      right: '0.65rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: '2px',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}

                {/* Autocomplete Suggestions Dropdown */}
                {showSuggestions && searchSuggestions.length > 0 && (
                  <div style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    backgroundColor: '#ffffff',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.12)',
                    zIndex: 50,
                    marginTop: '4px',
                    maxHeight: '220px',
                    overflowY: 'auto'
                  }}>
                    {searchSuggestions.map((item, idx) => (
                      <div
                        key={idx}
                        onClick={() => handleSelectSuggestion(item)}
                        style={{
                          padding: '0.6rem 0.85rem',
                          cursor: 'pointer',
                          borderBottom: idx < searchSuggestions.length - 1 ? '1px solid #f1f5f9' : 'none',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          fontSize: '0.85rem',
                          color: 'var(--text-main)',
                          transition: 'background-color 0.15s'
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; }}
                      >
                        <MapPin size={15} color="var(--primary)" style={{ flexShrink: 0 }} />
                        <div>
                          <div style={{ fontWeight: 600 }}>{item.title}</div>
                          {item.subtitle && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{item.subtitle}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Use Current Location Button */}
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={isLocating}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.65rem 1rem',
                  backgroundColor: '#f8fafc',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  color: 'var(--primary)',
                  cursor: isLocating ? 'not-allowed' : 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s'
                }}
                title="Detect GPS coordinates using browser"
              >
                {isLocating ? (
                  <>
                    <div style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '50%',
                      border: '2px solid var(--border)',
                      borderTopColor: 'var(--primary)',
                      animation: 'spin 1s linear infinite'
                    }} />
                    <span>Detecting GPS...</span>
                  </>
                ) : (
                  <>
                    <Crosshair size={16} />
                    <span>Use Current Location</span>
                  </>
                )}
              </button>
            </div>

            {/* Location Notice / Error Alert */}
            {locationError && (
              <div style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                padding: '0.65rem 0.85rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.85rem',
                marginBottom: '0.65rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertCircle size={16} color="#dc2626" style={{ flexShrink: 0 }} />
                  <span>{locationError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLocationError('')}
                  style={{ background: 'none', border: 'none', color: '#991b1b', cursor: 'pointer', padding: '2px' }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* 3. Select on Map (Interactive Map Picker) */}
            <div style={{
              position: 'relative',
              height: '240px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              overflow: 'hidden',
              backgroundColor: '#f8fafc',
              marginBottom: '0.75rem'
            }}>
              {isMapLoaded && !mapLoadError ? (
                /* Live Google Map container */
                <div 
                  ref={mapContainerRef} 
                  style={{ width: '100%', height: '100%' }} 
                />
              ) : (
                /* Interactive GIS Municipal Grid Canvas */
                <div
                  ref={gisCanvasRef}
                  onClick={handleGisCanvasClick}
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    cursor: 'crosshair',
                    backgroundColor: '#f8fafc',
                    backgroundImage: `
                      linear-gradient(to right, rgba(226, 232, 240, 0.7) 1px, transparent 1px),
                      linear-gradient(to bottom, rgba(226, 232, 240, 0.7) 1px, transparent 1px)
                    `,
                    backgroundSize: '36px 36px',
                    userSelect: 'none'
                  }}
                  title="Click anywhere on the grid to pinpoint complaint location"
                >
                  {/* Municipal Grid Sector Badge */}
                  <div style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    backgroundColor: 'rgba(255, 255, 255, 0.92)',
                    border: '1px solid var(--border)',
                    padding: '0.25rem 0.55rem',
                    borderRadius: '4px',
                    color: 'var(--text-muted)',
                    zIndex: 5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    <Compass size={13} color="var(--primary)" />
                    <span>Gwalior Municipal Sector (26.185°N – 26.260°N | 78.145°E – 78.235°E)</span>
                  </div>

                  {/* Instructions Ribbon */}
                  <div style={{
                    position: 'absolute',
                    bottom: '8px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: '0.75rem',
                    fontWeight: 500,
                    backgroundColor: 'rgba(15, 23, 42, 0.85)',
                    color: '#ffffff',
                    padding: '0.3rem 0.8rem',
                    borderRadius: '9999px',
                    pointerEvents: 'none',
                    zIndex: 5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    <MapPin size={13} color="#f59e0b" />
                    <span>Click anywhere on the map grid to set location</span>
                  </div>

                  {/* Landmarks on the GIS canvas */}
                  {GWALIOR_LANDMARKS.slice(0, 6).map((lm, idx) => {
                    const top = ((GWALIOR_BOUNDS.maxLat - lm.lat) / (GWALIOR_BOUNDS.maxLat - GWALIOR_BOUNDS.minLat)) * 100;
                    const left = ((lm.lng - GWALIOR_BOUNDS.minLng) / (GWALIOR_BOUNDS.maxLng - GWALIOR_BOUNDS.minLng)) * 100;
                    return (
                      <div
                        key={idx}
                        style={{
                          position: 'absolute',
                          top: `${Math.max(10, Math.min(90, top))}%`,
                          left: `${Math.max(10, Math.min(90, left))}%`,
                          transform: 'translate(-50%, -50%)',
                          pointerEvents: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '3px',
                          opacity: 0.65
                        }}
                      >
                        <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary)' }} />
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', whiteSpace: 'nowrap', fontWeight: 500 }}>
                          {lm.title}
                        </span>
                      </div>
                    );
                  })}

                  {/* Marker Pin on GIS canvas */}
                  {selectedCoords.lat != null && selectedCoords.lng != null && (
                    <div style={{
                      position: 'absolute',
                      top: `${Math.max(5, Math.min(95, ((GWALIOR_BOUNDS.maxLat - selectedCoords.lat) / (GWALIOR_BOUNDS.maxLat - GWALIOR_BOUNDS.minLat)) * 100))}%`,
                      left: `${Math.max(5, Math.min(95, ((selectedCoords.lng - GWALIOR_BOUNDS.minLng) / (GWALIOR_BOUNDS.maxLng - GWALIOR_BOUNDS.minLng)) * 100))}%`,
                      transform: 'translate(-50%, -100%)',
                      pointerEvents: 'none',
                      zIndex: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center'
                    }}>
                      <div style={{
                        backgroundColor: '#ef4444',
                        color: '#fff',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontSize: '10px',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                        marginBottom: '2px'
                      }}>
                        Selected Point
                      </div>
                      <MapPin size={28} color="#ef4444" fill="#fee2e2" />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 4. Selected Location Preview */}
            {selectedCoords.lat != null && selectedCoords.lng != null ? (
              <div style={{
                padding: '0.85rem 1rem',
                backgroundColor: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '1rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    backgroundColor: '#dcfce7',
                    color: '#15803d',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '2px'
                  }}>
                    <Check size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Location
                    </div>
                    <div style={{ fontWeight: 600, color: '#14532d', fontSize: '0.92rem', marginTop: '1px' }}>
                      {selectedLocation?.address || formData.address || 'Location selected on map'}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#15803d', marginTop: '3px', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                      <span><strong>Latitude:</strong> {selectedCoords.lat}</span>
                      <span><strong>Longitude:</strong> {selectedCoords.lng}</span>
                      {selectedLocation?.area && <span><strong>Zone:</strong> {selectedLocation.area}</span>}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleChangeLocation}
                  style={{
                    padding: '0.4rem 0.8rem',
                    backgroundColor: '#ffffff',
                    border: '1px solid #86efac',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: '#166534',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    transition: 'all 0.15s'
                  }}
                  title="Change or reselect location"
                >
                  <RotateCcw size={13} />
                  <span>Change Location</span>
                </button>
              </div>
            ) : (
              <div style={{
                padding: '0.75rem 1rem',
                backgroundColor: '#fffbeb',
                border: '1px dashed #fcd34d',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                fontSize: '0.85rem',
                color: '#92400e'
              }}>
                <AlertCircle size={16} color="#d97706" style={{ flexShrink: 0 }} />
                <span>No location selected yet. Please search, click "Use Current Location", or click anywhere on the map to pinpoint.</span>
              </div>
            )}

            {/* Address Field */}
            <Input 
              id="address" 
              label="Street Address / Landmark Details"
              placeholder="Enter exact landmark or street address (e.g. Near Thatipur Petrol Pump)" 
              value={formData.address}
              onChange={(e) => handleInputChange('address', e.target.value)}
              required 
            />
          </div>

          {/* Image Upload Box */}
          <div style={{ margin: '1.5rem 0' }}>
            <label style={{ fontWeight: '500', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>
              Upload Image (Recommended for AI routing & inspection)
            </label>
            
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/png, image/jpeg, image/jpg, image/webp"
              style={{ display: 'none' }}
            />

            {!imagePreview ? (
              <div 
                onClick={() => fileInputRef.current?.click()}
                style={{ 
                  padding: '2rem', 
                  border: '2px dashed var(--border)', 
                  borderRadius: 'var(--radius-sm)',
                  textAlign: 'center',
                  cursor: 'pointer',
                  backgroundColor: '#f8fafc',
                  transition: 'background-color 0.2s'
                }}
              >
                <Upload size={32} color="var(--primary)" style={{ margin: '0 auto 0.5rem auto' }} />
                <p style={{ color: 'var(--text-main)', fontWeight: '500' }}>Click to upload photo or drag & drop</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>PNG, JPG, WEBP up to 5MB</p>
              </div>
            ) : (
              <div style={{
                position: 'relative',
                display: 'inline-block',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                overflow: 'hidden',
                backgroundColor: '#f8fafc',
                padding: '0.5rem'
              }}>
                <img 
                  src={imagePreview} 
                  alt="Complaint Preview" 
                  style={{
                    maxHeight: '180px',
                    borderRadius: 'var(--radius-sm)',
                    objectFit: 'cover',
                    display: 'block'
                  }}
                />
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    backgroundColor: 'rgba(0,0,0,0.6)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '50%',
                    width: '28px',
                    height: '28px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                  title="Remove image"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginTop: '0.6rem',
              fontSize: '0.8rem',
              color: imagePreview ? '#15803d' : 'var(--text-muted)',
              backgroundColor: imagePreview ? '#f0fdf4' : 'transparent',
              padding: imagePreview ? '0.4rem 0.6rem' : '0',
              borderRadius: '6px',
              border: imagePreview ? '1px solid #bbf7d0' : 'none',
              width: 'fit-content'
            }}>
              <Database size={15} color={imagePreview ? '#16a34a' : 'var(--primary)'} />
              <span>
                {imagePreview 
                  ? 'Image attached for upload (JPEG, PNG, WEBP up to 5MB).' 
                  : 'Images are safely uploaded and stored in your MongoDB database (up to 5MB).'}
              </span>
            </div>
          </div>

          <div style={{
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            padding: '1rem',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            gap: '0.75rem',
            marginBottom: '1.5rem'
          }}>
            <AlertCircle color="#2563eb" style={{ flexShrink: 0 }} />
            <p style={{ fontSize: '0.85rem', color: '#1e40af' }}>
              Our automated system will inspect your complaint and automatically route it to the relevant department (Road Maintenance, Sanitation, or Electricity).
            </p>
          </div>

          <div className="flex justify-between items-center mt-4">
            <Button variant="outline" type="button" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Submitting Issue...' : 'Submit Complaint'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default ReportComplaint;