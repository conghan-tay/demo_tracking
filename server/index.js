import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { GEOFENCE_THRESHOLD_M, TICK_INTERVAL_MS } from '../shared/constants.js';
import sessionRouter from './routes/session.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const port = Number(process.env.PORT || 3001);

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
app.use('/data', express.static(path.join(rootDir, 'data')));

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`WayMe server listening on http://localhost:${port}`);
});
