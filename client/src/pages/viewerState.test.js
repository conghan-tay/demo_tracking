import { describe, expect, it } from 'vitest';
import { reduceViewerState, VIEWER_STATES } from './viewerState';

describe('reduceViewerState', () => {
  it('transitions loading to live on session:joined', () => {
    expect(reduceViewerState(VIEWER_STATES.LOADING, 'session:joined')).toBe(
      VIEWER_STATES.LIVE,
    );
  });

  it('transitions loading to session_not_found on session:not-found', () => {
    expect(reduceViewerState(VIEWER_STATES.LOADING, 'session:not-found')).toBe(
      VIEWER_STATES.SESSION_NOT_FOUND,
    );
  });

  it('transitions live to session_ended on session:stop', () => {
    expect(reduceViewerState(VIEWER_STATES.LIVE, 'session:stop')).toBe(
      VIEWER_STATES.SESSION_ENDED,
    );
  });

  it('keeps state unchanged for unknown events', () => {
    expect(reduceViewerState(VIEWER_STATES.LIVE, 'unknown')).toBe(VIEWER_STATES.LIVE);
  });
});
