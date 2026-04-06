import express from 'express';
import {
  appendExternalTrackingEvent,
  listExternalTrackingEvents,
} from '../store/sessionStore.js';

const router = express.Router();

function isValidNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export function postExternalTrackingHandler(req, res) {
  const payload = req.body || {};
  const { sessionId, lat, lng, status, timestamp, alertedAt } = payload;

  if (
    !sessionId ||
    typeof status !== 'string' ||
    !isValidNumber(lat) ||
    !isValidNumber(lng) ||
    !isValidNumber(timestamp)
  ) {
    return res.status(400).json({
      error: 'sessionId, lat, lng, status, and timestamp are required',
    });
  }

  if (alertedAt !== undefined && !isValidNumber(alertedAt)) {
    return res.status(400).json({
      error: 'alertedAt must be a number when provided',
    });
  }

  appendExternalTrackingEvent({
    sessionId,
    lat,
    lng,
    status,
    timestamp,
    ...(alertedAt !== undefined ? { alertedAt } : {}),
  });

  return res.status(200).json({ ok: true });
}

export function getExternalTrackingLogHandler(_req, res) {
  return res.status(200).json({
    events: listExternalTrackingEvents(),
  });
}

router.post('/tracking', postExternalTrackingHandler);
router.get('/tracking/log', getExternalTrackingLogHandler);

export default router;
