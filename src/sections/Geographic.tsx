import { useMemo } from 'react';
import { slug } from '../lib/router';
import Link from '../components/common/Link';
import { ArrowRight } from 'lucide-react';
import { filtersToSearch } from '../lib/filterParams';
import { OPEN_SOURCE, PROPRIETARY, swatch } from '../lib/colors';
import type { Filters } from '../types';
import { safe } from '../lib/filters';
import { fromAtlasName, toAtlasName } from '../lib/countryAliases';
import { countryCoverage, decisionMakers, LEVEL_INFO, LEVEL_MAP_FILL, LEVELS, nextStep, toolCoverages, type Level } from '../lib/coverage';
import CoverageBadge, { CoverageDetail, LevelDot } from '../components/common/CoverageBadge';
import WorldMap from '../components/charts/WorldMap';
import MapLegend from '../components/charts/MapLegend';
import Segmented from '../components/chart/Segmented';
import ChartCard from '../components/chart/ChartCard';
import { useChart } from '../lib/chartFilters';
import { toggleValue, valuesOf } from '../lib/multi';
import { isOpenSource } from '../lib/tools';
import ToolLogo from '../components/common/ToolLogo';
import { useUrlState } from '../lib/urlState';

type Metric = 'records' | 'tools' | 'coverage';

/** Map fill per coverage level (solid metal tints, lighter = more coverage): Bronze stays faint so the checked countries stand out. */
const coverageFill = (level: Level) => LEVEL_MAP_FILL[level];

function CoverageLegend() {
  return (
    <div className="flex w-full shrink-0 flex-col gap-2 pt-3 lg:w-36 lg:pt-0">
      <p className="text-xs text-ink-300">Coverage</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col">
        {[...LEVELS].reverse().map((l) => (
          <Link key={l} href="/about#coverage" className="flex items-center gap-2 text-[11px] text-ink-400 hover:text-ink-100">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: coverageFill(l) }} />{LEVEL_INFO[l].label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Tools used in a country, most projects first: the map tooltip (as on EarthPV). */
export function ToolList({ tools }: { tools?: Map<string, number> }) {
  if (!tools?.size) return null;
  const list = [...tools].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return (
    <ul className="mt-2 space-y-1 border-t border-ink-800 pt-2">
      {list.slice(0, 8).map(([t, n]) => (
        <li key={t} className="flex items-center gap-2 text-ink-200">
          <ToolLogo name={t} size={16} />
          <span className={`min-w-0 flex-1 truncate ${isOpenSource(t) ? 'text-oss-500' : ''}`}>{t}</span>
          <span className="tabular text-ink-500">{n}</span>
        </li>
      ))}
      {list.length > 8 && <li className="text-ink-500">+{list.length - 8} more {list.length - 8 === 1 ? 'tool' : 'tools'}</li>}
    </ul>
  );
}

/**
 * Every tool used in a country, most projects first, for the pinned country panel: licence dot, logo, the tool's
 * coverage ring and its projects; each row opens the tool page filtered to the country.
 */
function CountryTools({ country, tools, filters, levels }: {
  country: string;
  tools?: Map<string, number>;
  filters: Filters;
  levels: Map<string, Level>;
}) {
  const list = [...(tools ?? [])].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const query = filtersToSearch({ ...filters, country });
  return (
    <>
      {list.length > 0 && (
        <>
          <p className="mt-3 flex justify-between text-[11px] text-ink-500" aria-hidden="true"><span>{list.length} {list.length === 1 ? 'tool' : 'tools'}</span><span>Projects</span></p>
          <ul className="mt-1">
            {list.map(([t, n]) => {
              const level = levels.get(t);
              return (
                <li key={t} className="border-b border-ink-800/70 last:border-0">
                  <Link href={`/tools/${slug(t)}${query}`} title={`${t} in ${country}: ${n} ${n === 1 ? 'project' : 'projects'}`}
                    className="-mx-1.5 flex min-h-10 items-center gap-2 rounded-md px-1.5 text-ink-200 hover:bg-ink-800/60 hover:text-ink-50">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={swatch(isOpenSource(t) ? OPEN_SOURCE : PROPRIETARY)}
                      title={isOpenSource(t) ? 'Open source' : 'Proprietary'} />
                    <ToolLogo name={t} size={16} />
                    <span className="min-w-0 flex-1 truncate text-[13px]">{t}</span>
                    {level && <span title={`${LEVEL_INFO[level].label} coverage for ${t}`} className="text-[13px]"><LevelDot level={level} /></span>}
                    <span className="tabular w-8 shrink-0 text-right text-[13px] text-ink-100">{n.toLocaleString('en')}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <Link href={`/projects${query}`} className="mt-3 flex min-h-10 items-center gap-1.5 text-[13px] text-ink-50 underline decoration-ink-500 underline-offset-4 hover:decoration-brand-500">
        See all projects in {country}<ArrowRight size={14} className="shrink-0 text-ink-400" />
      </Link>
    </>
  );
}

/** Where the tools are used. Hover or tap a country for its tools; a country in the list below filters every chart to it. */
export default function Geographic() {
  // The map keeps every country visible so another one can be picked; the country filter only marks it.
  const { records, filters, setFilters, catalogue } = useChart('map', ['country']);
  const [metricParam, setMetric] = useUrlState('map_show', 'records');
  const metric = metricParam as Metric;

  const { valueByCountry, mapValueByAtlasName, maxValue, rows, multiCountryCount, globalCount, atlasTools } = useMemo(() => {
    const recordCounts = new Map<string, number>();
    const toolSets = new Map<string, Set<string>>();
    const atlasRecordCounts = new Map<string, number>();
    const atlasToolSets = new Map<string, Set<string>>();
    const atlasTools = new Map<string, Map<string, number>>();
    let mcCount = 0;
    let gCount = 0;
    for (const r of records) {
      const country = safe(r.country_label);
      if (!country || r.geo_scope !== 'national') continue;
      recordCounts.set(country, (recordCounts.get(country) ?? 0) + 1);
      const tool = safe(r.tool_name);
      if (tool) {
        if (!toolSets.has(country)) toolSets.set(country, new Set());
        toolSets.get(country)!.add(tool);
      }

      const atlasName = toAtlasName(country);
      if (tool) {
        if (!atlasTools.has(atlasName)) atlasTools.set(atlasName, new Map());
        const m = atlasTools.get(atlasName)!;
        m.set(tool, (m.get(tool) ?? 0) + 1);
      }
      atlasRecordCounts.set(atlasName, (atlasRecordCounts.get(atlasName) ?? 0) + 1);
      if (tool) {
        if (!atlasToolSets.has(atlasName)) atlasToolSets.set(atlasName, new Set());
        atlasToolSets.get(atlasName)!.add(tool);
      }
    }
    const source = metric === 'records' ? recordCounts : new Map(Array.from(toolSets, ([k, v]) => [k, v.size]));
    const atlasSource =
      metric === 'records' ? atlasRecordCounts : new Map(Array.from(atlasToolSets, ([k, v]) => [k, v.size]));
    let max = 0;
    for (const v of atlasSource.values()) max = Math.max(max, v);
    const rowList = Array.from(source.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    for (const r of records) {
      if (r.geo_scope === 'multi_country') mcCount += 1;
      else if (r.geo_scope === 'global') gCount += 1;
    }

    return { valueByCountry: source, mapValueByAtlasName: atlasSource, maxValue: max, rows: rowList, multiCountryCount: mcCount, globalCount: gCount, atlasTools };
  }, [records, metric]);

  const levels = useMemo(() => new Map(toolCoverages(catalogue).map((t) => [t.name, t.level])), [catalogue]);
  const panel = (n: string) => <CountryTools country={fromAtlasName(n)} tools={atlasTools.get(n)} filters={filters} levels={levels} />;
  const unplaced = records.filter((r) => !r.countries.length && r.geo_scope !== 'global').length;
  const pick = (country: string) => setFilters({ ...filters, country: toggleValue(filters.country, country) });

  return (
    <ChartCard
      id="map"
      data={() => [...valueByCountry].sort((a, b) => b[1] - a[1]).map(([country, n]) => ({ country, [metric === 'records' ? 'projects' : 'distinct_tools']: n }))}
      years
      title="Where the tools are used"
      description="Regional and global studies are listed below the map."
      actions={
        <Segmented
          label="Metric"
          value={metric}
          onChange={(v) => setMetric(v as Metric)}
          options={[{ id: 'records', label: 'Projects' }, { id: 'tools', label: 'Distinct tools' }, { id: 'coverage', label: 'Coverage' }]}
        />
      }
    >
      <div className="flex flex-col lg:flex-row lg:gap-4">
        <div className="min-w-0 flex-1">
          {metric === 'coverage' ? (
            <WorldMap valueByCountry={mapValueByAtlasName} maxValue={maxValue} selected={valuesOf(filters.country).map(toAtlasName)}
              fillOf={(n) => coverageFill(countryCoverage(fromAtlasName(n)).level)}
              valueText={(_, v) => <span className="text-ink-100">{v.toLocaleString('en')} projects</span>} detailsAlways
              details={(n) => {
                const country = fromAtlasName(n);
                const c = countryCoverage(country);
                return <div className="mt-2 border-t border-ink-800 pt-2"><CoverageDetail what="country" coverage={c} decision={decisionMakers(country, catalogue)} next={nextStep('country', country, c, catalogue)} /></div>;
              }}
              panel={(n) => {
                const country = fromAtlasName(n);
                const c = countryCoverage(country);
                return <><div className="pt-2"><CoverageDetail what="country" coverage={c} decision={decisionMakers(country, catalogue)} next={nextStep('country', country, c, catalogue)} /></div>{panel(n)}</>;
              }} />
          ) : (
            <WorldMap valueByCountry={mapValueByAtlasName} maxValue={maxValue} unit={metric === 'records' ? 'projects' : 'tools'}
              details={(n) => <><p className="mt-1"><CoverageBadge what="country" coverage={countryCoverage(fromAtlasName(n))} /></p><ToolList tools={atlasTools.get(n)} /></>}
              panel={(n) => <><p className="pt-2"><CoverageBadge what="country" coverage={countryCoverage(fromAtlasName(n))} /></p>{panel(n)}</>}
              selected={valuesOf(filters.country).map(toAtlasName)} />
          )}
        </div>
        {metric === 'coverage' ? <CoverageLegend /> : <MapLegend maxValue={maxValue} unitLabel={metric === 'records' ? 'Projects' : 'Tools'} />}
      </div>
      {multiCountryCount + globalCount + unplaced > 0 && (
        <p className="mt-3 text-xs text-ink-500">
          Plus {multiCountryCount} multi-country and {globalCount} global projects{unplaced > 0 && <>, and {unplaced} whose sources name no country</>}.
        </p>
      )}
      <h3 className="font-display mb-2 mt-8 text-xl text-ink-50">Top countries</h3>
      <ol className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row, i) => (
          <li key={row.name} className="border-b border-ink-800/70">
            <button type="button" onClick={() => pick(row.name)} title={`Filter every chart to ${row.name}`}
              className={`-mx-2 flex w-[calc(100%+1rem)] items-baseline justify-between gap-3 rounded-md px-2 py-2 text-left text-sm transition-colors hover:bg-ink-800/50 ${valuesOf(filters.country).includes(row.name) ? 'text-ink-50' : ''}`}>
              <span className="flex min-w-0 gap-3"><span className="tabular w-5 shrink-0 text-xs text-ink-500">{i + 1}</span><span className="truncate text-ink-200">{row.name}</span></span>
              <span className="tabular text-ink-300">{row.count}</span>
            </button>
          </li>
        ))}
      </ol>
    </ChartCard>
  );
}