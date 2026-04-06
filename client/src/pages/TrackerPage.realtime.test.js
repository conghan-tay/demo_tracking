import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('TrackerPage Day 3 migration', () => {
  const trackerPath = path.resolve(__dirname, 'TrackerPage.jsx');
  const source = fs.readFileSync(trackerPath, 'utf8');

  it('does not call getSessionLocation polling in runtime code', () => {
    expect(source.includes('getSessionLocation(')).toBe(false);
  });

  it('does not use setInterval for polling lifecycle', () => {
    expect(source.includes('setInterval(')).toBe(false);
  });

  it('uses socket join flow', () => {
    expect(source.includes('joinSession(')).toBe(true);
    expect(source.includes('onLocation(')).toBe(true);
  });

  it('wires deviation toggle endpoint', () => {
    expect(source.includes('setSessionDeviation(')).toBe(true);
  });

  it('renders status badge from socket location payload', () => {
    expect(source.includes('getStatusBadgeModel(')).toBe(true);
    expect(source.includes('event.status')).toBe(true);
  });
});
