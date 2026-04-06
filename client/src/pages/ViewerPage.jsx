import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getTrailUrl } from '../lib/api';
import {
  connectSocket,
  disconnectSocket,
  joinSession,
  onLocation,
  onSessionJoined,
  onSessionNotFound,
  onSessionStop,
} from '../lib/socketClient';
import { appendCoordinateIfAdvanced, toLineStringFeature } from './trackerUtils';
import { reduceViewerState, VIEWER_STATES } from './viewerState';
import { getStatusBadgeModel } from './statusBadge';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || '';
const HISTORY_SOURCE_ID = 'viewer-history-source';
const HISTORY_LAYER_ID = 'viewer-history-line';

export default function ViewerPage() {
  const { sessionId } = useParams();

  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const markerRef = useRef(null);
  const hasAutoCenteredRef = useRef(false);
  const historyCoordinatesRef = useRef([]);
  const lastSequenceIndexRef = useRef(null);
  const unsubscribeRef = useRef([]);

  const [viewerState, setViewerState] = useState(VIEWER_STATES.LOADING);
  const [error, setError] = useState('');
  const [lastUpdateText, setLastUpdateText] = useState('Waiting for first location event...');
  const [latestStatus, setLatestStatus] = useState('');
  const [latestDistanceM, setLatestDistanceM] = useState(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) {
      return;
    }

    if (!mapboxgl.accessToken) {
      setError('Missing VITE_MAPBOX_TOKEN. Add it to client/.env.');
      return;
    }

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/outdoors-v12',
      center: [-122.414, 37.776],
      zoom: 13,
    });

    mapRef.current = map;

    map.on('load', async () => {
      try {
        const response = await fetch(getTrailUrl());
        if (!response.ok) {
          throw new Error(`Unable to load trail: ${response.status}`);
        }

        const trail = await response.json();

        map.addSource('viewer-trail-source', {
          type: 'geojson',
          data: trail,
        });

        map.addLayer({
          id: 'viewer-trail-line',
          type: 'line',
          source: 'viewer-trail-source',
          paint: {
            'line-color': '#1f61df',
            'line-width': 5,
            'line-opacity': 0.85,
          },
        });

        map.addSource(HISTORY_SOURCE_ID, {
          type: 'geojson',
          data: toLineStringFeature([]),
        });

        map.addLayer({
          id: HISTORY_LAYER_ID,
          type: 'line',
          source: HISTORY_SOURCE_ID,
          paint: {
            'line-color': '#e11d48',
            'line-width': 4,
            'line-opacity': 0.9,
          },
        });

        const coordinates = trail?.features?.[0]?.geometry?.coordinates || [];
        if (coordinates.length > 0) {
          const bounds = coordinates.reduce(
            (b, coord) => b.extend(coord),
            new mapboxgl.LngLatBounds(coordinates[0], coordinates[0]),
          );
          map.fitBounds(bounds, { padding: 32 });
        }
      } catch (loadError) {
        setError(loadError.message);
      }
    });

    return () => {
      clearRealtime();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!sessionId) {
      setViewerState(VIEWER_STATES.SESSION_NOT_FOUND);
      return;
    }

    setViewerState(VIEWER_STATES.LOADING);
    setError('');
    setLastUpdateText('Waiting for first location event...');
    setLatestStatus('');
    setLatestDistanceM(null);
    clearMovementState();

    connectSocket();

    unsubscribeRef.current = [
      onSessionJoined((payload) => {
        if (payload.sessionId !== sessionId) {
          return;
        }
        setViewerState((prev) => reduceViewerState(prev, 'session:joined'));
      }),
      onSessionNotFound((payload) => {
        if (payload.sessionId !== sessionId) {
          return;
        }
        setViewerState((prev) => reduceViewerState(prev, 'session:not-found'));
        setError(payload.message || 'Session not found');
      }),
      onLocation((event) => {
        if (event.sessionId !== sessionId) {
          return;
        }

        applyLocation(event);
        setViewerState((prev) => reduceViewerState(prev, 'location'));
        setLastUpdateText(new Date(event.timestamp).toLocaleTimeString());
        setLatestStatus(event.status || '');
        setLatestDistanceM(
          typeof event.distanceFromTrailM === 'number' ? event.distanceFromTrailM : null,
        );
      }),
      onSessionStop((payload) => {
        if (payload.sessionId !== sessionId) {
          return;
        }

        setViewerState((prev) => reduceViewerState(prev, 'session:stop'));
      }),
    ];

    joinSession(sessionId);

    return () => {
      clearRealtime();
      clearMovementState();
    };
  }, [sessionId]);

  function clearRealtime() {
    unsubscribeRef.current.forEach((unsubscribe) => unsubscribe());
    unsubscribeRef.current = [];
    disconnectSocket();
  }

  function clearMovementState() {
    historyCoordinatesRef.current = [];
    lastSequenceIndexRef.current = null;
    hasAutoCenteredRef.current = false;

    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }

    const map = mapRef.current;
    const source = map?.getSource(HISTORY_SOURCE_ID);
    if (source) {
      source.setData(toLineStringFeature([]));
    }
  }

  function applyLocation(location) {
    const next = appendCoordinateIfAdvanced(
      historyCoordinatesRef.current,
      location,
      lastSequenceIndexRef.current,
    );

    historyCoordinatesRef.current = next.historyCoordinates;
    lastSequenceIndexRef.current = next.lastSequenceIndex;

    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) {
      return;
    }

    if (!markerRef.current) {
      markerRef.current = new mapboxgl.Marker({ color: '#e11d48' })
        .setLngLat([location.lng, location.lat])
        .addTo(map);
    } else {
      markerRef.current.setLngLat([location.lng, location.lat]);
    }

    const historySource = map.getSource(HISTORY_SOURCE_ID);
    if (historySource) {
      historySource.setData(toLineStringFeature(historyCoordinatesRef.current));
    }

    if (!hasAutoCenteredRef.current) {
      map.flyTo({
        center: [location.lng, location.lat],
        zoom: 15,
        duration: 800,
      });
      hasAutoCenteredRef.current = true;
    }
  }

  const badge = getStatusBadgeModel(latestStatus, latestDistanceM);

  return (
    <section className="panel">
      <h2>Viewer</h2>
      <p className="muted">Session: {sessionId}</p>
      <p className="muted">State: {viewerState}</p>
      <p className="muted">Last update: {lastUpdateText}</p>
      <p className={badge.className}>
        <strong>{badge.label}</strong>
        <span>{badge.detail}</span>
      </p>
      {error ? <p className="error">{error}</p> : null}

      {viewerState === VIEWER_STATES.SESSION_NOT_FOUND ? (
        <div className="viewer-banner">Session not found.</div>
      ) : null}

      <div className="map-wrap">
        <div ref={mapContainerRef} className="map-container" />
        {viewerState === VIEWER_STATES.SESSION_ENDED ? (
          <div className="map-overlay">Session ended</div>
        ) : null}
      </div>
    </section>
  );
}
