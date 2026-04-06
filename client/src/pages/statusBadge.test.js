import { describe, expect, it } from 'vitest';
import { getStatusBadgeModel } from './statusBadge';

describe('getStatusBadgeModel', () => {
  it('maps OFF_ROUTE with formatted distance', () => {
    const badge = getStatusBadgeModel('OFF_ROUTE', 112.321);
    expect(badge.label).toBe('OFF_ROUTE');
    expect(badge.className).toContain('status-badge--off');
    expect(badge.detail).toBe('112.3m from trail');
  });

  it('maps ON_ROUTE with formatted distance', () => {
    const badge = getStatusBadgeModel('ON_ROUTE', 4.97);
    expect(badge.label).toBe('ON_ROUTE');
    expect(badge.className).toContain('status-badge--on');
    expect(badge.detail).toBe('5.0m from trail');
  });

  it('maps unknown status to waiting state', () => {
    const badge = getStatusBadgeModel('', null);
    expect(badge.label).toBe('UNKNOWN');
    expect(badge.className).toContain('status-badge--unknown');
  });
});
