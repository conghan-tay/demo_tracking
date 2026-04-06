import { randomUUID } from 'node:crypto';
import express from 'express';
import {
  createSession,
  getSession,
  setSessionDeviation,
  stopSession,
} from '../store/sessionStore.js';
import { getLatest, isRunning, start, stop } from '../services/gpsSimulator.js';

const router = express.Router();
let emitSessionStop = () => {};

export function configureSessionRealtime(realtime = {}) {
  emitSessionStop =
    typeof realtime.emitSessionStop === 'function' ? realtime.emitSessionStop : () => {};
}

export function startSessionHandler(_req, res) {
  const sessionId = randomUUID();
  createSession(sessionId);
  start(sessionId);

  res.status(200).json({ sessionId });
}

export function getSessionLocationHandler(req, res) {
  const { sessionId } = req.params;
  const session = getSession(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const latest = getLatest(sessionId);
  if (!latest) {
    return res.status(409).json({ error: 'Location not ready' });
  }

  return res.status(200).json({
    ...latest,
    running: isRunning(sessionId),
  });
}

export function stopSessionHandler(req, res) {
  const sessionId = req.body?.sessionId;
  if (!sessionId) {
    return res.status(400).json({ error: 'sessionId is required' });
  }

  const existing = getSession(sessionId);
  if (!existing) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const stoppedAt = Date.now();
  emitSessionStop({ sessionId, stoppedAt });
  stop(sessionId);
  stopSession(sessionId);
  return res.status(200).json({ ok: true, sessionId, stoppedAt });
}

export function setSessionDeviationHandler(req, res) {
  const sessionId = req.body?.sessionId;
  const deviating = req.body?.deviating;

  if (!sessionId || typeof deviating !== 'boolean') {
    return res.status(400).json({
      error: 'sessionId and deviating(boolean) are required',
    });
  }

  const updated = setSessionDeviation(sessionId, deviating);
  if (!updated) {
    return res.status(404).json({ error: 'Session not found' });
  }

  return res.status(200).json({
    ok: true,
    sessionId,
    deviating: updated.deviating,
  });
}

router.post('/start', startSessionHandler);
router.get('/:sessionId/location', getSessionLocationHandler);
router.post('/stop', stopSessionHandler);
router.post('/deviation', setSessionDeviationHandler);

export default router;
