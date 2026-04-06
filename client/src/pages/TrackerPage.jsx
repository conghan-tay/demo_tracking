import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useRef, useState } from 'react';
import {
  getTrailUrl,
  setSessionDeviation,
  startSession,
  stopSession,
} from '../lib/api';
import {
  connectSocket,
  disconnectSocket,
  joinSession,
  onLocation,
  onSessionNotFound,
  onSessionStop,
} from '../lib/socketClient';
import { appendCoordinateIfAdvanced, toLineStringFeature } from './trackerUtils';
import { getStatusBadgeModel } from './statusBadge';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || '';
const HISTORY_SOURCE_ID = 'history-source';
const HISTORY_LAYER_ID = 'history-line';

export default function TrackerPage() {
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const markerRef = useRef(null);
  const hasAutoCenteredRef = useRef(false);
  const historyCoordinatesRef = useRef([]);
  const lastSequenceIndexRef = useRef(null);
  const unsubscribeRef = useRef([]);
  const activeSessionIdRef = useRef('');

  const [sessionId, setSessionId] = useState('');
  const [error, setError] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [isUpdatingDeviation, setIsUpdatingDeviation] = useState(false);
  const [deviating, setDeviating] = useState(false);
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

        map.addSource('trail-source', {
          type: 'geojson',
          data: trail,
        });

        map.addLayer({
          id: 'trail-line',
          type: 'line',
          source: 'trail-source',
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
            'line-color': '#ef4444',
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
      clearMovementState();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  function clearRealtime() {
    unsubscribeRef.current.forEach((unsubscribe) => unsubscribe());
    unsubscribeRef.current = [];
    activeSessionIdRef.current = '';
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

    setLatestStatus('');
    setLatestDistanceM(null);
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

  function startRealtime(nextSessionId) {
    clearRealtime();
    activeSessionIdRef.current = nextSessionId;

    connectSocket();

    const unsubs = [
      onLocation((event) => {
        if (event.sessionId !== activeSessionIdRef.current) {
          return;
        }

        setLatestStatus(event.status || '');
        setLatestDistanceM(
          typeof event.distanceFromTrailM === 'number' ? event.distanceFromTrailM : null,
        );
        applyLocation(event);
      }),
      onSessionNotFound((payload) => {
        if (payload.sessionId !== activeSessionIdRef.current) {
          return;
        }

        setError(payload.message || 'Session not found');
        setSessionId('');
        clearRealtime();
      }),
      onSessionStop((payload) => {
        if (payload.sessionId !== activeSessionIdRef.current) {
          return;
        }

        setDeviating(false);
        setSessionId('');
        clearMovementState();
        clearRealtime();
      }),
    ];

    unsubscribeRef.current = unsubs;
    joinSession(nextSessionId);
  }

  async function handleStartSession() {
    setError('');
    setIsStarting(true);

    try {
      const result = await startSession();
      const nextSessionId = result.sessionId || '';
      setSessionId(nextSessionId);
      setDeviating(false);
      clearMovementState();
      startRealtime(nextSessionId);
    } catch (sessionError) {
      setError(sessionError.message);
    } finally {
      setIsStarting(false);
    }
  }

  async function handleStopSession() {
    if (!sessionId) {
      return;
    }

    setError('');
    setIsStopping(true);

    try {
      await stopSession(sessionId);
      setDeviating(false);
      setSessionId('');
      clearRealtime();
      clearMovementState();
    } catch (stopError) {
      setError(stopError.message);
    } finally {
      setIsStopping(false);
    }
  }

  async function handleToggleDeviation() {
    if (!sessionId) {
      return;
    }

    setError('');
    setIsUpdatingDeviation(true);

    try {
      const nextDeviating = !deviating;
      await setSessionDeviation(sessionId, nextDeviating);
      setDeviating(nextDeviating);
    } catch (deviationError) {
      setError(deviationError.message);
    } finally {
      setIsUpdatingDeviation(false);
    }
  }

  const badge = getStatusBadgeModel(latestStatus, latestDistanceM);

  return (
    <section className="panel">
      <h2>Tracker</h2>
      <p className="muted">Day 4 AM scope: geofence status + deviation controls.</p>

      <div className="actions">
        <button
          type="button"
          onClick={handleStartSession}
          disabled={isStarting || isStopping}
        >
          {isStarting ? 'Starting...' : 'Start Session'}
        </button>

        <button
          type="button"
          onClick={handleStopSession}
          disabled={!sessionId || isStopping || isStarting}
        >
          {isStopping ? 'Stopping...' : 'Stop Session'}
        </button>

        <button
          type="button"
          onClick={handleToggleDeviation}
          disabled={!sessionId || isUpdatingDeviation || isStarting || isStopping}
        >
          {isUpdatingDeviation
            ? 'Updating...'
            : deviating
              ? 'Disable Deviation'
              : 'Enable Deviation'}
        </button>

        {sessionId ? <strong>Session ID: {sessionId}</strong> : null}
      </div>
      <p className={badge.className}>
        <strong>{badge.label}</strong>
        <span>{badge.detail}</span>
      </p>

      {error ? <p className="error">{error}</p> : null}
      <div ref={mapContainerRef} className="map-container" />
    </section>
  );
}
