import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  campusLocations,
  CHITKARA_CAMPUS_CENTER,
  CAMPUS_MAIN_GATE,
} from '../data/campusLocations';

const LOCATION_TYPES = ['All', 'Academic', 'Facility', 'Residential', 'Sports', 'Career', 'Administration'];

const TILE_LAYERS = {
  osm: {
    label: 'OSM Standard',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  voyager: {
    label: 'Clean',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    maxZoom: 19,
  },
  topo: {
    label: 'Topo',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM | Style: &copy; OpenTopoMap',
    maxZoom: 17,
  },
};

const LEGEND_ITEMS = [
  { label: 'Academic', color: '#3b82f6' },
  { label: 'Facility & Dining', color: '#f59e0b' },
  { label: 'Residential', color: '#10b981' },
  { label: 'Sports', color: '#ef4444' },
  { label: 'Career & Admin', color: '#0ea5e9' },
];

function getDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function getOccupancyColor(pct) {
  if (pct >= 80) return '#e11d48';
  if (pct >= 55) return '#d97706';
  return '#16a34a';
}

function createMarkerIcon(L, loc, isSelected) {
  return L.divIcon({
    className: 'map-osm-marker',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `
      <div class="map-pin-wrapper ${isSelected ? 'selected' : ''}">
        <div class="map-pin-circle" style="background:${loc.color};">${loc.shortName}</div>
        <span class="map-pin-label">${loc.name}</span>
      </div>
    `,
  });
}

export default function CampusMap() {
  const [query, setQuery] = useState('');
  const [activeType, setActiveType] = useState('All');
  const [selectedId, setSelectedId] = useState(campusLocations[0]?.id ?? null);
  const [tileStyle, setTileStyle] = useState('osm');
  const [userPosition, setUserPosition] = useState(null);
  const [showRoute, setShowRoute] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [leafletError, setLeafletError] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const userMarkerRef = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return campusLocations.filter((loc) => {
      const matchesType = activeType === 'All' || loc.type === activeType;
      if (!matchesType) return false;
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.shortName.toLowerCase().includes(q) ||
        loc.zone.toLowerCase().includes(q) ||
        loc.type.toLowerCase().includes(q) ||
        loc.facilities.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [query, activeType]);

  const selectedLocation = useMemo(
    () => campusLocations.find((loc) => loc.id === selectedId) || null,
    [selectedId]
  );

  const routeOrigin = useMemo(() => {
    if (userPosition) {
      const dist = getDistanceMeters(
        userPosition.lat,
        userPosition.lng,
        CHITKARA_CAMPUS_CENTER.lat,
        CHITKARA_CAMPUS_CENTER.lng
      );
      if (dist <= 5000) {
        return { lat: userPosition.lat, lng: userPosition.lng, name: 'Your Location' };
      }
    }
    return CAMPUS_MAIN_GATE;
  }, [userPosition]);

  const routeMetrics = useMemo(() => {
    if (!selectedLocation) return null;
    const meters = getDistanceMeters(
      routeOrigin.lat,
      routeOrigin.lng,
      selectedLocation.lat,
      selectedLocation.lng
    );
    const walkMins = Math.max(1, Math.round(meters / 75));
    return { meters, walkMins, fromName: routeOrigin.name };
  }, [routeOrigin, selectedLocation]);

  // Initialize Leaflet map centered on Chitkara University, Rajpura
  useEffect(() => {
    const L = window.L;
    if (!L) {
      setLeafletError(true);
      return undefined;
    }
    if (!mapContainerRef.current || mapInstanceRef.current) return undefined;

    const map = L.map(mapContainerRef.current, {
      center: [CHITKARA_CAMPUS_CENTER.lat, CHITKARA_CAMPUS_CENTER.lng],
      zoom: CHITKARA_CAMPUS_CENTER.zoom,
      zoomControl: true,
    });

    const initialLayer = TILE_LAYERS.osm;
    tileLayerRef.current = L.tileLayer(initialLayer.url, {
      attribution: initialLayer.attribution,
      maxZoom: initialLayer.maxZoom,
    }).addTo(map);

    L.circle([CHITKARA_CAMPUS_CENTER.lat, CHITKARA_CAMPUS_CENTER.lng], {
      radius: 260,
      color: '#7667d2',
      weight: 1.5,
      opacity: 0.45,
      fillColor: '#7667d2',
      fillOpacity: 0.05,
      dashArray: '6 6',
    })
      .bindTooltip(CHITKARA_CAMPUS_CENTER.name, { direction: 'top' })
      .addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  // Switch tile layer
  useEffect(() => {
    const L = window.L;
    const map = mapInstanceRef.current;
    if (!L || !map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_LAYERS[tileStyle] || TILE_LAYERS.osm;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
  }, [tileStyle]);

  // Render filtered campus markers
  useEffect(() => {
    const L = window.L;
    const layer = markersLayerRef.current;
    if (!L || !layer) return;

    layer.clearLayers();
    filtered.forEach((loc) => {
      const marker = L.marker([loc.lat, loc.lng], {
        icon: createMarkerIcon(L, loc, loc.id === selectedId),
        zIndexOffset: loc.id === selectedId ? 500 : 0,
      });

      marker.on('click', () => {
        setSelectedId(loc.id);
        mapInstanceRef.current?.flyTo([loc.lat, loc.lng], 18, { duration: 0.6 });
      });

      marker.bindTooltip(`${loc.name} • ${loc.zone}`, {
        direction: 'top',
        offset: [0, -22],
      });

      marker.addTo(layer);
    });
  }, [filtered, selectedId]);

  // Render walking route preview polyline
  useEffect(() => {
    const L = window.L;
    const routeLayer = routeLayerRef.current;
    const map = mapInstanceRef.current;
    if (!L || !routeLayer || !map) return;

    routeLayer.clearLayers();
    if (!showRoute || !selectedLocation) return;

    const points = [
      [routeOrigin.lat, routeOrigin.lng],
      [selectedLocation.lat, selectedLocation.lng],
    ];

    L.polyline(points, {
      color: '#7667d2',
      weight: 4,
      opacity: 0.85,
      dashArray: '8 8',
    }).addTo(routeLayer);

    L.circleMarker([routeOrigin.lat, routeOrigin.lng], {
      radius: 6,
      color: '#ffffff',
      weight: 2,
      fillColor: '#16a34a',
      fillOpacity: 1,
    })
      .bindTooltip(`Start: ${routeOrigin.name}`)
      .addTo(routeLayer);

    map.fitBounds(points, { padding: [60, 60], maxZoom: 18 });
  }, [showRoute, selectedLocation, routeOrigin]);

  const handleSelectLocation = useCallback((loc) => {
    setSelectedId(loc.id);
    mapInstanceRef.current?.flyTo([loc.lat, loc.lng], 18, { duration: 0.6 });
  }, []);

  const handleResetCampus = () => {
    setShowRoute(false);
    setStatusMsg('Centered on Chitkara University, Rajpura');
    mapInstanceRef.current?.flyTo(
      [CHITKARA_CAMPUS_CENTER.lat, CHITKARA_CAMPUS_CENTER.lng],
      CHITKARA_CAMPUS_CENTER.zoom,
      { duration: 0.7 }
    );
  };

  const handleFitAll = () => {
    const L = window.L;
    const map = mapInstanceRef.current;
    if (!L || !map || filtered.length === 0) return;

    const bounds = L.latLngBounds(filtered.map((loc) => [loc.lat, loc.lng]));
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 18 });
    setStatusMsg(`Fitted ${filtered.length} campus locations in view`);
  };

  const handleLocateUser = () => {
    if (!navigator.geolocation) {
      setStatusMsg('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const L = window.L;
        const map = mapInstanceRef.current;
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPosition(coords);

        if (L && map) {
          if (userMarkerRef.current) {
            map.removeLayer(userMarkerRef.current);
          }
          userMarkerRef.current = L.circleMarker([coords.lat, coords.lng], {
            radius: 8,
            color: '#ffffff',
            weight: 3,
            fillColor: '#0ea5e9',
            fillOpacity: 1,
          })
            .bindPopup('<strong>You are here</strong>')
            .addTo(map);
          map.flyTo([coords.lat, coords.lng], 17, { duration: 0.7 });
        }
        setStatusMsg('Showing your current GPS location.');
      },
      () => {
        setStatusMsg('Location permission denied or unavailable.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="welcome module-welcome">
        <div>
          <span className="eyebrow">CAMPUS SERVICES / OPENSTREETMAP + LEAFLET</span>
          <h1>Campus map</h1>
          <p className="muted">
            {CHITKARA_CAMPUS_CENTER.name} • {CHITKARA_CAMPUS_CENTER.address}
          </p>
        </div>
        <div className="osm-header-actions">
          <button type="button" className="outline" onClick={handleLocateUser}>
            ◎ My location
          </button>
          <button type="button" className="outline" onClick={handleFitAll}>
            ⤢ Fit pins
          </button>
          <button type="button" className="primary" onClick={handleResetCampus}>
            ⌖ Chitkara Campus
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="osm-status-banner">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')}>Dismiss</button>
        </div>
      )}

      {/* Search & Category Filters */}
      <div className="toolbar">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search blocks, hostels, labs, facilities…"
        />
        <span className="result-count">
          Showing {filtered.length} of {campusLocations.length} landmarks
        </span>
      </div>

      <div className="filter-tabs">
        {LOCATION_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            className={activeType === type ? 'selected' : ''}
            onClick={() => setActiveType(type)}
          >
            {type}
          </button>
        ))}
      </div>

      {/* Main Map + Info Panel */}
      <div className="map-layout osm-map-layout">
        <div className="osm-map-card">
          <div className="map-campus-pill">
            <span className="map-campus-dot" />
            <span>
              Chitkara University, Rajpura ({CHITKARA_CAMPUS_CENTER.lat.toFixed(4)}° N, {CHITKARA_CAMPUS_CENTER.lng.toFixed(4)}° E)
            </span>
          </div>

          <div className="map-floating-toolbar">
            <div className="map-style-switcher" role="group" aria-label="Map tile style">
              {Object.entries(TILE_LAYERS).map(([key, layer]) => (
                <button
                  key={key}
                  type="button"
                  className={`map-style-btn ${tileStyle === key ? 'active' : ''}`}
                  onClick={() => setTileStyle(key)}
                >
                  {layer.label}
                </button>
              ))}
            </div>
          </div>

          {leafletError ? (
            <div className="panel empty" style={{ margin: 24 }}>
              OpenStreetMap &amp; Leaflet scripts could not load. Check your internet connection and reload the page.
            </div>
          ) : (
            <div
              ref={mapContainerRef}
              className="leaflet-map-container"
              aria-label="Interactive OpenStreetMap of Chitkara University Rajpura"
            />
          )}

          <div className="map-legend-overlay">
            <div className="map-legend-title">Campus Zones</div>
            {LEGEND_ITEMS.map((item) => (
              <div key={item.label} className="map-legend-item">
                <span className="map-legend-dot" style={{ background: item.color }} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <aside className="panel osm-info-panel">
          {selectedLocation ? (
            <>
              <div className="osm-info-head">
                <div className="osm-info-icon" style={{ background: selectedLocation.color }}>
                  {selectedLocation.shortName}
                </div>
                <div>
                  <span className="eyebrow">{selectedLocation.type} • {selectedLocation.zone}</span>
                  <h3 style={{ margin: '4px 0 0' }}>{selectedLocation.name}</h3>
                </div>
              </div>

              <div className="osm-badges">
                <span className="pill">{selectedLocation.currentOccupancy}% Live occupancy</span>
                <span className="osm-coord-pill">
                  {selectedLocation.lat.toFixed(5)}° N, {selectedLocation.lng.toFixed(5)}° E
                </span>
              </div>

              <p className="osm-desc">{selectedLocation.description}</p>

              <div className="osm-occupancy-wrap">
                <div className="osm-occupancy-labels">
                  <span>Crowd level</span>
                  <span>{selectedLocation.currentOccupancy}% of {selectedLocation.capacity}</span>
                </div>
                <div className="map-occupancy-bar">
                  <div
                    className="map-occupancy-fill"
                    style={{
                      width: `${selectedLocation.currentOccupancy}%`,
                      background: getOccupancyColor(selectedLocation.currentOccupancy),
                    }}
                  />
                </div>
              </div>

              <div className="osm-meta-list">
                <div><b>Timings:</b> {selectedLocation.timings}</div>
                <div><b>Capacity:</b> {selectedLocation.capacity} people</div>
                <div><b>Contact:</b> {selectedLocation.contact}</div>
              </div>

              {routeMetrics && (
                <div className="map-route-card">
                  <div className="map-route-top">
                    <b>From {routeMetrics.fromName}</b>
                    <span>{routeMetrics.meters} m (~{routeMetrics.walkMins} min walk)</span>
                  </div>
                  <div className="map-route-actions">
                    <button
                      type="button"
                      className={showRoute ? 'primary' : 'small-action'}
                      style={showRoute ? { padding: '6px 10px', fontSize: 10 } : undefined}
                      onClick={() => setShowRoute((prev) => !prev)}
                    >
                      {showRoute ? 'Hide path' : 'Show path'}
                    </button>
                    <a
                      href={`https://www.openstreetmap.org/directions?from=${routeOrigin.lat},${routeOrigin.lng}&to=${selectedLocation.lat},${selectedLocation.lng}#map=17/${selectedLocation.lat}/${selectedLocation.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="small-action"
                      style={{ textDecoration: 'none' }}
                    >
                      Open in OSM ↗
                    </a>
                  </div>
                </div>
              )}

              <div className="osm-facilities">
                <span className="eyebrow">FACILITIES &amp; AMENITIES</span>
                <div className="map-facility-list">
                  {selectedLocation.facilities.map((fac) => (
                    <span key={fac} className="map-facility-chip">{fac}</span>
                  ))}
                </div>
              </div>

              <div className="osm-directory">
                <span className="eyebrow">JUMP TO LOCATION ({filtered.length})</span>
                {filtered.length === 0 ? (
                  <div className="panel empty">
                    No matching blocks.{' '}
                    <button
                      type="button"
                      className="small-action"
                      onClick={() => { setQuery(''); setActiveType('All'); }}
                    >
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <div className="map-quick-list">
                    {filtered.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        className={`map-quick-item ${loc.id === selectedId ? 'active' : ''}`}
                        onClick={() => handleSelectLocation(loc)}
                      >
                        <span className="map-quick-badge" style={{ background: loc.color }}>
                          {loc.shortName}
                        </span>
                        <span className="map-quick-text">
                          <b>{loc.name}</b>
                          <small>{loc.type} • {loc.zone}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="panel empty">Click a marker on the map to inspect location details.</div>
          )}
        </aside>
      </div>
    </div>
  );
}
