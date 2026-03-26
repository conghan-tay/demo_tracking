import http from 'node:http';
import { app } from './app.js';
import { attachRealtime } from './realtime/setupRealtime.js';

const port = Number(process.env.PORT || 3001);
const httpServer = http.createServer(app);

attachRealtime(httpServer);

httpServer.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`WayMe server listening on http://localhost:${port}`);
});
