const sessions = new Map();

export function createSession(sessionId) {
  const now = Date.now();
  const session = {
    sessionId,
    status: 'ACTIVE',
    startedAt: now,
    updatedAt: now,
    deviating: false,
    lastPosition: null,
  };

  sessions.set(sessionId, session);
  return session;
}

export function getSession(sessionId) {
  return sessions.get(sessionId) || null;
}

export function stopSession(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) {
    return null;
  }

  sessions.delete(sessionId);
  return {
    ...session,
    status: 'STOPPED',
    stoppedAt: Date.now(),
  };
}

export function listSessions() {
  return Array.from(sessions.values());
}
