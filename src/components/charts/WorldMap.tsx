import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ComposableMap, Geographies, Geography, ZoomableGroup, Sphere, Graticule } from 'react-simple-maps';
import { bucketIndexFor, mapColorFor, MAP_BORDER, MAP_GRATICULE, MAP_HOVER, MAP_NO_DATA, MAP_NO_DATA_HATCH, MAP_SPHERE } from '../../lib/colors';
import { ZoomIn, ZoomOut, Maximize2, X } from 'lucide-react';

// Natural Earth via world-atlas (ISC licence), served from this site.
const GEO_URL = '/geo/countries-110m.json';

const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const DEFAULT_CENTER: [number, number] = [10, 20];
const DEFAULT_ZOOM = 1;

interface GeoProperties {
  name: string;
}

interface WorldMapProps {
  valueByCountry: Map<string, number>;
  maxValue: number;
  onHover?: (name: string | null) => void;
  /** Unit in the tooltip ("projects"). */
  unit?: string;
  /** More lines in the tooltip for a country, e.g. the tools used there. */
  details?: (name: string) => ReactNode;
  /** Countries shown as selected (atlas names). */
  selected?: string[];
  /** Fill per country instead of the projects scale (e.g. coverage levels). */
  fillOf?: (name: string) => string;
  /** The box's main line instead of "<value> <unit>". */
  valueText?: (name: string, value: number) => ReactNode;
  /** Show `details` also for countries without a value. */
  detailsAlways?: boolean;
  /**
   * The pinned country panel's body (a click, tap, Enter or Space on a country pins it; default: `details`). It stays
   * until closed (close button, Escape, a click or tap outside, or another country).
   */
  panel?: (name: string, value: number) => ReactNode;
}

/** The parsed map topology and its one request, shared by every map on the page. */
let topology: object | null = null;
let topologyRequest: Promise<object> | null = null;

export default function WorldMap({ valueByCountry, maxValue, onHover, unit = 'projects', details, selected, fillOf, valueText, detailsAlways, panel }: WorldMapProps) {
  const [loadError, setLoadError] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [position, setPosition] = useState<{ coordinates: [number, number]; zoom: number }>({
    coordinates: DEFAULT_CENTER,
    zoom: DEFAULT_ZOOM,
  });
  // The quick box under the mouse pointer (hover, desktop only) and the pinned country panel (click, tap, keyboard).
  const [tooltip, setTooltip] = useState<{ x: number; y: number; name: string; value: number } | null>(null);
  const [pinned, setPinned] = useState<{ x: number; name: string; value: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<Element | null>(null);
  // The no-data hatch keeps the same spacing on screen (about 5 px, lines 1.25 px) at every map width and zoom: the
  // pattern lives in the map's user space (800 units wide), which the zoom scales.
  const hatchId = `gl-nodata-${useId().replace(/:/g, '')}`;
  const [mapW, setMapW] = useState(800);
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const measure = () => setMapW(el.clientWidth || 800);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // On a narrow map (phones) the pinned panel sits under the map, full width, instead of over it.
  const narrow = mapW < 560;
  const px = 800 / mapW / position.zoom;
  const noDataFill = MAP_NO_DATA_HATCH ? `url(#${hatchId})` : MAP_NO_DATA;
  const show = (e: { clientX: number; clientY: number }, name: string, value: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (rect) setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, name, value });
  };
  const pin = (el: Element, name: string, value: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    returnFocus.current = el;
    setTooltip(null);
    setPinned({ x: rect ? (box.left + box.right) / 2 - rect.left : 0, name, value });
  };
  const unpin = useCallback((refocus: boolean) => {
    setPinned(null);
    setHoveredKey(null);
    const el = returnFocus.current as (HTMLElement | SVGElement | null);
    if (refocus && el?.isConnected) el.focus({ preventScroll: true });
  }, []);
  // Focus moves into the panel when it opens (on phones that also brings it into view under the map); Escape closes
  // it and gives focus back to the country; a click or tap anywhere but the panel, a country or the zoom buttons closes it.
  const pinnedName = pinned?.name;
  useEffect(() => {
    if (!pinnedName) return;
    panelRef.current?.focus({ preventScroll: !narrow });
    if (narrow) panelRef.current?.scrollIntoView({ block: 'nearest' });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); unpin(true); } };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t || panelRef.current?.contains(t) || t.closest?.('[data-country], [data-map-controls]')) return;
      unpin(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick, true);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('click', onClick, true); };
  }, [pinnedName, narrow, unpin]);

  // The map data is fetched once here and the parsed topology handed to <Geographies> (given the URL it fetched it a
  // second time). Kept per page load, so a second map (tool pages) does not fetch it again either.
  const [topo, setTopo] = useState<object | null>(topology);
  useEffect(() => {
    if (topo) return;
    let cancelled = false;
    topologyRequest ??= fetch(GEO_URL).then((r) => {
      if (!r.ok) throw new Error('bad response');
      return r.json() as Promise<object>;
    });
    topologyRequest
      .then((t) => { topology = t; if (!cancelled) setTopo(t); })
      .catch(() => { topologyRequest = null; if (!cancelled) setLoadError(true); });
    return () => {
      cancelled = true;
    };
  }, [topo]);

  const zoomBy = useCallback((factor: number) => {
    setPosition((pos) => ({ ...pos, zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pos.zoom * factor)) }));
  }, []);

  const resetView = useCallback(() => {
    setPosition({ coordinates: DEFAULT_CENTER, zoom: DEFAULT_ZOOM });
  }, []);

  if (loadError) {
    return (
      <div className="flex aspect-[800/420] items-center justify-center text-sm text-ink-500">
        Unable to load world map data (offline?).
      </div>
    );
  }

  return (
    <div className="relative">
    <div ref={wrapperRef} className="dot-grid relative overflow-hidden border-y border-ink-800">
      {/* Zoom controls */}
      <div data-noexport data-map-controls className="absolute right-3 top-3 z-10 flex flex-col overflow-hidden rounded-full border border-ink-700 bg-ink-950/90">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => zoomBy(1.5)}
          className="flex h-8 w-8 items-center justify-center text-ink-300 transition-colors hover:bg-ink-800 hover:text-ink-50"
        >
          <ZoomIn size={16} strokeWidth={1.75} />
        </button>
        <div className="h-px w-full bg-ink-700" />
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => zoomBy(1 / 1.5)}
          className="flex h-8 w-8 items-center justify-center text-ink-300 transition-colors hover:bg-ink-800 hover:text-ink-50"
        >
          <ZoomOut size={16} strokeWidth={1.75} />
        </button>
        <div className="h-px w-full bg-ink-700" />
        <button
          type="button"
          aria-label="Reset view"
          onClick={resetView}
          className="flex h-8 w-8 items-center justify-center text-ink-300 transition-colors hover:bg-ink-800 hover:text-ink-50"
        >
          <Maximize2 size={14} strokeWidth={1.75} />
        </button>
      </div>

      <p data-noexport className="pointer-events-none absolute left-3 top-3 z-10 bg-ink-950 px-2 py-1 text-[11px] text-ink-300">
        Pinch or scroll to zoom
      </p>

      <ComposableMap
        width={800}
        height={420}
        projectionConfig={{ scale: 150, center: [0, 8] }}
        style={{ width: '100%', height: 'auto', cursor: 'grab', display: 'block' }}
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse' || !tooltip || !wrapperRef.current) return;
          const rect = wrapperRef.current.getBoundingClientRect();
          setTooltip((t) => (t ? { ...t, x: e.clientX - rect.left, y: e.clientY - rect.top } : t));
        }}
      >
        {MAP_NO_DATA_HATCH && (
          <defs>
            <pattern id={hatchId} patternUnits="userSpaceOnUse" width={5 * px} height={5 * px} patternTransform="rotate(45)">
              <rect width={5 * px} height={5 * px} fill={MAP_NO_DATA} />
              <rect width={1.25 * px} height={5 * px} fill={MAP_NO_DATA_HATCH} />
            </pattern>
          </defs>
        )}
        <ZoomableGroup
          center={position.coordinates}
          zoom={position.zoom}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          onMoveEnd={(pos) =>
            setPosition({
              coordinates: pos.coordinates ?? DEFAULT_CENTER,
              zoom: pos.zoom ?? DEFAULT_ZOOM,
            })
          }
        >
          {/* Sphere + Graticule must be inside the same ZoomableGroup as the
              country geometry. They were previously siblings of
              ZoomableGroup (outside the pan/zoom transform), so the globe
              outline and grid lines stayed visually fixed while the actual
              country shapes panned/zoomed underneath them -- the graticule
              cells and country borders would drift apart and misalign as
              soon as the user interacted with the map. Rendering them here,
              inside the transformed group, keeps the "raster" (graticule +
              sphere) and the vector country data moving together as one
              consistent coordinate space at every zoom/pan state. */}
          <Sphere id="sphere-outline" fill="transparent" stroke={MAP_SPHERE} strokeWidth={0.6 / position.zoom} />
          <Graticule stroke={MAP_GRATICULE} strokeWidth={0.4 / position.zoom} />
          {/* A TopoJSON object works like its URL (the library converts it); its types only list GeoJSON. */}
          {topo && <Geographies geography={topo as never}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const name = (geo.properties as GeoProperties).name;
                const value = valueByCountry.get(name) ?? 0;
                const isHovered = hoveredKey === geo.rsmKey || pinned?.name === name;
                const marked = selected?.includes(name) || (fillOf && isHovered) || pinned?.name === name;
                const focusable = value > 0;
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    data-country={name}
                    // Countries with data are buttons in the tab order: Enter or Space pins their panel.
                    tabIndex={focusable ? 0 : undefined}
                    role={focusable ? 'button' : undefined}
                    aria-label={focusable ? `${name}: ${value.toLocaleString('en')} ${unit}` : undefined}
                    aria-expanded={focusable ? pinned?.name === name : undefined}
                    onFocus={() => setHoveredKey(geo.rsmKey)}
                    onBlur={() => setHoveredKey(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pin(e.currentTarget, name, value); }
                    }}
                    // Hover (mouse only: a tap must not leave a hover box behind) shows the quick box.
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'mouse') return;
                      setHoveredKey(geo.rsmKey);
                      onHover?.(name);
                      if (pinned?.name !== name) show(e, name, value);
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType !== 'mouse') return;
                      setHoveredKey(null);
                      onHover?.(null);
                      setTooltip(null);
                    }}
                    // A click or tap pins the country's panel; it never filters.
                    onClick={(e) => pin(e.currentTarget, name, value)}
                    // With its own fills (coverage levels) a hovered or selected country keeps its fill and gets an outline.
                    fill={fillOf ? fillOf(name) : isHovered ? MAP_HOVER : bucketIndexFor(value, maxValue) < 0 ? noDataFill : mapColorFor(value, maxValue)}
                    stroke={marked ? MAP_HOVER : MAP_BORDER}
                    strokeWidth={(marked ? 1.6 : 0.5) / position.zoom}
                    style={{ outline: 'none', cursor: 'pointer' }}
                  />
                );
              })
            }
          </Geographies>}
        </ZoomableGroup>
      </ComposableMap>

    </div>
      {tooltip && !narrow && (
        <div data-noexport
          className={`pointer-events-none absolute z-20 w-max max-w-64 -translate-x-1/2 ${tooltip.y < 200 ? 'translate-y-4' : '-translate-y-[calc(100%+12px)]'} popover bg-ink-950/95 px-3 py-2 text-xs`}
          // Kept inside the map's width, so the box is never cut off at an edge.
          style={{ left: Math.min(Math.max(tooltip.x, 136), mapW - 136), top: tooltip.y }}
        >
          <p className="font-semibold text-ink-50">{tooltip.name}</p>
          <p className="text-brand-300">{valueText ? valueText(tooltip.name, tooltip.value) : <>{tooltip.value.toLocaleString('en')} {unit}</>}</p>
          {(detailsAlways || tooltip.value > 0) && details?.(tooltip.name)}
        </div>
      )}
      {pinned && (
        // Phones: under the map, full width. Wider maps: over the map on the side away from the country.
        <div ref={panelRef} data-noexport role="dialog" aria-label={pinned.name} tabIndex={-1}
          className={narrow
            ? 'mt-2 flex max-h-[70vh] flex-col border border-ink-700 bg-ink-950 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ink-500'
            : `popover absolute top-3 z-30 flex w-[320px] flex-col bg-ink-950 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ink-500 ${pinned.x < mapW / 2 ? 'right-14' : 'left-3'}`}
          // As tall as the map at most (its aspect is 800 × 420).
          style={narrow ? undefined : { maxHeight: Math.max(220, (mapW * 420) / 800 - 24) }}>
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-ink-800 py-2 pl-3 pr-1">
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-semibold text-ink-50">{pinned.name}</p>
              <p className="text-brand-300">{valueText ? valueText(pinned.name, pinned.value) : <>{pinned.value.toLocaleString('en')} {unit}</>}</p>
            </div>
            <button type="button" onClick={() => unpin(true)} aria-label={`Close ${pinned.name}`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-400 hover:bg-ink-800 hover:text-ink-100">
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
            {(panel ?? details)?.(pinned.name, pinned.value)}
          </div>
        </div>
      )}
    </div>
  );
}
