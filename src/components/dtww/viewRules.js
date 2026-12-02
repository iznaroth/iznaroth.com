export const ENTITY_LAYER_MIN_ZOOM = 0; 

export function layerFlags({ showBorders, showRegions, focused, zoom, regionLabelsAlways = false }) {
  const regionsOn = showRegions && !focused;
  return {
    entitiesOn: focused || zoom >= ENTITY_LAYER_MIN_ZOOM,
    supersOn: !focused && zoom < ENTITY_LAYER_MIN_ZOOM,
    regionsOn,
    regionLabelsOn: regionsOn && (regionLabelsAlways || !showBorders || zoom < ENTITY_LAYER_MIN_ZOOM),
  };
}
