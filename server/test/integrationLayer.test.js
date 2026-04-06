import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { SESSION_STATUS } from '../../shared/constants.js';
import { _private, forwardTrackingEvent } from '../services/integrationLayer.js';

describe('integrationLayer', () => {
  let originalFetch;
  let originalPort;
  let originalExternalServiceUrl;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    originalPort = process.env.PORT;
    originalExternalServiceUrl = process.env.EXTERNAL_SERVICE_URL;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env.PORT = originalPort;
    process.env.EXTERNAL_SERVICE_URL = originalExternalServiceUrl;
  });

  it('builds default URL from PORT when EXTERNAL_SERVICE_URL is missing', () => {
    process.env.PORT = '4123';
    delete process.env.EXTERNAL_SERVICE_URL;

    const { getExternalTrackingUrl } = _private();
    assert.equal(getExternalTrackingUrl(), 'http://localhost:4123/external/tracking');
  });

  it('prefers EXTERNAL_SERVICE_URL when provided', () => {
    process.env.EXTERNAL_SERVICE_URL = 'https://example.com/tracking';

    const { getExternalTrackingUrl } = _private();
    assert.equal(getExternalTrackingUrl(), 'https://example.com/tracking');
  });

  it('includes alertedAt only for OFF_ROUTE events', async () => {
    const payloads = [];
    globalThis.fetch = async (_url, options = {}) => {
      payloads.push(JSON.parse(options.body || '{}'));
      return { ok: true, status: 200 };
    };

    await forwardTrackingEvent({
      sessionId: 's1',
      lat: 1,
      lng: 2,
      status: SESSION_STATUS.ON_ROUTE,
      timestamp: 100,
    });
    await forwardTrackingEvent({
      sessionId: 's1',
      lat: 1,
      lng: 2,
      status: SESSION_STATUS.OFF_ROUTE,
      timestamp: 101,
    });

    assert.equal(payloads.length, 2);
    assert.equal(payloads[0].alertedAt, undefined);
    assert.equal(typeof payloads[1].alertedAt, 'number');
  });

  it('swallows network failures and does not throw', async () => {
    const originalConsoleError = console.error;
    try {
      console.error = () => {};
      globalThis.fetch = async () => {
        throw new Error('network down');
      };

      await assert.doesNotReject(async () => {
        await forwardTrackingEvent({
          sessionId: 's2',
          lat: 10,
          lng: 20,
          status: SESSION_STATUS.OFF_ROUTE,
          timestamp: Date.now(),
        });
      });
    } finally {
      console.error = originalConsoleError;
    }
  });
});
