import { describe, expect, it } from 'vitest';
import { appendCoordinateIfAdvanced, toLineStringFeature } from './trackerUtils';

describe('appendCoordinateIfAdvanced', () => {
  it('appends coordinate when sequenceIndex advances', () => {
    const result = appendCoordinateIfAdvanced(
      [],
      { lat: 37.1, lng: -122.1, sequenceIndex: 1 },
      null,
    );

    expect(result.historyCoordinates).toEqual([[-122.1, 37.1]]);
    expect(result.lastSequenceIndex).toBe(1);
  });

  it('does not append duplicate coordinate for same sequenceIndex', () => {
    const history = [[-122.1, 37.1]];
    const result = appendCoordinateIfAdvanced(
      history,
      { lat: 37.2, lng: -122.2, sequenceIndex: 1 },
      1,
    );

    expect(result.historyCoordinates).toEqual(history);
    expect(result.lastSequenceIndex).toBe(1);
  });
});

describe('toLineStringFeature', () => {
  it('returns a GeoJSON LineString feature with given coordinates', () => {
    const coords = [
      [-122.1, 37.1],
      [-122.2, 37.2],
    ];

    expect(toLineStringFeature(coords)).toEqual({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
    });
  });
});
