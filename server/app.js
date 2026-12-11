import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { GEOFENCE_THRESHOLD_M, TICK_INTERVAL_MS } from '../shared/constants.js';
import sessionRouter from './routes/session.js';
import externalRouter from './routes/external.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

export const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'wayme-server',
    config: {
      geofenceThresholdM: GEOFENCE_THRESHOLD_M,
      tickIntervalMs: TICK_INTERVAL_MS,
    },
  });
});

app.use('/session', sessionRouter);
app.use('/external', externalRouter);
app.use('/data', express.static(path.join(rootDir, 'data')));
