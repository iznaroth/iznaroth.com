import { memo, useEffect, useState } from 'react';
import { GeoJSON, Marker, Tooltip } from 'react-leaflet';
import entityShapes from './entity_shapes.json';
import { cls, parentFontClass } from './mapUtils';
import { interpolate, isPlaced, computeRoom } from './labelGeometry';

export { interpolate };

export const SUBENTITY_PANE = 'subentity-outlines';

export const DEFAULT_SUBENTITY_STYLE = {

  fontStops: [[0, 12], [1, 14], [2, 16], [3, 18]],
  fill: 0.8,
  wrapEm: 8, 
  lineHeight: 1.1,
  weight: 'bold',
  uppercase: true, 
  labelAlpha: 0.4,
  outlineAlpha: 0.2,
  outlineWeight: 2,
};

const entityByName = new Map(entityShapes.map(e => [e.name, e]));

const fontClassOf = sub =>
  sub.fontOverride ?? parentFontClass(entityByName.get(sub.parentEntity)?.superentityName ?? 'MIDLAND COUNCIL (XII)', true);
export const labelClass = sub => cls('map-label', 'subentity', fontClassOf(sub));
export const labelText = (sub, style) => (style.uppercase ? sub.name.toUpperCase() : sub.name);

export function labelTextStyle(sub, style, px){
  return {
    width: 'min-content',
    maxWidth: `min-content`,
    whiteSpace: 'normal',
    textAlign: 'center',
    fontSize: `${px}px`,
    lineHeight: style.lineHeight,
    fontWeight: style.weight,
    color: entityByName.get(sub?.parentEntity)?.color ?? '#FFFFFF'
  }
};

const measureCache = new Map();
function measure(text, className, style) {
  const key = [className, text, style.wrapEm, style.lineHeight, style.weight].join('|');
  let m = measureCache.get(key);
  if (!m) {
    const outer = document.createElement('div');
    outer.className = className;
    Object.assign(outer.style, { position: 'absolute', left: '-9999px', top: '0', visibility: 'hidden' });
    const inner = document.createElement('div');
    Object.assign(inner.style, labelTextStyle(null, style, 100));
    inner.textContent = text;
    outer.appendChild(inner);
    document.body.appendChild(outer);
    const rect = inner.getBoundingClientRect();
    document.body.removeChild(outer);
    m = { w: rect.width / 100, h: rect.height / 100 }; // in em
    measureCache.set(key, m);
  }
  return m;
}

export function useFontsVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!document.fonts) return undefined;
    const refresh = () => { measureCache.clear(); setVersion(v => v + 1); };
    document.fonts.ready.then(refresh);
    document.fonts.addEventListener('loadingdone', refresh);
    return () => document.fonts.removeEventListener('loadingdone', refresh);
  }, []);
  return version;
}

const roomCache = new WeakMap();
const getRoom = sub => {
  if (!roomCache.has(sub)) {
    roomCache.set(sub, sub.aggregatedShape && isPlaced(sub.labelAnchor) ? computeRoom(sub.aggregatedShape, sub.labelAnchor) : [0, 0]);
  }
  return roomCache.get(sub);
};

export function labelStatus(sub, zoom, style = DEFAULT_SUBENTITY_STYLE) {
  const px = interpolate(style.fontStops, zoom);
  if (!isPlaced(sub.labelAnchor)) return { show: false, reason: 'no label anchor', px };
  if (!sub.aggregatedShape) return { show: false, reason: 'no shape', px };

  const [roomW, roomH] = getRoom(sub);
  if (!roomW || !roomH) return { show: false, reason: 'anchor outside its shape', px };

  const m = measure(labelText(sub, style), labelClass(sub), style);
  const scale = 2 ** zoom; 
  const box = { w: m.w * px, h: m.h * px };
  const avail = { w: roomW * scale * style.fill, h: roomH * scale * style.fill };
  const show = box.w <= avail.w && box.h <= avail.h;
  return { show, reason: show ? 'fits' : box.w > avail.w ? 'too wide' : 'too tall', px, box, avail };
}

export const SubentityOutlines = memo(function SubentityOutlines({ subs, style = DEFAULT_SUBENTITY_STYLE }) {
  return (
    <>
      {subs.map(sub => sub.aggregatedShape && (
        <GeoJSON key={sub.name} data={sub.aggregatedShape} pane={SUBENTITY_PANE} interactive={false} style={generateStyleForSub(sub, style)} />
      ))}
    </>
  );
});

function generateStyleForSub(sub, style){
  let substyle = { color: entityByName.get(sub.parentEntity).color, weight: style.outlineWeight, opacity: style.outlineAlpha, fill: false };
  console.log(substyle);
  return substyle;
}

function SubLabel({ sub, px, style }) {
  return (
    <Marker position={sub.labelAnchor} interactive={false}>
      <Tooltip permanent direction="center" className={labelClass(sub)} opacity={1} offset={[-15, 28]}>
        <div style={labelTextStyle(sub, style, px)}>{labelText(sub, style)}</div>
      </Tooltip>
    </Marker>
  );
}

export const SubentityLabels = memo(function SubentityLabels({ subs, zoom, style = DEFAULT_SUBENTITY_STYLE }) {
  useFontsVersion();
  return (
    <>
      {subs.map(sub => {
        const status = labelStatus(sub, zoom, style);
        return status.show ? <SubLabel key={sub.name} sub={sub} px={status.px} style={style} /> : null;
      })}
    </>
  );
});
