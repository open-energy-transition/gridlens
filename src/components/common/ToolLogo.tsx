import { isOpenSource, logoOf } from '../../lib/tools';
import { slug } from '../../lib/router';
import { OPEN_SOURCE, PROPRIETARY } from '../../lib/colors';

/**
 * Logos that read on the dark card by themselves (own dark background, or a light/colour mark on transparency): they
 * get a card-coloured tile with a hairline instead of the white one, which was the brightest object on the page.
 */
const ON_DARK = new Set(['plexos', 'pscad', 'sddp', 'servm', 'powerfactory']);

/** A tool's logo on a light tile (vendor marks are often dark), or a dot in its licence colour when we have no logo. */
export default function ToolLogo({ name, size = 28 }: { name: string; size?: number }) {
  const src = logoOf(slug(name));
  if (!src) {
    return (
      <span className="inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} aria-hidden="true">
        <span className="rounded-full" style={{ width: size * 0.62, height: size * 0.62, background: isOpenSource(name) ? OPEN_SOURCE : PROPRIETARY }} />
      </span>
    );
  }
  return (
    <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[22%] ring-1 ring-ink-700 ${ON_DARK.has(slug(name)) ? 'bg-[#1c1c1c]' : 'bg-white'}`} style={{ width: size, height: size }} aria-hidden="true">
      <img src={src} alt="" className="h-full w-full object-contain" loading="lazy" />
    </span>
  );
}
