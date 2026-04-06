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
    sequenceIndex: null,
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

export function updateSessionPosition(sessionId, position) {
  const session = sessions.get(sessionId);
  if (!session) {
    return null;
  }

  const next = {
    ...session,
    lastPosition: {
      lat: position.lat,
      lng: position.lng,
      timestamp: position.timestamp,
    },
    sequenceIndex: position.sequenceIndex,
    updatedAt: Date.now(),
  };

  sessions.set(sessionId, next);
  return next;
}

export function setSessionDeviation(sessionId, deviating) {
  const session = sessions.get(sessionId);
  if (!session) {
    return null;
  }

  const next = {
    ...session,
    deviating,
    updatedAt: Date.now(),
  };

  sessions.set(sessionId, next);
  return next;
}

export function resetSessionStoreForTests() {
  sessions.clear();
}
