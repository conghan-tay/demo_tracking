import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { startSession, getTrailUrl } from './api.js';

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
    });

    await expect(startSession()).rejects.toThrow('Failed to start session: 500');
  });
});
