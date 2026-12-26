import { useMemo } from 'react';
import BrushDots from '../components/common/BrushDots';
import { useChart } from '../lib/chartFilters';
import { periodLabel } from '../lib/filters';
import { projectHref } from '../lib/router';
import { useUrlState } from '../lib/urlState';
import DataTable from '../components/table/DataTable';
import ChartCard from '../components/chart/ChartCard';
import ProjectFocus from '../components/common/ProjectFocus';

const NO_FILTERS: never[] = [];

/**
 * Every project with its organizations and sources, filterable and downloadable. A link from a chart
 * (`?focus=<project id>`) shows that one project with its sources instead, whatever the shared filters are.
 */
export default function Projects() {
  const { records, catalogue, filters } = useChart('projects');
  const [focus, setFocus] = useUrlState('focus', '');
  const focused = useMemo(() => (focus ? catalogue.filter((r) => r.project_id === focus) : []), [catalogue, focus]);
  return (
    <div className="pt-10 md:pt-14">
      <h1 className="font-display text-5xl text-ink-50">Projects &amp; data</h1>
      <BrushDots wide className="mt-4" />
      <p className="mt-4 max-w-2xl text-lg text-ink-300">
        Every project with its organizations, countries and sources. Filter, sort and download what you see as CSV; the data is
        free to reuse with attribution.
      </p>
      <div className="mt-8">
        {focused.length ? (
          <ChartCard
            id="projects"
            as="h2"
            fields={NO_FILTERS}
            link={projectHref(focus)}
            projects={focused}
            title={`1 of ${catalogue.length.toLocaleString('en')} projects`}
          >
            <div className="flex flex-col gap-8">
              <ProjectFocus project={focused[0]} onClose={() => setFocus('')} />
              <DataTable records={focused} />
            </div>
          </ChartCard>
        ) : (
          <ChartCard
            id="projects"
            as="h2"
            years
            title={`${records.length.toLocaleString('en')} project${records.length === 1 ? '' : 's'} · ${periodLabel(filters.period)}`}
          >
            <DataTable records={records} />
          </ChartCard>
        )}
      </div>
    </div>
  );
}
