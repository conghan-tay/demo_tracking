import { randomUUID } from 'node:crypto';
import express from 'express';
import { createSession, getSession, stopSession } from '../store/sessionStore.js';

const router = express.Router();

router.post('/start', (_req, res) => {
  const sessionId = randomUUID();
  createSession(sessionId);

  res.status(200).json({ sessionId });
});

router.post('/stop', (req, res) => {
  const sessionId = req.body?.sessionId;
  if (!sessionId) {
    return res.status(400).json({ error: 'sessionId is required' });
  }

  const existing = getSession(sessionId);
  if (!existing) {
    return res.status(404).json({ error: 'Session not found' });
  }

  stopSession(sessionId);
  return res.status(200).json({ ok: true, sessionId });
});

export default router;
