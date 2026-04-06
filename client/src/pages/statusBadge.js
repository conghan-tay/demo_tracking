export function getStatusBadgeModel(status, distanceFromTrailM) {
  if (status === 'OFF_ROUTE') {
    return {
      label: 'OFF_ROUTE',
      className: 'status-badge status-badge--off',
      detail:
        typeof distanceFromTrailM === 'number'
          ? `${distanceFromTrailM.toFixed(1)}m from trail`
          : 'Off route',
    };
  }

  if (status === 'ON_ROUTE') {
    return {
      label: 'ON_ROUTE',
      className: 'status-badge status-badge--on',
      detail:
        typeof distanceFromTrailM === 'number'
          ? `${distanceFromTrailM.toFixed(1)}m from trail`
          : 'On route',
    };
  }

  return {
    label: 'UNKNOWN',
    className: 'status-badge status-badge--unknown',
    detail: 'Waiting for first location event',
  };
}
