const API_BASE_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

async function parseError(response, fallback) {
  let message = fallback;
  try {
    const body = await response.json();
    if (typeof body?.error === 'string' && body.error) {
      message = body.error;
    }
  } catch {
    // Ignore parse failure and keep fallback message.
  }

  const error = new Error(message);
  error.status = response.status;
  throw error;
}

export async function startSession() {
  const response = await fetch(`${API_BASE_URL}/session/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });

  if (!response.ok) {
    await parseError(response, `Failed to start session: ${response.status}`);
  }

  return response.json();
}

export async function stopSession(sessionId) {
  const response = await fetch(`${API_BASE_URL}/session/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });

  if (!response.ok) {
    await parseError(response, `Failed to stop session: ${response.status}`);
  }

  return response.json();
}

export async function setSessionDeviation(sessionId, deviating) {
  const response = await fetch(`${API_BASE_URL}/session/deviation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, deviating }),
  });

  if (!response.ok) {
    await parseError(response, `Failed to set deviation mode: ${response.status}`);
  }

  return response.json();
}

export async function getSessionLocation(sessionId) {
  // Legacy Day 2 endpoint kept for compatibility; Day 3 runtime uses socket events.
  const response = await fetch(`${API_BASE_URL}/session/${sessionId}/location`);
  if (!response.ok) {
    await parseError(response, `Failed to load location: ${response.status}`);
  }

  return response.json();
}

export async function getExternalTrackingLog() {
  const response = await fetch(`${API_BASE_URL}/external/tracking/log`);
  if (!response.ok) {
    await parseError(response, `Failed to load external tracking log: ${response.status}`);
  }

  return response.json();
}

export function getTrailUrl() {
  return `${API_BASE_URL}/data/trail.json`;
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}
