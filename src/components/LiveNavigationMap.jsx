import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import gsap from 'gsap';
import 'leaflet/dist/leaflet.css';

export function LiveNavigationMap({ position, destination, route }) {
  const wrapperRef = useRef(null);
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const userMarkerRef = useRef(null);
  const accuracyCircleRef = useRef(null);
  const destMarkerRef = useRef(null);
  const routeOutlineRef = useRef(null);
  const routeLineRef = useRef(null);
  const lastFittedRouteRef = useRef(null);
  const [autoFollow, setAutoFollow] = useState(true);
  const autoFollowRef = useRef(true);

  useEffect(() => {
    autoFollowRef.current = autoFollow;
  }, [autoFollow]);

  // Subtle GSAP entrance transition respecting prefers-reduced-motion
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return undefined;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return undefined;

    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
    return () => tween.kill();
  }, []);

  // Initialize Leaflet map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const initialCenter = position ? [position.lat, position.lon] : [20.5937, 78.9629];
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: position ? 16 : 5,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('dragstart', () => {
      setAutoFollow(false);
    });

    mapRef.current = map;
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      userMarkerRef.current = null;
      accuracyCircleRef.current = null;
      destMarkerRef.current = null;
      routeOutlineRef.current = null;
      routeLineRef.current = null;
      lastFittedRouteRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update user GPS marker and accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !position) return;

    const latLng = [position.lat, position.lon];

    const originPopupText =
      position.label ||
      (position.isManual ? 'Manual starting location' : 'Your current location');
    const markerColor = position.isManual ? '#81B5AC' : '#28D7C5';

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.circleMarker(latLng, {
        radius: 9,
        color: '#081522',
        weight: 3,
        fillColor: markerColor,
        fillOpacity: 1,
      })
        .bindPopup(originPopupText)
        .addTo(map);
    } else {
      userMarkerRef.current.setLatLng(latLng);
      userMarkerRef.current.setStyle({
        fillColor: markerColor,
      });
      userMarkerRef.current.setPopupContent(originPopupText);
    }

    if (typeof position.accuracy === 'number' && !position.isManual) {
      if (!accuracyCircleRef.current) {
        accuracyCircleRef.current = L.circle(latLng, {
          radius: position.accuracy,
          color: '#28D7C5',
          weight: 1.5,
          fillColor: '#28D7C5',
          fillOpacity: 0.14,
        }).addTo(map);
      } else {
        accuracyCircleRef.current.setLatLng(latLng);
        accuracyCircleRef.current.setRadius(position.accuracy);
      }
    } else if (accuracyCircleRef.current) {
      accuracyCircleRef.current.remove();
      accuracyCircleRef.current = null;
    }

    if (autoFollowRef.current) {
      map.panTo(latLng, { animate: true });
    }
  }, [position]);

  // Update destination marker and walking route polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (destMarkerRef.current) {
      destMarkerRef.current.remove();
      destMarkerRef.current = null;
    }
    if (routeOutlineRef.current) {
      routeOutlineRef.current.remove();
      routeOutlineRef.current = null;
    }
    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }

    if (destination) {
      destMarkerRef.current = L.circleMarker([destination.lat, destination.lon], {
        radius: 10,
        color: '#081522',
        weight: 3,
        fillColor: '#FFBF69',
        fillOpacity: 1,
      })
        .bindPopup(destination.name || 'Destination')
        .addTo(map);
    }

    if (route?.coordinates?.length) {
      routeOutlineRef.current = L.polyline(route.coordinates, {
        color: '#081522',
        weight: 8,
        opacity: 0.9,
      }).addTo(map);

      routeLineRef.current = L.polyline(route.coordinates, {
        color: '#28D7C5',
        weight: 4.5,
        opacity: 1,
      }).addTo(map);

      if (lastFittedRouteRef.current !== route) {
        lastFittedRouteRef.current = route;
        const bounds = routeLineRef.current.getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [28, 28] });
        }
      }
    }
  }, [destination, route]);

  const handleRecenter = () => {
    setAutoFollow(true);
    if (mapRef.current && position) {
      mapRef.current.setView([position.lat, position.lon], 17, { animate: true });
    }
  };

  return (
    <div ref={wrapperRef} className="vp-live-map-card">
      <div className="vp-live-map-toolbar">
        <span className="vp-label-kicker" style={{ color: 'var(--primary)' }}>
          {route?.provider || 'Walking route map'}
        </span>
        <button
          type="button"
          className="vp-map-recenter-btn"
          aria-label="Recenter map on my current location"
          onClick={handleRecenter}
          disabled={!position}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            my_location
          </span>
          <span>Recenter</span>
        </button>
      </div>

      <div
        ref={containerRef}
        className="vp-live-map-canvas vp-map-dark"
        role="region"
        aria-label="Interactive OpenStreetMap showing your live GPS location and walking route"
        tabIndex={0}
      />
    </div>
  );
}
