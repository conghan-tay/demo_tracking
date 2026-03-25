import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useRef, useState } from 'react';
import {
  getSessionLocation,
  getTrailUrl,
  startSession,
  stopSession,
} from '../lib/api';
import { appendCoordinateIfAdvanced, toLineStringFeature } from './trackerUtils';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || '';
const HISTORY_SOURCE_ID = 'history-source';
const HISTORY_LAYER_ID = 'history-line';
const POLL_INTERVAL_MS = 1000;

export default function TrackerPage() {
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const markerRef = useRef(null);
  const pollingTimerRef = useRef(null);
  const hasAutoCenteredRef = useRef(false);
  const historyCoordinatesRef = useRef([]);
  const lastSequenceIndexRef = useRef(null);
  const [sessionId, setSessionId] = useState('');
  const [error, setError] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);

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
      clearPolling();
      clearMovementState();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  function clearPolling() {
    if (!pollingTimerRef.current) {
      return;
    }

    clearInterval(pollingTimerRef.current);
    pollingTimerRef.current = null;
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

  async function pollLatestLocation(nextSessionId) {
    try {
      const location = await getSessionLocation(nextSessionId);
      applyLocation(location);
    } catch (pollError) {
      if (pollError.status === 409) {
        return;
      }

      if (pollError.status === 404) {
        clearPolling();
      }

      setError(pollError.message);
    }
  }

  function startPolling(nextSessionId) {
    clearPolling();
    pollLatestLocation(nextSessionId);
    pollingTimerRef.current = setInterval(() => {
      pollLatestLocation(nextSessionId);
    }, POLL_INTERVAL_MS);
  }

  async function handleStartSession() {
    setError('');
    setIsStarting(true);

    try {
      const result = await startSession();
      const nextSessionId = result.sessionId || '';
      setSessionId(nextSessionId);
      clearMovementState();
      startPolling(nextSessionId);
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
      clearPolling();
      clearMovementState();
      setSessionId('');
    } catch (stopError) {
      setError(stopError.message);
    } finally {
      setIsStopping(false);
    }
  }

  return (
    <section className="panel">
      <h2>Tracker</h2>
      <p className="muted">Day 2 scope: backend GPS simulation + temporary HTTP polling.</p>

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

        {sessionId ? <strong>Session ID: {sessionId}</strong> : null}
      </div>

      {error ? <p role="alert">{error}</p> : null}

      <div className="map-container" ref={mapContainerRef} />
    </section>
  );
}
