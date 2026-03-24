const API_BASE_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

export async function startSession() {
  const response = await fetch(`${API_BASE_URL}/session/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });

  if (!response.ok) {
    throw new Error(`Failed to start session: ${response.status}`);
  }

  return response.json();
}

export function getTrailUrl() {
  return `${API_BASE_URL}/data/trail.json`;
}
