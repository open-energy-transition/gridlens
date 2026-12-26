import { useMemo } from 'react';
import { adoptionBySector, adoptionByTool } from '../../lib/filters';
import { useChart } from '../../lib/chartFilters';
import { SECTORS } from '../../lib/orgTypes';
import { isOpenSource } from '../../lib/tools';
import { CHART_TICK, OPEN_SOURCE, PROPRIETARY, academiaTint, swatch } from '../../lib/colors';
import { slug } from '../../lib/router';
import HorizontalBarChart from '../charts/HorizontalBarChart';
import { publishRankPitch } from '../../lib/rankPitch';
import ChartCard from '../chart/ChartCard';
import Segmented from '../chart/Segmented';
import EmptyState from './EmptyState';
import ToolLogo from './ToolLogo';

export function LicenceLegend() {
  return (
    <div className="flex gap-4 text-xs text-ink-400">
      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={swatch(OPEN_SOURCE)} />Open source</span>
      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={swatch(PROPRIETARY)} />Proprietary</span>
    </div>
  );
}

/** Each row's licence colour per sector: full colour for industry & government, a solid lighter tint of it for academia & research. */
const SECTOR_SHADES = [
  { id: 'industry', label: 'Industry & government', faded: false },
  { id: 'academia', label: 'Academia & research', faded: true },
] as const;

/** On phones the rows have no room for the arrow labels, so the two kinds of dot get a small key instead. */
function SectorKey() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-400 sm:hidden">
      {SECTOR_SHADES.map((s) => (
        <span key={s.id} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: s.faded ? academiaTint(CHART_TICK) : CHART_TICK }} />{s.label}
        </span>
      ))}
    </div>
  );
}

/** Tools ranked by how many organizations use them; sector and licence are quick switches for this chart's filters. */
export default function AdoptionRanking() {
  const { filters, setFilters, records } = useChart('adoption');
  const data = useMemo(() => adoptionByTool(records, filters.sector), [records, filters.sector]);
  // With every sector shown, each row is split into industry and academia.
  const split = useMemo(() => (filters.sector === 'All' ? adoptionBySector(records) : null), [records, filters.sector]);
  return (
    <ChartCard
      id="adoption"
      data={() => data.map((d) => ({ tool: d.name, licence: isOpenSource(d.name) ? 'open source' : 'proprietary', organizations: d.count, ...(split?.get(d.name) ?? {}) }))}
      years
      title="Most adopted tools"
      description="Organizations per tool, each counted once."
      actions={
        <>
          <Segmented label="Sector" value={filters.sector} onChange={(v) => setFilters({ ...filters, sector: v })}
            options={[{ id: 'All', label: 'All' }, ...SECTORS.map((s) => ({ id: s.id, label: s.id === 'industry' ? 'Industry' : 'Academia' }))]} />
          <Segmented label="Licence" value={filters.license} onChange={(v) => setFilters({ ...filters, license: v })}
            options={[{ id: 'All', label: 'All' }, { id: 'open_source', label: 'Open' }, { id: 'proprietary', label: 'Proprietary' }]} />
        </>
      }
    >
      <div className="mb-4 flex flex-wrap gap-x-8 gap-y-2"><LicenceLegend />{split && <SectorKey />}</div>
      {data.length === 0 ? (
        <EmptyState />
      ) : (
        <HorizontalBarChart ranked onPitch={publishRankPitch} data={data} label="Tool" unit="organizations using it" one="organization" icon={(n) => <ToolLogo name={n} size={20} />} hrefOf={(n) => `/tools/${slug(n)}`}
          colorOf={(n) => (isOpenSource(n) ? OPEN_SOURCE : PROPRIETARY)}
          segmentsOf={split ? (n) => {
            const base = isOpenSource(n) ? OPEN_SOURCE : PROPRIETARY;
            const c = split.get(n) ?? { industry: 0, academia: 0 };
            return SECTOR_SHADES.map((s) => ({ label: s.label, count: c[s.id], color: base, faded: s.faded }));
          } : undefined}
          caption={split ? { start: 'Industry & government', end: 'Academia & research' } : undefined} />
      )}
    </ChartCard>
  );
}