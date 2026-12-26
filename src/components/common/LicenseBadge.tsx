import { isOpenSource } from '../../lib/tools';
import { OPEN_SOURCE, PROPRIETARY, swatch } from '../../lib/colors';

/** Small mark for a tool's licence: a dot in the licence colour (OET Red for open source, OET Deep Black for proprietary) and its name. */
export default function LicenseBadge({ tool }: { tool: string }) {
  const open = isOpenSource(tool);
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-ink-200" title={open ? 'Open-source software' : 'Proprietary (commercial licence)'}>
      <span className="h-2 w-2 rounded-full" style={swatch(open ? OPEN_SOURCE : PROPRIETARY)} aria-hidden="true" />
      {open ? 'Open source' : 'Proprietary'}
    </span>
  );
}
