import '../../index.css';
import L from 'leaflet';
import 'leaflet.pattern';
import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import { MapContainer, GeoJSON, FeatureGroup, Marker, Tooltip, Pane, useMap, useMapEvents } from 'react-leaflet';
import { graphcms, QUERY_ENTITY_1, QUERY_ENTITY_2 } from '../../graphql/Queries';
import { territoryIcons, settlementCoordinates, dharshavPost } from './DornnMapConstants';
import { cls, parentFontClass } from './mapUtils';
import { SUBENTITY_PANE, SubentityOutlines, SubentityLabels } from './subentities';
import { MarkerLayer } from './mapMarkers';
import { REGION_PANE, hasRegions, RegionLayer, RegionLabels } from './regions';
import { layerFlags } from './viewRules';
import { interpolate } from './labelGeometry';
import { markerLabel, markerPinClass, markerCentered } from './markerTypes';
import { toHtml, fetchCmsMarkers } from './markerContent';
import { topOf, entityNameOf, pushMarker, backFrom } from './focusStack';
import markerData from './marker_data.json'; // from the editor's "SAVE MARKERS FOR MAIN PAGE" -> { markers: [...] }
import unified from './svg_cutouts_unified.json';
import superentityShapes from './superentity_shapes.json';
import entityShapes from './entity_shapes.json';
import subentityData from './subentity_shapes.json'; // from the tool's "SAVE ALL SUBENTITIES" -> { mapSubentities: [...] }

// CONSTANTS

const INITIAL_VIEW = { center: [1024, 2048], zoom: -1.5 };
const HOME_VIEW = { center: [1200, 2050], zoom: -1.5 };
const MAX_BOUNDS = [[-2000, -3000], [4045, 7271]];
const MIN_ZOOM = -2;
const MAX_VISCOSITY = 0.9;
//this is reused, ctrl-f before changing!
const FOCUS_PADDING = { paddingTopLeft: [25, 25], paddingBottomRight: [600, 225] };
const DW_FONT = 'IM Fell DW Pica';
const GOTHIC = 'Grenze Gotisch';

// draw order stability on mount/unmount
const LANDMASS_PANE = 'landmass';   // under everything (default overlayPane is 400)
// SUBENTITY_PANE is an export because i used AI like a loser and it decided to architect around throwaway tools (stay away from LLMs, kids!)

// "don't render at all unless your parent is focused"
const SUBENTITY_MIN_ZOOM_DEFAULT = Infinity;
const SUBENTITY_MIN_ZOOM = new Map([ //minzoom overrides for subentities that should render even when unfocused
  // ['Some Subentity', 1.5],
]);

// increase vis for region multiview? --MAYBE REMOVE
const COMBINED_POLITICAL_FILL = 0.1;
const REGION_LABELS_ALWAYS = false;
//adjust outline weights at certain zooms
const SUPERENTITY_OUTLINE_WEIGHT = [[-2, 1.5], [-1, 3]];
const CONFIG_LABEL_STYLE = { height: '20px', lineHeight: '20px', textAlign: 'center', color: '#bbbbbb', fontFamily: DW_FONT, fontSize: '20px', paddingLeft: '12px' };

const LANDMASS_STYLE = { color: '#000000', weight: 2, opacity: 1, fillColor: '#ffffff', fillOpacity: 1 };
// Subentity outline/label styling lives in ./subentities -> DEFAULT_SUBENTITY_STYLE.
const STRIPES = { angle: 45, width: 32, height: 32, weight: 16, spaceWeight: 16 };

const ICON_OPTIONS = {
  iconSize: [25, 25], shadowSize: [25, 25],
  iconAnchor: [12, 12], shadowAnchor: [12, 12], popupAnchor: [12, 12],
};

// leaflet blank icon-fixing (remove?)
L.Icon.Default.imagePath = '';
L.Icon.Default.mergeOptions({
  iconUrl: '../../blank_marker.png',
  shadowUrl: '../../blank_marker.png',
  iconRetinaUrl: '../../blank_marker.png',
  ...ICON_OPTIONS,
});

// map to CSS variables for label
const FONT_STEPS = {
  small:  [[1, '0px'], [2, '12px'], [Infinity, '24px']],
  regular:  [[1, '0px'], [2, '16px'], [Infinity, '30px']],
  medium: [[-2, '0px'], [-1, '6px'], [0, '12px'], [1, '16px'], [2, '24px'], [Infinity, '32px']],
  large:  [[-2, '0px'], [-1, '16px'], [1, '24px'], [Infinity, '48px']],
};
const WIDTH_STEPS = {
  small:  [[1, '0px'], [2, '75px'], [Infinity, '150px']],
  regular:  [[1, '0px'], [2, '90px'], [Infinity, '150px']],
  medium: [[-2, '0px'], [1, '100px'], [Infinity, '150px']],
  large:  [[-2, '0px'], [-1, '80px'], [0, '100px'], [Infinity, '150px']],
};

const PIN_CLASSES = ['animatedPinCapital', 'animatedPinFortress', 'animatedPinUnknown'];
const FOCUS_SECTIONS = [
  ['demographicsCulture', 'Demographics & Culture'],
  ['geography', 'Geography & Climate'],
  ['entityHistory', 'History'],
  ['economy', 'Economy'],
  ['governmentPolitics', 'Government & Politics'],
  ['foreignRelations', 'Foreign Relations'],
];

// Data Prep 

const subentities = subentityData.mapSubentities;
const entityByName = new Map(entityShapes.map(e => [e.name, e]));
const entitiesBySuper = new Map(superentityShapes.map(se => [
  se.name,
  entityShapes.filter(e => e.superentityName === se.name).sort((a, b) => a.name.localeCompare(b.name)),
]));


const boundsCache = new Map();
function getEntityBounds(name) {
  if (!boundsCache.has(name)) {
    const shape = entityByName.get(name)?.aggregatedShape;
    boundsCache.set(name, shape ? L.geoJSON(shape).getBounds().pad(0.1) : null);
  }
  return boundsCache.get(name);
}

// no-cms fallback
const fallbackFocus = name => {
  const e = entityByName.get(name);
  return {
    name,
    mapSuperentity: { name: e?.superentityName },
    nameColor: { hex: e?.color },
    labelColor: { hex: e?.labelColor ?? e?.color },
  };
};

// Helpers

const sizeClass = (prefix, size) => (['small', 'regular', 'medium', 'large'].includes(size) ? `${prefix}-${size}` : '');
const step = (table, zoom) => table.find(([max]) => zoom <= max)[1];
//alias for if something hits size zero at a given zoom
const labelHidden = (size, zoom) => !!FONT_STEPS[size] && step(FONT_STEPS[size], zoom) === '0px';

const subMinZoom = sub => sub.minZoom ?? SUBENTITY_MIN_ZOOM.get(sub.name) ?? SUBENTITY_MIN_ZOOM_DEFAULT;
const subVisible = (sub, zoom, focusedName) => focusedName ? sub.parentEntity === focusedName : zoom >= subMinZoom(sub);

const iconCache = new Map();

function territoryIcon(name) {
  if (!iconCache.has(name)) {
    const url = '../..' + territoryIcons.get(name);
    iconCache.set(name, L.icon({ iconUrl: url, shadowUrl: url, ...ICON_OPTIONS }));
  }
  return iconCache.get(name);
}

function applyStripes(map, feature, layer, dim = false) {
  const color = feature.properties.color;
  const stripes = new L.StripePattern({
    ...STRIPES, color, spaceColor: color,
    opacity: dim ? 0.2 : 0.9, spaceOpacity: dim ? 0.1 : 0.4,
  });

  stripes.addTo(map);
  layer.setStyle({ fillPattern: stripes });
}

// conditional font scaling per-zoom
function updateLabelSizes(map, zoom) {
  const root = document.documentElement.style;
  ['small', 'regular', 'medium', 'large'].forEach(size => {
    root.setProperty(`--label-font-size-${size}`, step(FONT_STEPS[size], zoom));
    root.setProperty(`--label-width-${size}`, step(WIDTH_STEPS[size], zoom));
  });
  map.eachLayer(layer => layer.getTooltip?.()?.update());
}

//toggle map func based on focus
function setFocusMode(map, on) {
  map.options.zoomSnap = on ? 0 : 0.5;
  map.getContainer().classList.toggle('leaflet-container-focused', on);

  const method = on ? 'disable' : 'enable';

  map.dragging[method]();
  map.scrollWheelZoom[method]();

  if(on){
    map.zoomControl.remove(); 
  } else {
    map.zoomControl.addTo(map);
  }
}

//map can lock view to a slightly-padded min rect of the selected entity
function lockToBounds(map, bounds) {
  const topLeft = L.point(FOCUS_PADDING.paddingTopLeft);
  const bottomRight = L.point(FOCUS_PADDING.paddingBottomRight);

  // Padding is in screen pixels, so the limit is recomputed whenever zoom or viewport size changes.
  const applyLimit = () => {
    const zoom = map.getZoom();
    const sw = map.project(bounds.getSouthWest(), zoom);
    const ne = map.project(bounds.getNorthEast(), zoom);
    map.setMaxBounds(L.latLngBounds(
      map.unproject(L.point(sw.x - topLeft.x, sw.y + bottomRight.y), zoom),
      map.unproject(L.point(ne.x + bottomRight.x, ne.y - topLeft.y), zoom),
    ));
  };

  const engage = () => {
    map.options.maxBoundsViscosity = 1; // hard stop at the edge
    map.setMinZoom(map.getZoom());
    applyLimit();
    map.on('zoomend resize', applyLimit);
    map.dragging.enable();
    map.scrollWheelZoom.enable();
    map.zoomControl.addTo(map);
  };

  map.once('moveend', engage); // moveend fires when the fly-in completes

  return () => {
    map.off('moveend', engage);
    map.off('zoomend resize', applyLimit);
    map.setMaxBounds(MAX_BOUNDS);
    map.options.maxBoundsViscosity = MAX_VISCOSITY;
    map.setMinZoom(MIN_ZOOM);
  };
}

// MAP COMPONENTS 


function ZoomWatcher({ onZoom }) {
  const map = useMapEvents({
    zoomend: () => {
      updateLabelSizes(map, map.getZoom());
      onZoom(map.getZoom());
    },
  });
  useEffect(() => { updateLabelSizes(map, map.getZoom()); }, [map]);
  return null;
}

const LandmassLayer = memo(function LandmassLayer() {
  return <GeoJSON data={unified} pane={LANDMASS_PANE} interactive={false} style={() => LANDMASS_STYLE} />;
});


const EntityLayer = memo(function EntityLayer({ focusedName, onSelect, outlineOnly = false }) {
  const map = useMap();
  return (
    <FeatureGroup>
      {entityShapes.map(entity => {
        if (!entity.aggregatedShape) return null;
        const dim = !!focusedName && focusedName !== entity.name;
        const striped = entity.superentityName === 'ESOTERICS';
        const faint = dim || outlineOnly; // stripes are dimmed when another entity is focused or a region tint sits underneath
        const style = {
          color: entity.color, fillColor: entity.color,
          weight: dim ? 1 : 3, opacity: dim ? 0.2 : 1,
          fillOpacity: dim ? 0.05 : outlineOnly ? COMBINED_POLITICAL_FILL : .3,
        };
        return (
          <GeoJSON
            // striped layers remount on change ?
            key={striped ? `${entity.name}:${faint}` : entity.name}
            data={entity.aggregatedShape}
            className="mapclass"
            style={() => style}
            onEachFeature={striped ? (feature, layer) => applyStripes(map, feature, layer, faint) : undefined}
            eventHandlers={{ click: () => { if (!focusedName) onSelect(entity.name); } }}
          />
        );
      })}
    </FeatureGroup>
  );
});

const SuperEntityLayer = memo(function SuperEntityLayer({ outlineOnly = false, zoom }) {
  const map = useMap();
  return (
    <FeatureGroup>
      {superentityShapes.map(se => se.aggregatedShape && (
        <GeoJSON
          key={se.name === 'ESOTERICS' ? `${se.name}:${outlineOnly}` : se.name}
          data={se.aggregatedShape}
          className="mapclass"
          style={() => ({
            color: se.color.hex, fillColor: se.color.hex, opacity: 1,
            weight: interpolate(SUPERENTITY_OUTLINE_WEIGHT, zoom),
            fillOpacity: outlineOnly ? COMBINED_POLITICAL_FILL : 0.3,
          })}
          onEachFeature={se.name === 'ESOTERICS' ? (feature, layer) => applyStripes(map, feature, layer, outlineOnly) : undefined}
        />
      ))}
    </FeatureGroup>
  );
});

function LabelMarker({ anchor, text, color, className, icon }) {
  return (
    <Marker position={anchor ?? [0, 0]} interactive={false} {...(icon && { icon })}>
      {!icon && (
        <Tooltip permanent direction="center" className={className} opacity={1} offset={[-15, 28]}>
          <div style={{ whiteSpace: 'normal', textAlign: 'center' }}>
            <span style={{ color, fontWeight: 'bold' }}>{text}</span>
          </div>
        </Tooltip>
      )}
    </Marker>
  );
}

const EntityLabels = memo(function EntityLabels({ zoom }) {
  return (
    <>
      {entityShapes.filter(entity => !labelHidden(entity.labelSize, zoom)).flatMap(entity => {
        const icon = entity.superentityName === 'THE FRONTIER' ? territoryIcon(entity.name) : null;

        const className = cls(
          'map-label',
          //sizeClass('label-width', entity.labelSize),
          'label-width-universal',
          sizeClass('map-label', entity.labelSize),
          parentFontClass(entity.superentityName, false),
        );

        return (entity.labelAnchors ?? [[0, 0]]).map((anchor, i) => (
          <LabelMarker key={`${entity.name}:${i}`} anchor={anchor} icon={icon} text={entity.name} color={entity.color} className={className} />
        ));

      })}
    </>
  );
});

// reusable heading component
const Heading = ({ className, style, children }) => (
  <span role="heading" aria-level={2} className={className} style={style}>{children}</span>
);

// ----- markers (cities & landmarks) -----

//placement & relationships driven by data built from the tool (see the maptools branch).
//this has fallback passages if the backend doesn't match on name. 
const markers = markerData.markers;

// show markers at this zoom + map of overrides
const MARKER_MIN_ZOOM_DEFAULT = Infinity;
const MARKER_MIN_ZOOM = new Map([
  // ['Some Capital', 1.5],
]);

const markerMinZoom = m => m.minZoom ?? MARKER_MIN_ZOOM.get(m.name) ?? MARKER_MIN_ZOOM_DEFAULT;
const markerVisible = (m, zoom, focusedName) => (focusedName ? m.parentEntity === focusedName : zoom >= markerMinZoom(m));

const MARKER_ZOOM_BOOST = 1; // while focused, jump this many extra layers
const POPOUT_ZOOM = 2;       // zoom level for pin selection when out of an existing stack
const POPUP_PADDING = { topLeft: FOCUS_PADDING.paddingTopLeft, bottomRight: FOCUS_PADDING.paddingBottomRight };

// big marker & other focus views
const postView = (post, centered, pinClass) => ({
  key: post.name, name: post.name, subtitle: post.subtitle, color: post.nameColor.hex,
  html: post.content, centered, pinClass,
});

// bad mixed impl: you can stow text on new markers but they're wired for CMS, i just haven't decided what to do about minifying site footprint yet :P
const markerView = (marker, post) => {
  const parent = entityByName.get(marker.parentEntity);
  return {
    key: marker.id,
    name: post?.name || marker.name,
    subtitle: post?.subtitle || markerLabel(marker),
    color: post?.color ?? parent?.color ?? '#ffffff',
    fontClass: parentFontClass(parent?.superentityName, false),
    html: toHtml(post?.html || marker.content || marker.blurb || ''),
    centered: markerCentered(marker),
    pinClass: markerPinClass(marker),
  };
};

// Info panel flow: framed like an entity, shifted left so the point clears the right-hand panel.
function flyToPoint(map, latlng, zoom) {
  const shift = L.point(FOCUS_PADDING.paddingBottomRight).subtract(L.point(FOCUS_PADDING.paddingTopLeft)).divideBy(2);
  map.flyTo(map.unproject(map.project(latlng, zoom).add(shift), zoom), zoom, { duration: 1.2 });
}

// Popout flow (Dharshav's): the animated pin is a fixed screen overlay, so the point is flown to just off-center.
function flyToPopout(map, position) {
  map.flyTo([position[0] - 1, position[1] + 35], POPOUT_ZOOM);
  map.dragging.disable();
}

const ViewContent = ({ view }) => (
  <div className="inline-block pt-5 pb-0 px-5 map-info-content" dangerouslySetInnerHTML={{ __html: view.html }} />
);

// RING RING RING VIBECODER ALARM 
// 

const Dornn = () => {
  const mapContainerRef = useRef(null);
  const cmsEntries = useRef(new Map()); // name -> MapEntity on backend
  const cmsMarkers = useRef(new Map()); // marker name -> MapMarker on backend ? unfinished
  const focusLock = useRef(null);       // release function for the current zoom/pan lock if it exists
  const stackRef = useRef([]);          // latest focus stack

  const [map, setMap] = useState(null);
  const [zoom, setZoom] = useState(INITIAL_VIEW.zoom);
  const [stack, setStack] = useState([]); // depth stack for map focus,  entity -> marker, see focusStack.js
  const [cmsVersion, setCmsVersion] = useState(0);         // bumps when data arrives
  const [markersReady, setMarkersReady] = useState(false); // block markers until done with anim
  const [showBorders, setShowBorders] = useState(false); // \/ self-explanatory
  const [showRegions, setShowRegions] = useState(false);
  const [showConfigurationPane, setShowConfigurationPane] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [showIndevPopup, setShowIndevPopup] = useState(true);
  const [navExpanded, setNavExpanded] = useState(false);

  const commitStack = useCallback(next => { stackRef.current = next; setStack(next); }, []);

  const focusedName = entityNameOf(stack);
  const focused = useMemo(
    () => (focusedName ? cmsEntries.current.get(focusedName) ?? fallbackFocus(focusedName) : null),
    [focusedName, cmsVersion],
  );


  //flags for pin-focus view alternatives 
  const activeView = topOf(stack)?.type === 'marker' ? topOf(stack).view : null;
  const panelView = focused ? activeView : null;
  const popoutView = focused ? null : activeView;

  // Markers shown now, with the CMS blurb (if any) applied for the popover.
  const visibleMarkers = useMemo(
    () => markers.filter(m => markerVisible(m, zoom, focusedName)).map(m => {
      const blurb = cmsMarkers.current.get(m.name)?.blurb;
      return blurb ? { ...m, blurb } : m;
    }),
    [zoom, focusedName, cmsVersion],
  );

  // layer vis is tied to certain zoom thresholds or toggles in the config pane. 
  const { entitiesOn, supersOn, regionsOn, regionLabelsOn } = layerFlags({
    showBorders, showRegions, focused: !!focused, zoom, regionLabelsAlways: REGION_LABELS_ALWAYS,
  });

  const visibleSubs = useMemo(
    () => subentities.filter(sub => subVisible(sub, zoom, focusedName)),
    [zoom, focusedName],
  );

  // ----- CMS -----
  useEffect(() => {
    let cancelled = false;

    Promise.all([graphcms.request(QUERY_ENTITY_1), graphcms.request(QUERY_ENTITY_2)])
      .then(results => {
        if (cancelled) return;
        results.forEach(res => res.mapEntities.forEach(e => cmsEntries.current.set(e.name, e)));
        setCmsVersion(v => v + 1); // re-derive `focused` in case an entity was focused before the CMS arrived
      })
      .catch(err => console.error('Failed to load entity CMS data', err));

    return () => { cancelled = true; };
  }, []);

  // separate marker query/partial error handling
  useEffect(() => {
    let cancelled = false;

    fetchCmsMarkers(graphcms)
      .then(list => {
        if (cancelled || !list.length) return;
        list.forEach(post => cmsMarkers.current.set(post.name, post));
        setCmsVersion(v => v + 1);
      })
      .catch(err => console.error('Failed to load marker CMS data', err));

    return () => { cancelled = true; };

  }, []);

  //window resize handler
  useEffect(() => {
    if (!map) return;

    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);

    return () => window.removeEventListener('resize', onResize);

  }, [map]);

  // ----- focus / navigation -----

  // purge lock and reset for minzoom change
  const releaseFocusLock = useCallback(() => {
    focusLock.current?.();
    focusLock.current = null;
  }, []);

  const focusEntity = useCallback(name => {
    const bounds = getEntityBounds(name);

    if (!map || !bounds) {
      console.warn('Cannot focus entity without a map or shape:', name);
      return;
    }

    setShowBorders(true); // borders are needed for this view
    setChangelogOpen(false);
    setShowIndevPopup(false);
    commitStack([{ type: 'entity', name }]); // focusing an entity always starts a fresh stack
    setMarkersReady(false);

    mapContainerRef.current?.scrollIntoView();

    releaseFocusLock();
    setFocusMode(map, true); // must precede flyToBounds: it unlocks fractional zoom

    map.flyToBounds(bounds, { ...FOCUS_PADDING, duration: 1.5 });
    focusLock.current = lockToBounds(map, bounds); // after the fly starts, so it waits for *this* fly's end
    map.once('moveend', () => setMarkersReady(true)); // registered after the lock, so the lock is engaged first

  }, [map, releaseFocusLock, commitStack]);

  const exitFocus = useCallback(flyHome => {
    commitStack([]);
    setChangelogOpen(false);
    releaseFocusLock();
    setFocusMode(map, false);

    if (flyHome) {
      setZoom(HOME_VIEW.zoom); // switch to the supers right away instead of waiting for zoomend
      map.flyTo(HOME_VIEW.center, HOME_VIEW.zoom);
    } else {
      map.zoomOut();
    }

  }, [map, releaseFocusLock, commitStack]);

  // popout handler (for map marker selection)
  const openPopout = useCallback((view, position) => {
    if (!map || !position) return;

    mapContainerRef.current?.scrollIntoView();

    setChangelogOpen(false);
    releaseFocusLock();
    setFocusMode(map, false);
    commitStack(pushMarker([], view));
    flyToPopout(map, position);
  }, [map, releaseFocusLock, commitStack]);

  // dharshav's link (REMOVE/REFACTOR)
  const openSettlement = useCallback(
    (post, centered, pinClass) => openPopout(postView(post, centered, pinClass), settlementCoordinates.get(post.name)),
    [openPopout],
  );

  // handle major marker click (conditional - occupies focus text panel if prefocused, otherwise acts like a modal popup)
  const focusMarker = useCallback(marker => {
    if (!map) return;

    const view = markerView(marker, cmsMarkers.current.get(marker.name));

    if (!entityNameOf(stackRef.current)) {
      openPopout(view, marker.position);
      return;
    }

    commitStack(pushMarker(stackRef.current, view));
    // while the entity lock is on, getMinZoom() is the entity's framed zoom
    flyToPoint(map, marker.position, marker.zoom ?? Math.max(map.getZoom(), map.getMinZoom() + MARKER_ZOOM_BOOST));

  }, [map, commitStack, openPopout]);

  //context-sensitive state pop
  const goBack = useCallback(() => {
    if (!map) return;

    const { next, then, entity } = backFrom(stackRef.current);

    if (then === 'none') return;

    if (then === 'exit'){ 
      exitFocus(false); 
      return; 
    }

    commitStack(next);

    if (then === 'entity') {
      map.flyToBounds(getEntityBounds(entity), { ...FOCUS_PADDING, duration: 1.2 }); // back to the framed entity
    } else {
      map.flyTo(HOME_VIEW.center, HOME_VIEW.zoom); 
      map.dragging.enable();
    }

  }, [map, commitStack, exitFocus]);

  return (
    <div className="worldwell min-h-screen" style={{ backgroundImage: 'url(../../terrain_bg_tile.png)' }}>
      <section id="logo" className="wwlogo">
        <a className="m-auto lg:w-2/5 md:w-3/5 sm:w-4/5" href="/dtww">
          <img alt="Down the Worldwell" src="../../dtww.png" />
        </a>
      </section>

      <section id="navbar">
        <div className="navbar wwnavbar">
          <a href="/"><img alt="return home" src="../../back_button.png" /></a>
          <a href="/dtww/system"><img src="../../system.png" alt="" /></a>
          <a href="/dtww/dornn"><img className="opacity-50" src="../../world.png" alt="" /></a>
          <a href="/dtww/character-creation"><img src="../../char.png" alt="" /></a>
          <a href="/dtww/assembly"><img src="../../assembly.png" alt="" /></a>
        </div>
      </section>

      <div className="map-spec">
        <div className="mid-border-map">
          <div className="inner-border">
            {['left-top', 'right-top', 'right-bottom', 'left-bottom'].map(corner => (
              <img key={corner} className={`corner-decoration corner-${corner} z-50`} src="../../corner-decoration.png" alt="" />
            ))}

            <div id="content-main">
              <img className="m-auto w-full sm:w-1/2 pt-5" src="../../world_banner.png" alt="The World - Also Known as The Measured Extent of the Dornnian Midlands" />

              <div className="mapcontent relative" style={{ zIndex: 0 }}>
                {focused && (
                  <div className="map-selection-header text-center overflow-y-auto">
                    <Heading
                      className={`inline-block text-7xl pt-5 pb-5 map-info-header ${parentFontClass(focused.mapSuperentity?.name, false)}`}
                      style={{ color: focused.labelColor.hex }}
                    >
                      {focused.name}
                    </Heading>
                    <p className="text-xl">{focused.subtitle}</p>
                  </div>
                )}

                <div className="map" ref={mapContainerRef} style={{ zIndex: 0 }}>
                  <MapContainer
                    ref={setMap}
                    center={INITIAL_VIEW.center}
                    zoom={INITIAL_VIEW.zoom}
                    minZoom={MIN_ZOOM}
                    zoomSnap={0.5}
                    zoomDelta={0.5}
                    wheelPxPerZoomLevel={120}
                    dragging
                    keyboardPanDelta={200}
                    zoomControl
                    crs={L.CRS.Simple}
                    maxBounds={MAX_BOUNDS}
                    maxBoundsViscosity={MAX_VISCOSITY}
                    tap={false}
                    doubleClickZoom={false}
                    preferCanvas={false}
                  >
                    <ZoomWatcher onZoom={setZoom} />

                    <Pane name={LANDMASS_PANE} style={{ zIndex: 390 }}>
                      {!focused && !showBorders && <LandmassLayer />}
                    </Pane>

                    <Pane name={REGION_PANE} style={{ zIndex: 395 }}>
                      {regionsOn && <RegionLayer tint={showBorders} />}
                    </Pane>

                    {showBorders && entitiesOn && <EntityLayer focusedName={focusedName} onSelect={focusEntity} outlineOnly={regionsOn} />}
                    {showBorders && supersOn && <SuperEntityLayer outlineOnly={regionsOn} zoom={zoom} />}

                    <Pane name={SUBENTITY_PANE} style={{ zIndex: 450 }}>
                      {showBorders && <SubentityOutlines subs={visibleSubs} />}
                    </Pane>

                    {regionLabelsOn && <RegionLabels zoom={zoom} />}
                    {showBorders && entitiesOn && !focused && <EntityLabels zoom={zoom} />}
                    {showBorders && <SubentityLabels subs={visibleSubs} zoom={zoom} />}
                    {showBorders && (!focused || markersReady) && (
                      <MarkerLayer markers={visibleMarkers} activeId={activeView?.key} onSelect={focusMarker} popupPadding={POPUP_PADDING} />
                    )}
                  </MapContainer>
                </div>

                {showIndevPopup && (
                  <div style={{ position: 'absolute', display: 'flex', left: '5%' }}>
                    <div style={{ width: '50%', position: 'relative' }}>
                      <img src="../../map_indev_panel.png" alt="" />
                    </div>
                    <button onClick={() => setChangelogOpen(true)} style={{ maxWidth: '60px', right: '5%', top: '25%' }}>
                      <img src="../../changes_button.png" alt="Changes" />
                    </button>
                    <button onClick={() => setShowIndevPopup(false)} style={{ width: '5%' }}>
                      <img src="../../close_popup.png" style={{ maxWidth: '100%' }} alt="Close" />
                    </button>
                  </div>
                )}

                {!focused && (showConfigurationPane ? (
                  <div style={{ position: 'absolute', right: '1%', top: '3%', backgroundColor: 'black', border: '3px solid white', padding: '6px' }}>
                    <div style={{ width: 'fit-content', margin: 'auto', fontFamily: GOTHIC, color: 'white', fontSize: '36px', padding: '6px 32px 0' }}>
                      Configuration
                    </div>
                    <div style={{ height: '12px', borderTop: '2px dashed white', margin: '6px 24px 0' }} />
                    <div style={{ display: 'flex', margin: '6px' }}>
                      <label className="switch" style={{ marginTop: '0px' }}>
                        <input type="checkbox" checked={showBorders} onChange={() => setShowBorders(v => !v)} />
                        <span className="slider" />
                      </label>
                      <p style={{ height: '20px', lineHeight: '20px', textAlign: 'center', color: '#bbbbbb', fontFamily: DW_FONT, fontSize: '20px', paddingLeft: '12px' }}>
                        Territory Borders
                      </p>
                    </div>
                    {hasRegions && (
                      <div style={{ display: 'flex', margin: '6px' }}>
                        <label className="switch" style={{ marginTop: '0px' }}>
                          <input type="checkbox" checked={showRegions} onChange={() => setShowRegions(v => !v)} />
                          <span className="slider" />
                        </label>
                        <p style={CONFIG_LABEL_STYLE}>Geographic Regions</p>
                      </div>
                    )}
                    <button style={{ width: 'fit-content', margin: 'auto', display: 'block' }} className="py-2 map-return" onClick={() => setShowConfigurationPane(false)}>
                      CLOSE
                    </button>
                  </div>
                ) : (
                  <div style={{ position: 'absolute', display: 'flex', right: '1%', top: '3%', flexDirection: 'row-reverse' }}>
                    <button onClick={() => setShowConfigurationPane(true)} style={{ width: '50%' }}>
                      <img src="../../settings_toggle.png" style={{ maxWidth: '100%' }} alt="Settings" />
                    </button>
                  </div>
                ))}

                {/* CHANGELOG (hardcoded :brain:) */}
                {changelogOpen && (
                  <div className="settlement-centered bg-black border-4 border-white absolute map-info text-center overflow-y-auto" style={{ color: 'white', fontFamily: GOTHIC }}>
                    <Heading className="inline-block text-6xl pt-5 pb-5 map-info-header" style={{ color: 'white', fontFamily: GOTHIC }}>Maplog!</Heading>
                    <p className="pb-2 px-5 text-slate-500">ver. 1.4</p>
                    <p className="inline-block pt-5 pb-0 px-5 map-info-content" style={{ textAlign: 'left' }}>
                      Hey, there's a lot here! Restyling, bug-fixes, cities, subentities, wowowow.
                    </p>
                    <br/>
                    <p className="inline-block pt-5 pb-0 px-5 map-info-content" style={{ textAlign: 'left' }}>
                      --but first, to those of you worried by suspect artifacts in the source control, let me be as forward as possible about something: I used Claude Code for an initial pass on these features. I'm not happy about it, I don't plan on doing it again,
                      but I also think it's important to understand the vector that software engineering is on with as much nuance and scrutiny as you can afford. Make no mistake--I did it because I was lazy, I wanted a workflow tool that allowed me to finis the technical side of my projects faster,
                      and LLMs are *very, very good* at that. Nonetheless, <b>I do not plan to do any code generation in the foreseeable future.</b> I don't enjoy it, I don't like the ethics of using the tools, and I don't like the insipid discourse around it, online or otherwise. So I won't engage with it. I'm going to 
                      do a little writeup about it at some point, and I'll link it here when it's up.
                      <br/><br/>
                      If you want specifics, you can take a look at the github <a href="https://github.com/iznaroth/iznaroth.com">here.</a> I used Claude in a single session, mostly to build tools to edit map shapes and to fix up the core map code for legibility and extensibility.
                      It did a decent enough job, but made some weird decisions, and has a fixation with needlessly-abbreviated code structures which I dislike. 
                      <br/><br/>
                      Just to make it excruciatingly clear, <b><i>NOTHING</i></b> other than code has been so much as touched by an LLM, including site styling and visuals (AND ALLLLLL THE TEXT!!!!). I do that biz by hand!!! What would even be the point otherwise???
                      I know it looks a little claude-y, but that's genuinely just my wack ass taste in trying to make a darkmode map work. I'm still working out how to make the labels look less dumb.
                    </p>
                    <p className="inline-block pt-5 pb-0 px-5 map-info-content" style={{ textAlign: 'left' }}>
                      Anyways. Some new stuff to take a look at!
                      <ul>
                        <li>Some entities have *subentities!* They're just for looks right now, but they'll eventually have popups with extra deets.</li>
                        <li>Lots and lots of cities and towns! Big ones like capitals will pull focus, little ones just get teeny popups.</li>
                        <li>The region toggle exists! Landmasses and major regions galore! I'm not certain I like the ability to layer regions and entities, so that might go away.</li>
                        <li>The site has generally been refactored. I'm prepping to pry out a lot of the data and minify the site's footprint, as it's still not very respectful of your space or connection right now.</li>
                      </ul>
                      More to come. Love you all! &lt;3
                    </p>
                    
                    <button className="py-5 map-return" onClick={() => setChangelogOpen(false)}>GO BACK</button>
                  </div>
                )}

                {/* FOCUSED ENTITY PANEL */}
                {popoutView?.centered && <div className="mapBlocker bg-black absolute" />}
                {focused && !activeView && (
                  <div className="map-info text-center overflow-y-auto">
                    {focused.flagEmblem?.url ? (
                      <img style={{ height: '20%', display: 'block', margin: '32px auto 0' }} alt="Down the Worldwell" src="../../demo_flag.png" />
                    ) : (
                      <div
                        className={parentFontClass(focused.mapSuperentity?.name, false)}
                        style={{
                          aspectRatio: '16 / 9', backgroundColor: focused.nameColor.hex,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: 'white', height: '20%', margin: '32px auto 0',
                        }}
                      >
                        <p style={{ maxWidth: '200px', textAlign: 'center', fontSize: '64px' }}>?</p>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '12px 0' }}>
                      {focused.summaryProperties?.bubbles && (
                        <div style={{ marginRight: '12px' }}>
                          {focused.summaryProperties.bubbles.map(bubble => (
                            <div key={bubble.text} className="circle tooltip" style={{ backgroundColor: bubble.color, margin: '6px 12px 0' }}>
                              <span className="tooltiptext tooltiptop !text-sm">{bubble.text}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <button style={{ color: 'white', border: focused.summaryProperties ? '2px solid #3d3d3d' : 'none', borderRadius: '6px' }}>
                        <div style={{ display: 'flex' }}>
                          <img
                            style={{ maxHeight: '35px', padding: '0 8px' }}
                            src={focused.summaryProperties ? '../../crown_icon.png' : '../../danger_icon.png'}
                            alt=""
                          />
                          {focused.summaryProperties && (
                            <p style={{ lineHeight: '35px', color: 'white', fontSize: '14px', textAlign: 'center', paddingRight: '12px' }}>
                              {focused.summaryProperties.capital}
                            </p>
                          )}
                        </div>
                      </button>
                    </div>

                    <p className="px-10" style={{ color: 'grey', fontSize: '14px' }}>{focused.eyecatchFacts}</p>
                    <p className="inline-block pt-5 pb-0 px-10 map-info-content">{focused.content}</p>

                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                      <div style={{ borderTop: '2px solid #242424', width: '70%', margin: '25px 0' }} />
                    </div>

                    {focused.settlementsLandmarks && (
                      <>
                        <h1 className="focus-panel-header">- Settlements and Landmarks -</h1>
                        <br />
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', margin: '0 10%' }}>
                          {focused.settlementsLandmarks.settlements.map(ele => (
                            <div key={ele.name} style={{ flexBasis: '50%' }}>
                              <button style={{ color: 'white', border: '2px solid #3d3d3d', borderRadius: '6px', width: '200px' }}>
                                <div style={{ display: 'flex' }}>
                                  <img style={{ maxHeight: '35px', padding: '0 8px' }} src="../../fort_icon.png" alt="" />
                                  <p style={{ lineHeight: '35px', color: 'white', fontSize: '14px', textAlign: 'center', paddingRight: '12px' }}>{ele.name}</p>
                                </div>
                              </button>
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    <div className="grid-box">
                      {FOCUS_SECTIONS.filter(([field]) => focused[field]).map(([field, label]) => (
                        <button key={field} className="grid-item-bordered">{label}</button>
                      ))}
                    </div>

                    <button className="py-5 map-return w-99" onClick={() => exitFocus(false)}>GO BACK</button>
                    <button className="map-return w-99" onClick={() => exitFocus(true)}>RETURN TO ORIGIN</button>
                  </div>
                )}

                {/* conditional marker info panel when selected in a prefocused stack */}
                {panelView && (
                  <div className="map-info text-center overflow-y-auto">
                    <Heading
                      className={`inline-block text-6xl pt-5 pb-5 map-info-header ${panelView.fontClass ?? ''}`}
                      style={{ color: panelView.color }}
                    >
                      {panelView.name}
                    </Heading>
                    {panelView.subtitle && <p><i>{panelView.subtitle}</i></p>}
                    <ViewContent view={panelView} />
                    <button className="py-5 map-return w-99" onClick={goBack}>GO BACK</button>
                    <button className="map-return w-99" onClick={() => exitFocus(true)}>RETURN TO ORIGIN</button>
                  </div>
                )}

                {/* conditional marker info panel when selected without prefocus */}
                {popoutView && (
                  <div>
                    {PIN_CLASSES[popoutView.pinClass] && <div className={`animatedPin ${PIN_CLASSES[popoutView.pinClass]}`} />}
                    <div
                      style={{ overflowY: 'auto' }}
                      className={`${popoutView.centered ? 'settlement-centered' : 'settlement'} bg-black border-4 border-white absolute map-info text-center overflow-y-auto`}
                    >
                      <Heading className="inline-block text-6xl pt-5 pb-5 map-info-header" style={{ color: popoutView.color, fontFamily: DW_FONT }}>
                        {popoutView.name}
                      </Heading>
                      <p><i>{popoutView.subtitle}</i></p>
                      <ViewContent view={popoutView} />
                      <button className="py-5 map-return" onClick={goBack}>GO BACK</button>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'block', margin: 'auto', padding: '18px 0 32px', width: 'fit-content', color: '#a8a8a8', fontFamily: GOTHIC, fontSize: '18px', textAlign: 'center' }}>
                This map was compiled and charted by the gracious agents of the neutral printing-fort{' '}
                <b style={{ color: '#c58e30', borderBottom: '2px dotted #bd882d' }} onClick={() => openSettlement(dharshavPost, false, 1)}>"Dharshav"</b>
                <br />
                For any assistance in commanding or reorienting the host-body of your map, please see{' '}
                <a href="#codex" style={{ color: '#c7c7c7', borderBottom: '2px dotted #f1f1f1' }}>here.</a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="map-nav-drawer">
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div style={{ width: '30%' }}><img style={{ width: '100%' }} src="../../nav_divider_l.png" alt="" /></div>
          <h1 style={{ color: 'white', textAlign: 'center', fontFamily: GOTHIC }}> - Navigation  - </h1>
          <div style={{ width: '30%' }}><img style={{ width: '100%' }} src="../../nav_divider_r.png" alt="" /></div>
        </div>
        <div className={`expand-container${navExpanded ? ' expanded' : ''}`}>
          <div className="content" style={{ marginTop: '12px' }}>
            {superentityShapes.map(se => (
              <details key={se.name} style={{ width: '100%', marginBottom: '18px' }}>
                <summary className={parentFontClass(se.name, false)} style={{ color: se.nameColor.hex, fontSize: '36px', textAlign: 'center' }}>{se.name}</summary>
                <div id="poli-grid-box">
                  {entitiesBySuper.get(se.name).map(entity => (
                    <button key={entity.name} className={parentFontClass(se.name, false)} id="poligrid-link" onClick={() => focusEntity(entity.name)}>
                      {entity.name}
                    </button>
                  ))}
                </div>
              </details>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <button style={{ width: '5%' }} onClick={() => setNavExpanded(v => !v)}>
              <img src="../../down_arrow.png" style={{ maxWidth: '100%' }} alt="Toggle navigation" />
            </button>
          </div>
        </div>
      </div>

      <div className="blog-footer" />

      <div className="dark-background">
        <div className="mid-border" style={{ minHeight: '0px' }}>
          <div className="inner-border">
            {['left-top', 'right-top', 'right-bottom', 'left-bottom'].map(corner => (
              <img key={corner} className={`corner-decoration corner-${corner}`} src="../../corner-decoration.png" alt="" />
            ))}
            <img className="vertical-decoration top" src="../../horizontally-centered-vertical-decoration.png" alt="" />
            <img className="vertical-decoration bottom" src="../../horizontally-centered-vertical-decoration.png" alt="" />

            <div className="bio-container" id="codex">
              <img id="what-header" src="../../what_is_this.png" alt="What is this?" />
              <h2 className="inline-block text-6xl pt-5 pb-5 map-info-header" style={{ color: 'white', fontFamily: GOTHIC, textAlign: 'center', width: '100%' }}>COMING SOON</h2>
              <h4 className="inline-block text-6xl pt-5 pb-5 map-info-header" style={{ color: 'gray', fontFamily: GOTHIC, textAlign: 'center', width: '100%', paddingBottom: '8vh' }}>
                The Codex will contain a living glossary of setting terms by generic category and allow for cross-site linking.
              </h4>
            </div>
          </div>
        </div>
      </div>

      <div className="blog-footer" />
      <div className="blog-footer copynotice">©2022 - 2026 iznaroth | All Rights Reserved</div>
      <div className="blog-footer" />
    </div>
  );
};

export default Dornn;
