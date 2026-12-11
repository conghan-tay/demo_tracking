import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('ExternalPage Day 4 PM', () => {
  const externalPagePath = path.resolve(__dirname, 'ExternalPage.jsx');
  const source = fs.readFileSync(externalPagePath, 'utf8');

  it('polls external tracking log every 2 seconds', () => {
    expect(source.includes('POLL_INTERVAL_MS = 2000')).toBe(true);
    expect(source.includes('setInterval(load, POLL_INTERVAL_MS)')).toBe(true);
    expect(source.includes('clearInterval(timerId)')).toBe(true);
  });

  it('loads external tracking log via API helper', () => {
    expect(source.includes('getExternalTrackingLog')).toBe(true);
  });

  it('renders loading, error, and empty states', () => {
    expect(source.includes('Loading external events...')).toBe(true);
    expect(source.includes('No external tracking events yet.')).toBe(true);
    expect(source.includes('className="error"')).toBe(true);
  });

  it('renders event table with alertedAt field', () => {
    expect(source.includes('<table className="external-table">')).toBe(true);
    expect(source.includes('Alerted At')).toBe(true);
    expect(source.includes('event.alertedAt')).toBe(true);
  });
});
