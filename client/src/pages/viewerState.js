export const VIEWER_STATES = {
  LOADING: 'loading',
  SESSION_NOT_FOUND: 'session_not_found',
  LIVE: 'live',
  SESSION_ENDED: 'session_ended',
};

export function reduceViewerState(currentState, eventType) {
  switch (eventType) {
    case 'session:joined':
    case 'location':
      return VIEWER_STATES.LIVE;
    case 'session:not-found':
      return VIEWER_STATES.SESSION_NOT_FOUND;
    case 'session:stop':
      return VIEWER_STATES.SESSION_ENDED;
    default:
      return currentState;
  }
}
