import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useRef, useState } from 'react';
import { getTrailUrl, startSession } from '../lib/api';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || '';

export default function TrackerPage() {
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const [sessionId, setSessionId] = useState('');
  const [error, setError] = useState('');
  const [isStarting, setIsStarting] = useState(false);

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
      map.remove();
      mapRef.current = null;
    };
  }, []);

  async function handleStartSession() {
    setError('');
    setIsStarting(true);

    try {
      const result = await startSession();
      setSessionId(result.sessionId || '');
    } catch (sessionError) {
      setError(sessionError.message);
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <section className="panel">
      <h2>Tracker</h2>
      <p className="muted">PR1 scope: static trail rendering + start session wiring.</p>

      <div className="actions">
        <button type="button" onClick={handleStartSession} disabled={isStarting}>
          {isStarting ? 'Starting...' : 'Start Session'}
        </button>

        {sessionId ? <strong>Session ID: {sessionId}</strong> : null}
      </div>

      {error ? <p role="alert">{error}</p> : null}

      <div className="map-container" ref={mapContainerRef} />
    </section>
  );
}
