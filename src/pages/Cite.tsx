import { useState } from 'react';
import { Check, Copy, Download, Mail } from 'lucide-react';
import BrushDots from '../components/common/BrushDots';
import AboutTabs from './AboutTabs';
import Link from '../components/common/Link';

const B = '/brand/';
const a = 'text-ink-50 underline decoration-ink-500 underline-offset-2 hover:decoration-brand-500';

/** Logo files; each has a light and a dark version, as SVG and PNG (public/brand). */
const LOGOS = [
  { id: 'lockup', name: 'Lockup', note: 'Main version: icon and wordmark side by side', wide: true },
  { id: 'icon', name: 'Icon', note: 'App icon, avatar, favicon', wide: false },
  { id: 'symbol', name: 'Symbol', note: 'The mark without its tile', wide: false },
  { id: 'wordmark', name: 'Wordmark', note: 'Where the icon is already shown', wide: true },
];

/** The site is dark: its own colours first; the light set is for print and light layouts. */
const COLOURS = [
  { group: 'Brand', items: [
    { name: 'OET Red', hex: '#E31937', role: 'Logo, UI accent; open source on light' },
    { name: 'Data Red', hex: '#FF3350', role: 'For data on dark: open-source dots, bars, lines, big figures (4.7:1 on Card)' },
    { name: 'Amber', hex: '#F2A900', role: 'Proprietary tools' },
    { name: 'Light Red', hex: '#FF5A6E', role: 'Red text and links on dark (6.1:1 on Night)' },
    { name: 'OET Deep Red', hex: '#7F1A3F', role: 'Map scale end on light, dark accents' },
  ] },
  { group: 'Site colours (dark)', items: [
    { name: 'Night', hex: '#141414', role: 'Page background, logo ground' },
    { name: 'Card', hex: '#1C1C1C', role: 'Panels and charts' },
    { name: 'Hairline', hex: '#2A2A2A', role: 'Borders, dividers' },
    { name: 'Text', hex: '#FAFAF9', role: 'Headings and text (17.6:1 on Night)' },
    { name: 'Text grey', hex: '#A8A8A6', role: 'Secondary text (7.7:1 on Night)' },
    { name: 'Muted grey', hex: '#6B6B6B', role: 'Decoration only, not for text' },
  ] },
  { group: 'For light backgrounds', items: [
    { name: 'Paper', hex: '#F2F1EF', role: 'Light page, print' },
    { name: 'White', hex: '#FFFFFF', role: 'Light panels' },
    { name: 'Light hairline', hex: '#DCDBDB', role: 'Borders on light' },
    { name: 'Deep Black', hex: '#1C1C1C', role: 'Text on light' },
    { name: 'Dark text grey', hex: '#6B6B6B', role: 'Secondary text (4.7:1 on Paper)' },
  ] },
];

const FONTS = [
  { name: 'Newsreader', use: 'Headings and the wordmark (weight 400–520, optical size on)', sample: 'Grid models in public evidence', cls: 'font-display text-3xl', href: 'https://fonts.google.com/specimen/Newsreader' },
  { name: 'Plus Jakarta Sans', use: 'Body text, labels, buttons', sample: 'Who uses which tool, and for which decisions', cls: 'font-sans text-xl', href: 'https://fonts.google.com/specimen/Plus+Jakarta+Sans' },
  { name: 'IBM Plex Mono', use: 'Numbers in tables and chart axes', sample: '8,763 projects · 2017–2026', cls: 'font-mono text-xl tabular', href: 'https://fonts.google.com/specimen/IBM+Plex+Mono' },
];

/** OET's logos as published in its brand guideline (handbook): red on light grounds, white on dark ones. */
const OET_LOGOS = [
  { src: 'oet_white.svg', alt: 'Open Energy Transition (short logo, white)', label: 'Short logo · white, for dark grounds', dark: true, full: false },
  { src: 'oet_fullname_white.svg', alt: 'Open Energy Transition (white)', label: 'Full name · white, for dark grounds', dark: true, full: true },
  { src: 'oet_colour.svg', alt: 'Open Energy Transition (short logo, red)', label: 'Short logo · red, for light grounds', dark: false, full: false },
  { src: 'oet_fullname_colour.svg', alt: 'Open Energy Transition (red)', label: 'Full name · red, for light grounds', dark: false, full: true },
];

const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label={label}
      onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }, () => {}); }}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-ink-700 bg-ink-950 px-3 text-xs text-ink-200 transition-colors hover:border-ink-500 hover:text-ink-50">
      {done ? <Check size={14} /> : <Copy size={14} />}{done ? 'Copied' : 'Copy'}
    </button>
  );
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-ink-700 pt-10">
      <h2 className="flex items-center gap-3 font-display text-3xl text-ink-50">
        <span className="h-2.5 w-2.5 rounded-full bg-brand-500" aria-hidden="true" />{title}
      </h2>
      {intro && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-400">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

const fileLink = 'rounded px-1 font-mono text-[11px] font-medium tracking-wide text-ink-50 underline decoration-ink-600 underline-offset-2 hover:decoration-brand-500';

function LogoCard({ id, name, note, wide }: (typeof LOGOS)[number]) {
  const h = wide ? 'h-10 sm:h-11' : 'h-16 sm:h-20';
  return (
    <figure className="flex flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-950">
      {/* The dark version is the site's own and comes first (large); the light one for light backgrounds is a
          smaller strip under it. */}
      <div className={`flex ${wide ? 'h-32' : 'h-40'} items-center justify-center bg-[#141414] px-4 sm:h-48`}><img src={`${B}gridlens-${id}-dark.svg`} alt={`GridLens ${name.toLowerCase()} on dark`} className={`${h} w-auto max-w-full`} /></div>
      <div className="flex h-20 items-center justify-center gap-3 border-t border-ink-700 bg-white px-4">
        <img src={`${B}gridlens-${id}.svg`} alt={`GridLens ${name.toLowerCase()} for light backgrounds`} className={`${wide ? 'h-6' : 'h-10'} w-auto max-w-full`} />
      </div>
      <figcaption className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t border-ink-700 bg-ink-900/60 px-4 py-3">
        <span>
          <span className="block text-sm font-semibold text-ink-50">{name}</span>
          <span className="block text-xs text-ink-500">{note}</span>
        </span>
        <span className="flex flex-col items-end gap-1 text-[11px] text-ink-500">
          <span>Dark <a className={fileLink} href={`${B}gridlens-${id}-dark.svg`} download>SVG</a> <a className={fileLink} href={`${B}gridlens-${id}-dark.png`} download>PNG</a></span>
          <span>For light backgrounds <a className={fileLink} href={`${B}gridlens-${id}.svg`} download>SVG</a> <a className={fileLink} href={`${B}gridlens-${id}.png`} download>PNG</a></span>
        </span>
      </figcaption>
    </figure>
  );
}

/** Concept DOI on Zenodo: always opens the latest release. Title and author as in CITATION.cff and the README. */
const DOI = '10.5281/zenodo.25670123';
const TITLE = 'GridLens: public evidence of the energy system models used for grid decisions';

/** How to cite, then the media kit: logo files, colours, type, usage rules, the share image and the OET credit. */
export default function Cite() {
  const cite = `Open Energy Transition (2026). ${TITLE}. Zenodo. https://doi.org/${DOI} (accessed ${today()}).`;
  const credit = 'Source: GridLens (gridlens.org), Open Energy Transition';
  const bibtex = `@misc{gridlens,\n  title     = {{${TITLE}}},\n  author    = {{Open Energy Transition}},\n  year      = {2026},\n  publisher = {Zenodo},\n  doi       = {${DOI}},\n  url       = {https://doi.org/${DOI}},\n  note      = {Accessed ${today()}}\n}`;
  return (
    <div>
      <AboutTabs current="/about/cite" />
      <h1 className="font-display mt-10 text-5xl text-ink-50">Cite &amp; media</h1>
      <BrushDots wide className="mt-4" />
      <p className="mt-4 max-w-2xl text-lg text-ink-300">How to cite GridLens, and logos, colours and type for writing about it.</p>
      <div className="mt-12 space-y-14">
        <Section id="cite" title="How to cite" intro="The data is free to use under CC BY 4.0 as long as you credit GridLens, in the figure or text itself.">
          <div className="space-y-4">
            {[{ label: 'Citation', text: cite }, { label: 'Credit line for charts', text: credit }, { label: 'BibTeX', text: bibtex }].map((c) => (
              <div key={c.label} className="rounded-xl border border-ink-700 bg-ink-950">
                <div className="flex items-center justify-between gap-3 border-b border-ink-700 px-4 py-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-400">{c.label}</p>
                  <CopyButton text={c.text} label={`Copy ${c.label.toLowerCase()}`} />
                </div>
                <pre className={`overflow-x-auto px-4 py-3 font-mono text-[13px] leading-relaxed text-ink-100 ${c.label === 'BibTeX' ? 'whitespace-pre' : 'whitespace-pre-wrap break-words'}`}>{c.text}</pre>
              </div>
            ))}
            <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-300 marker:text-ink-600">
              <li>The DOI opens the latest release. If your numbers depend on one release, cite that release's own DOI, listed on <a className={a} href={`https://doi.org/${DOI}`} target="_blank" rel="noreferrer">Zenodo</a>.</li>
              <li>For a single chart, add the link from its copy-link button, so readers see the same filters and years.</li>
              <li>Quotes belong to their authors: cite the original source when you use one.</li>
            </ul>
          </div>
        </Section>

        <Section id="logo" title="Logo" intro="The lockup is the main version. The icon is a lens drawn as a ring of growing dots, red for open-source tools and amber for proprietary ones, around one dot in focus. GridLens is dark, so the dark versions come first; each logo also has a version for light backgrounds.">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
            {LOGOS.map((l) => <LogoCard key={l.id} {...l} />)}
          </div>
          <p className="mt-4 text-xs text-ink-500">PNGs have transparent backgrounds (lockup and wordmark 480 px tall, icon and symbol 1024 px). The wordmark is Newsreader set as outlines, so the SVGs need no font.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
            <a href={`${B}gridlens-brand-kit.zip`} download
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink-50 px-5 text-sm font-medium text-ink-950 transition-colors hover:bg-ink-200">
              <Download size={16} />Download all assets (ZIP)
            </a>
            <p className="text-xs text-ink-500">Logos, share image, GitHub social previews, site icons, OET logos and short descriptions (50 and 100 words).</p>
          </div>
        </Section>

        <Section id="colours" title="Colours" intro="Red and amber carry the licence split in every chart. Keep red for open source and amber for proprietary tools when you redraw our figures.">
          <div className="space-y-6">
            {COLOURS.map((g) => (
              <div key={g.group}>
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-400">{g.group}</h3>
                <ul className={`mt-3 grid grid-cols-2 gap-3 ${g.group === 'Brand' ? 'lg:grid-cols-4' : g.items.length === 6 ? 'sm:grid-cols-3 xl:grid-cols-6' : 'sm:grid-cols-3 xl:grid-cols-5'}`}>
                  {g.items.map((c) => (
                    <li key={c.hex} className="overflow-hidden rounded-xl border border-ink-700 bg-ink-950">
                      <div className={`${g.group === 'Brand' ? 'h-24' : 'h-16'} border-b border-ink-700`} style={{ background: c.hex }} />
                      <div className="space-y-0.5 px-3 py-2.5">
                        <p className="text-sm font-semibold text-ink-50">{c.name}</p>
                        <p className="flex items-center justify-between gap-2 font-mono text-xs text-ink-300">
                          {c.hex}
                          <button type="button" aria-label={`Copy ${c.hex}`} onClick={() => navigator.clipboard?.writeText(c.hex)}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-500 hover:bg-ink-900 hover:text-ink-50"><Copy size={13} /></button>
                        </p>
                        <p className="text-[11px] leading-snug text-ink-500">{c.role}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>

        <Section id="type" title="Typography" intro="The same fonts as gridlens.org: Newsreader for headings and headline figures, Plus Jakarta Sans for text and IBM Plex Mono for numbers in tables and axes. All three are open source (SIL Open Font License) and served from gridlens.org itself.">
          <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
            {FONTS.map((f) => (
              <li key={f.name} className="card flex flex-col gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-400">{f.name}</p>
                <p className={`${f.cls} leading-snug text-ink-50`}>{f.sample}</p>
                <p className="mt-auto text-sm text-ink-400">{f.use}</p>
                <a className={`${a} text-sm`} href={f.href} target="_blank" rel="noreferrer">Google Fonts</a>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="usage" title="Usage">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
            <div className="card">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-50"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2f7a4f] text-white"><Check size={12} /></span>Do</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-300 marker:text-ink-600">
                <li>Use the files as they are: the dark versions (white wordmark) on Night #141414, Card #1C1C1C or other dark grounds, as on the site.</li>
                <li>On white or light grounds, use the versions for light backgrounds.</li>
                <li>Keep clear space around the logo of at least half the icon's height.</li>
                <li>Show the icon at 16 px or more, the lockup at 24 px tall or more.</li>
                <li>Link to gridlens.org when you credit GridLens.</li>
              </ul>
            </div>
            <div className="card">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-50"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-white" aria-hidden="true">×</span>Don't</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-300 marker:text-ink-600">
                <li>Put the dark versions on light grounds or the light versions on dark ones.</li>
                <li>Recolour, stretch, rotate or rearrange the logo, or retype the wordmark.</li>
                <li>Add shadows, outlines or transparency, or place it on busy, low-contrast images.</li>
                <li>Use the logo to suggest that GridLens endorses, certifies or ranks a tool or vendor.</li>
                <li>Swap the licence colours in redrawn charts.</li>
              </ul>
            </div>
          </div>
        </Section>

        <Section id="share" title="Share image" intro="The picture shown when gridlens.org is shared on social media (1200 × 630), in the site’s dark look.">
          <figure className="max-w-3xl overflow-hidden rounded-2xl border border-ink-700 bg-ink-950">
            <img src="/og-image.png" alt="GridLens share image on a dark ground: the headline, the dot field of projects per tool in red and amber, and the headline numbers" width={1200} height={630} className="block h-auto w-full" loading="lazy" />
            <figcaption className="flex items-center justify-between border-t border-ink-700 bg-ink-900/60 px-4 py-3 text-xs text-ink-500">
              og-image.png · 1200 × 630
              <a className={fileLink} href="/og-image.png" download>PNG</a>
            </figcaption>
          </figure>
          <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
            <span>Repository social preview (GitHub, 1280 × 640)</span>
            <span>With numbers <a className={fileLink} href={`${B}gridlens-social-preview.png`} download>PNG</a></span>
            <span>Clean <a className={fileLink} href={`${B}gridlens-social-preview-clean.png`} download>PNG</a></span>
          </p>
        </Section>

        <Section id="oet" title="By Open Energy Transition" intro="GridLens is built and maintained by Open Energy Transition gGmbH, a non-profit. Credit both where there is room: the white OET logo on black and dark grounds (as on the site), the red one on white and light grounds.">
          {/* OET's own rule: the red (colour) logo on white and light grounds, the white logo on black and dark grounds. */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
            {OET_LOGOS.map((o) => (
              <figure key={o.src} className="flex flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-950">
                <div className={`flex h-36 items-center justify-center px-6 ${o.dark ? 'bg-[#141414]' : 'bg-white'}`}>
                  <img src={`${B}${o.src}`} alt={o.alt} className={`${o.full ? 'h-10' : 'h-9'} w-auto max-w-full`} />
                </div>
                <figcaption className="flex items-center justify-between gap-3 border-t border-ink-700 bg-ink-900/60 px-4 py-3 text-xs text-ink-500">
                  {o.label}
                  <a className={fileLink} href={`${B}${o.src}`} download>SVG</a>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-4 max-w-2xl text-sm text-ink-400">
            The OET logos are shown to credit OET; for any other use of them, please ask OET. More at{' '}
            <a className={a} href="https://openenergytransition.org/" target="_blank" rel="noreferrer">openenergytransition.org</a>.
          </p>
        </Section>

        <Section id="contact" title="Contact" intro="Need another format, a quote or a figure for an article?">
          <div className="flex flex-wrap gap-3">
            <a href="mailto:info@openenergytransition.org" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink-700 bg-ink-950 px-5 text-sm text-ink-100 hover:border-ink-500">
              <Mail size={16} />info@openenergytransition.org
            </a>
            <Link href="/about/contact" className="inline-flex min-h-11 items-center rounded-full border border-ink-700 bg-ink-950 px-5 text-sm text-ink-100 hover:border-ink-500">Other ways to reach us</Link>
            <Link href="/about/support" className="inline-flex min-h-11 items-center rounded-full border border-ink-700 bg-ink-950 px-5 text-sm text-ink-100 hover:border-ink-500">Support GridLens</Link>
          </div>
        </Section>
      </div>
    </div>
  );
}