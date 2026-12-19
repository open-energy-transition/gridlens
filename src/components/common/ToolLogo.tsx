import { isOpenSource, logoOf } from '../../lib/tools';
import { slug } from '../../lib/router';
import { OPEN_SOURCE, PROPRIETARY } from '../../lib/colors';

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
    <span className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[22%] bg-ink-50" style={{ width: size, height: size }} aria-hidden="true">
      <img src={src} alt="" className="h-full w-full object-contain" loading="lazy" />
    </span>
  );
}
