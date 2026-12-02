import './mapRegions.css';
import { memo } from 'react';
import { GeoJSON, Marker, Tooltip } from 'react-leaflet';
import regionShapes from './region_shapes.json'; // from the editor's "SAVE REGIONS FOR MAIN PAGE" -> [ ... ]
import { interpolate, isPlaced } from './labelGeometry';

export const REGION_PANE = 'region-fills';

export const hasRegions = regionShapes.some(region => region.aggregatedShape);

//conditional rendering for multilayer?
export const REGION_STYLE = {
  fillAlpha: { solo: 0.5, combined: 0.28 },
  outline: { solo: { weight: 2, opacity: 0.7 }, combined: { weight: 1, opacity: 0.45 } },
  labelAlpha: 0.85,
  labelSizes: {
    small:  [[-2, 12], [1, 16]],
    medium: [[-2, 16], [1, 22]],
    large:  [[-2, 22], [1, 30]],
  },
  wrapEm: 12,
  lineHeight: 1.1,
};

export const RegionLayer = memo(function RegionLayer({ tint }) {
  const mode = tint ? 'combined' : 'solo';
  return (
    <>
      {regionShapes.map(region => region.aggregatedShape && (
        <GeoJSON
          key={region.name}
          data={region.aggregatedShape}
          pane={REGION_PANE}
          interactive={false}
          style={() => ({
            color: region.color,
            fillColor: region.color,
            fillOpacity: REGION_STYLE.fillAlpha[mode],
            ...REGION_STYLE.outline[mode],
          })}
        />
      ))}
    </>
  );
});

export const RegionLabels = memo(function RegionLabels({ zoom }) {
  return (
    <>
      {regionShapes.flatMap(region => (region.labelAnchors ?? []).map((anchor, i) => {
        if (!isPlaced(anchor)) return null; // the editor's [0, 0] means "never positioned"
        const stops = REGION_STYLE.labelSizes[region.labelSize] ?? REGION_STYLE.labelSizes.medium;
        return (
          <Marker key={`${region.name}:${i}`} position={anchor} interactive={false}>
            <Tooltip permanent direction="center" className="map-label region-label" opacity={1} offset={[-15, 28]}>
              <div
                style={{
                  width: 'max-content',
                  maxWidth: `${REGION_STYLE.wrapEm}em`,
                  whiteSpace: 'normal',
                  textAlign: 'center',
                  fontSize: `${interpolate(stops, zoom)}px`,
                  lineHeight: REGION_STYLE.lineHeight,
                  color: region.labelColor,
                  opacity: REGION_STYLE.labelAlpha,
                }}
              >
                {region.name}
              </div>
            </Tooltip>
          </Marker>
        );
      }))}
    </>
  );
});
