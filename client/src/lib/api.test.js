import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getExternalTrackingLog,
  getSessionLocation,
  getTrailUrl,
  setSessionDeviation,
  startSession,
  stopSession,
} from './api.js';

describe('getTrailUrl', () => {
  it('returns the trail URL based on the default base', () => {
    const url = getTrailUrl();
    expect(url).toMatch(/\/data\/trail\.json$/);
  });
});

describe('startSession', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls fetch with POST method and the correct URL', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ sessionId: 'abc-123' }),
    });

    await startSession();

    expect(fetch).toHaveBeenCalledOnce();
    const [url, options] = fetch.mock.calls[0];
    expect(url).toMatch(/\/session\/start$/);
    expect(options.method).toBe('POST');
  });

  it('returns the parsed JSON body on success', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ sessionId: 'abc-123' }),
    });

    const result = await startSession();
    expect(result).toEqual({ sessionId: 'abc-123' });
  });

  it('throws when the response is not ok', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: 'boom' }),
    });

    await expect(startSession()).rejects.toThrow('boom');
  });
});

describe('stopSession', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls fetch with POST to /session/stop and sessionId payload', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true }),
    });

    await stopSession('abc-123');

    const [url, options] = fetch.mock.calls[0];
    expect(url).toMatch(/\/session\/stop$/);
    expect(options.method).toBe('POST');
    expect(options.body).toBe(JSON.stringify({ sessionId: 'abc-123' }));
  });
});

describe('getSessionLocation', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls fetch with the session location URL', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        sessionId: 'abc-123',
        lat: 1,
        lng: 2,
        timestamp: 3,
        sequenceIndex: 4,
        running: true,
      }),
    });

    await getSessionLocation('abc-123');

    const [url] = fetch.mock.calls[0];
    expect(url).toMatch(/\/session\/abc-123\/location$/);
  });

  it('throws error with status for 409', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ error: 'Location not ready' }),
    });

    await expect(getSessionLocation('abc-123')).rejects.toMatchObject({
      message: 'Location not ready',
      status: 409,
    });
  });

  it('throws error with status for 404', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Session not found' }),
    });

    await expect(getSessionLocation('missing')).rejects.toMatchObject({
      message: 'Session not found',
      status: 404,
    });
  });
});

describe('setSessionDeviation', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls fetch with POST to /session/deviation and payload', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true, sessionId: 'abc-123', deviating: true }),
    });

    await setSessionDeviation('abc-123', true);

    const [url, options] = fetch.mock.calls[0];
    expect(url).toMatch(/\/session\/deviation$/);
    expect(options.method).toBe('POST');
    expect(options.body).toBe(JSON.stringify({ sessionId: 'abc-123', deviating: true }));
  });
});

describe('getExternalTrackingLog', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls fetch with /external/tracking/log', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ events: [] }),
    });

    await getExternalTrackingLog();

    const [url] = fetch.mock.calls[0];
    expect(url).toMatch(/\/external\/tracking\/log$/);
  });

  it('throws parsed error for failed response', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: 'boom' }),
    });

    await expect(getExternalTrackingLog()).rejects.toThrow('boom');
  });
});
