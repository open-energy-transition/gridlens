import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ComposableMap, Geographies, Geography, ZoomableGroup, Sphere, Graticule } from 'react-simple-maps';
import { mapColorFor, MAP_BORDER, MAP_GRATICULE, MAP_HOVER, MAP_SPHERE } from '../../lib/colors';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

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
}

export default function WorldMap({ valueByCountry, maxValue, onHover, unit = 'projects', details, selected, fillOf, valueText, detailsAlways }: WorldMapProps) {
  const [loadError, setLoadError] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [position, setPosition] = useState<{ coordinates: [number, number]; zoom: number }>({
    coordinates: DEFAULT_CENTER,
    zoom: DEFAULT_ZOOM,
  });
  const [tooltip, setTooltip] = useState<{ x: number; y: number; name: string; value: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  // On a narrow map (phones) the country box sits under the map, full width, instead of floating over it
  // where it would be cut off at the edges.
  const narrow = (wrapperRef.current?.clientWidth ?? 800) < 560;
  const show = (e: { clientX: number; clientY: number }, name: string, value: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (rect) setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, name, value });
  };

  useEffect(() => {
    let cancelled = false;
    fetch(GEO_URL)
      .then((r) => {
        if (!r.ok) throw new Error('bad response');
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
    <div ref={wrapperRef} className="dot-grid relative overflow-hidden border-y border-ink-800"
      onClick={(e) => { if (!(e.target as Element).closest('[data-country]')) setTooltip(null); }}>
      {/* Zoom controls */}
      <div data-noexport className="absolute right-3 top-3 z-10 flex flex-col overflow-hidden rounded-full border border-ink-700 bg-ink-950/90">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => zoomBy(1.5)}
          className="flex h-8 w-8 items-center justify-center text-ink-300 transition-colors hover:bg-ink-800 hover:text-brand-300"
        >
          <ZoomIn size={16} strokeWidth={1.75} />
        </button>
        <div className="h-px w-full bg-ink-700" />
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => zoomBy(1 / 1.5)}
          className="flex h-8 w-8 items-center justify-center text-ink-300 transition-colors hover:bg-ink-800 hover:text-brand-300"
        >
          <ZoomOut size={16} strokeWidth={1.75} />
        </button>
        <div className="h-px w-full bg-ink-700" />
        <button
          type="button"
          aria-label="Reset view"
          onClick={resetView}
          className="flex h-8 w-8 items-center justify-center text-ink-300 transition-colors hover:bg-ink-800 hover:text-brand-300"
        >
          <Maximize2 size={14} strokeWidth={1.75} />
        </button>
      </div>

      <p data-noexport className="pointer-events-none absolute left-3 top-3 z-10 bg-ink-950/80 px-2 py-1 text-[11px] text-ink-400">
        Pinch or scroll to zoom
      </p>

      <ComposableMap
        width={800}
        height={420}
        projectionConfig={{ scale: 150, center: [0, 8] }}
        style={{ width: '100%', height: 'auto', cursor: 'grab', display: 'block' }}
        onMouseMove={(e) => {
          if (!tooltip || !wrapperRef.current) return;
          const rect = wrapperRef.current.getBoundingClientRect();
          setTooltip((t) => (t ? { ...t, x: e.clientX - rect.left, y: e.clientY - rect.top } : t));
        }}
      >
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
          <Geographies geography={GEO_URL}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const name = (geo.properties as GeoProperties).name;
                const value = valueByCountry.get(name) ?? 0;
                const isHovered = hoveredKey === geo.rsmKey;
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    data-country={name}
                    onMouseEnter={(e) => {
                      setHoveredKey(geo.rsmKey);
                      onHover?.(name);
                      show(e, name, value);
                    }}
                    onMouseLeave={() => {
                      setHoveredKey(null);
                      onHover?.(null);
                      setTooltip(null);
                    }}
                    // A tap (touch has no hover) opens the country's box; it never filters.
                    onClick={(e) => { setHoveredKey(geo.rsmKey); show(e, name, value); }}
                    // With its own fills (coverage levels) a hovered or selected country keeps its fill and gets an outline.
                    fill={fillOf ? fillOf(name) : isHovered ? MAP_HOVER : mapColorFor(value, maxValue)}
                    stroke={selected?.includes(name) || (fillOf && isHovered) ? MAP_HOVER : MAP_BORDER}
                    strokeWidth={(selected?.includes(name) || (fillOf && isHovered) ? 1.6 : 0.5) / position.zoom}
                    style={{ outline: 'none', cursor: 'pointer' }}
                  />
                );
              })
            }
          </Geographies>
        </ZoomableGroup>
      </ComposableMap>

    </div>
      {tooltip && (narrow ? (
        <div data-noexport className="mt-2 flex items-start justify-between gap-3 border border-ink-700 bg-ink-950/95 px-3 py-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-ink-50">{tooltip.name}</p>
            <p className="text-brand-300">{valueText ? valueText(tooltip.name, tooltip.value) : <>{tooltip.value.toLocaleString()} {unit}</>}</p>
            {(detailsAlways || tooltip.value > 0) && details?.(tooltip.name)}
          </div>
          <button type="button" onClick={() => { setTooltip(null); setHoveredKey(null); }} aria-label="Close"
            className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center text-ink-400 hover:text-ink-100">×</button>
        </div>
      ) : (
        <div
          className={`pointer-events-none absolute z-20 w-max max-w-64 -translate-x-1/2 ${tooltip.y < 200 ? 'translate-y-4' : '-translate-y-[calc(100%+12px)]'} border border-ink-700 bg-ink-950/95 px-3 py-2 text-xs shadow-2xl`}
          // Kept inside the map's width, so the box is never cut off at an edge.
          style={{ left: Math.min(Math.max(tooltip.x, 136), (wrapperRef.current?.clientWidth ?? 800) - 136), top: tooltip.y }}
        >
          <p className="font-semibold text-ink-50">{tooltip.name}</p>
          <p className="text-brand-300">{valueText ? valueText(tooltip.name, tooltip.value) : <>{tooltip.value.toLocaleString()} {unit}</>}</p>
          {(detailsAlways || tooltip.value > 0) && details?.(tooltip.name)}
        </div>
      ))}
    </div>
  );
}
