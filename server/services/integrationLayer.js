import { SESSION_STATUS } from '../../shared/constants.js';

function getExternalTrackingUrl() {
  if (process.env.EXTERNAL_SERVICE_URL) {
    return process.env.EXTERNAL_SERVICE_URL;
  }

  const port = Number(process.env.PORT || 3001);
  return `http://localhost:${port}/external/tracking`;
}

function toExternalPayload(event) {
  const payload = {
    sessionId: event.sessionId,
    lat: event.lat,
    lng: event.lng,
    status: event.status,
    timestamp: event.timestamp,
  };

  if (event.status === SESSION_STATUS.OFF_ROUTE) {
    payload.alertedAt = Date.now();
  }

  return payload;
}

export async function forwardTrackingEvent(event) {
  const payload = toExternalPayload(event);
  const url = getExternalTrackingUrl();

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`External service responded with ${response.status}`);
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(
      `[integrationLayer] Failed to forward tracking event for session ${event.sessionId}:`,
      error,
    );
  }
}

export function _private() {
  return {
    getExternalTrackingUrl,
    toExternalPayload,
  };
}
