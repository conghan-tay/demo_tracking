import { useEffect, useState } from 'react';
import { getExternalTrackingLog } from '../lib/api';

const POLL_INTERVAL_MS = 2000;

function formatTimestamp(ts) {
  if (typeof ts !== 'number') {
    return '-';
  }
  return new Date(ts).toLocaleString();
}

export default function ExternalPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const result = await getExternalTrackingLog();
        if (cancelled) {
          return;
        }
        setEvents(Array.isArray(result?.events) ? result.events : []);
        setError('');
      } catch (loadError) {
        if (cancelled) {
          return;
        }
        setError(loadError.message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    const timerId = setInterval(load, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timerId);
    };
  }, []);

  return (
    <section className="panel">
      <h2>External Service Log</h2>
      <p className="muted">Polling every 2 seconds from /external/tracking/log.</p>
      {loading ? <p className="muted">Loading external events...</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {!loading && !error && events.length === 0 ? (
        <p className="muted">No external tracking events yet.</p>
      ) : null}

      {!error && events.length > 0 ? (
        <div className="external-table-wrap">
          <table className="external-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Session</th>
                <th>Status</th>
                <th>Lat</th>
                <th>Lng</th>
                <th>Alerted At</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event, index) => (
                <tr key={`${event.sessionId}-${event.timestamp}-${index}`}>
                  <td>{formatTimestamp(event.timestamp)}</td>
                  <td>{event.sessionId}</td>
                  <td>{event.status}</td>
                  <td>{Number(event.lat).toFixed(6)}</td>
                  <td>{Number(event.lng).toFixed(6)}</td>
                  <td>{event.alertedAt ? formatTimestamp(event.alertedAt) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
