export function appendCoordinateIfAdvanced(historyCoordinates, location, lastSequenceIndex) {
  if (location.sequenceIndex === lastSequenceIndex) {
    return {
      historyCoordinates,
      lastSequenceIndex,
    };
  }

  return {
    historyCoordinates: [...historyCoordinates, [location.lng, location.lat]],
    lastSequenceIndex: location.sequenceIndex,
  };
}

export function toLineStringFeature(coordinates) {
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates,
    },
  };
}
