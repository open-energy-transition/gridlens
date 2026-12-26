import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown, Menu, Search, X } from 'lucide-react';
import { Link, PAGES, SECTIONS, slug, type Route } from '../../lib/router';
import { catalogueUpdated, TOOLS } from '../../lib/tools';
import { formatDate } from '../../lib/dates';
import ToolLogo from '../common/ToolLogo';
import GitHubIcon from '../common/GitHubIcon';
import AskBox from '../common/AskBox';
import { OPEN_SOURCE, PROPRIETARY, swatch } from '../../lib/colors';
import VillageNight from '../common/VillageNight';

const REPO = 'https://github.com/open-energy-transition/gridlens';
export const SUGGEST_URL = `${REPO}/issues/new/choose`;

/** Footer link columns; `file`: a static file in public/, loaded outside the router. */
const FOOTER_COLUMNS: { title: string; links: { label: string; href: string; file?: boolean }[] }[] = [
  { title: 'Explore', links: [
    { label: 'Overview', href: '/' },
    { label: 'Tools', href: '/#purpose' },
    { label: 'Projects & data', href: '/projects' },
    { label: 'Organizations', href: '/organizations' },
    { label: 'Ask GridLens', href: '/ask' },
  ] },
  { title: 'About', links: [
    { label: 'Methodology', href: '/about' },
    { label: 'Coverage levels', href: '/about#coverage' },
    { label: 'Support GridLens', href: '/about/support' },
    { label: 'Changelog', href: '/about/changelog' },
    { label: 'Brand kit', href: '/about/brand' },
  ] },
  { title: 'Data & code', links: [
    { label: 'Download data', href: '/projects' },
    { label: 'Data files', href: `${REPO}/tree/main/data` },
    { label: 'GitHub', href: REPO },
    { label: 'llms.txt', href: '/llms.txt', file: true },
  ] },
  { title: 'Contact', links: [
    { label: 'Contact', href: '/about/contact' },
    { label: 'Email us', href: 'mailto:info@openenergytransition.org' },
    { label: 'Suggest an edit', href: SUGGEST_URL },
    { label: 'OET website', href: 'https://openenergytransition.org/' },
  ] },
];
const THIS_YEAR = new Date().getFullYear();
const FOOT_LINK = 'inline-flex min-h-11 items-center gap-1 text-ink-300 transition-colors hover:text-ink-50 md:min-h-9';

/** A prefilled data-correction issue for one project. */
export function correctionUrl(projectId: string, title: string): string {
  const entry = `${title} (${projectId}), https://gridlens.org/projects?q=${encodeURIComponent(projectId)}`;
  return `${REPO}/issues/new?template=data_correction.yml&entry=${encodeURIComponent(entry)}`;
}

/** Whether the page is scrolled at all: the header bar then shows its hairline edge. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 2);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  return scrolled;
}

/** Whether the overview's own Ask box is on screen; the header box then stays hidden (one Ask box at a time). */
function useHeroAskVisible(page: string) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = document.querySelector('[data-hero-ask]');
    if (!el) { setVisible(false); return; }
    const seen = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '-56px 0px 0px 0px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, [page]);
  return visible;
}

function useCurrentSection(enabled: boolean) {
  const [current, setCurrent] = useState<string>(SECTIONS[0].id);
  useEffect(() => {
    if (!enabled) return;
    const seen = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setCurrent(top.target.id);
      },
      { rootMargin: '-90px 0px -55% 0px' },
    );
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) seen.observe(el); });
    return () => seen.disconnect();
  }, [enabled]);
  return current;
}

const TOP = [
  { path: '/', label: 'Overview' },
  { path: '/organizations', label: 'Organizations' },
  { path: '/projects', label: 'Projects & data' },
];
const ABOUT = PAGES.filter((p) => p.path.startsWith('/about'));
const SORTED_TOOLS = [...TOOLS].sort((a, b) => Number(b.license === 'open_source') - Number(a.license === 'open_source') || a.name.localeCompare(b.name));

/** A phone-menu link; the page you are on gets the red dot the desktop side nav uses. */
function MenuLink({ href, active, onClick, children }: { href: string; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Link href={href} onClick={onClick} aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 px-3 py-2.5 text-base ${active ? 'text-ink-50' : 'text-ink-300'}`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-brand-500' : 'bg-transparent'}`} aria-hidden="true" />
      {children}
    </Link>
  );
}

function ToolItems({ onPick }: { onPick?: () => void }) {
  return (
    <>
      {(['open_source', 'proprietary'] as const).map((lic) => (
        <div key={lic}>
          <p className="flex items-center gap-2 px-2 pb-1 pt-2 text-xs text-ink-400">
            <span className="h-2 w-2 rounded-full" style={swatch(lic === 'open_source' ? OPEN_SOURCE : PROPRIETARY)} aria-hidden="true" />
            {lic === 'open_source' ? 'Open source' : 'Proprietary'}
          </p>
          <ul className="grid grid-cols-2 gap-0.5">
            {SORTED_TOOLS.filter((t) => t.license === lic).map((t) => (
              <li key={t.name}>
                <Link href={`/tools/${slug(t.name)}`} onClick={onPick} className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-ink-200 hover:bg-ink-800/70 hover:text-ink-50">
                  <ToolLogo name={t.name} size={22} />
                  <span className="truncate">{t.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

/** Header button with a dropdown panel; closes on outside click, Escape and navigation. */
function Dropdown({ label, active, children, width = 'w-56' }: { label: string; active: boolean; children: (close: () => void) => ReactNode; width?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', off);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); window.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={`${navClass(active || open)} flex items-center gap-1`}>
        {label}<ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className={`popover absolute left-0 top-full z-40 mt-2 ${width} rounded-lg bg-ink-950 p-2`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

/** A page link in the top bar; the current page is marked with a dot underneath. */
function navClass(active: boolean) {
  return `relative block px-3 py-1.5 text-sm transition-colors after:absolute after:left-1/2 after:top-full after:h-[5px] after:w-[5px] after:-translate-x-1/2 after:rounded-full after:bg-brand-500 after:transition-opacity ${active ? 'text-ink-50 after:opacity-100' : 'text-ink-300 after:opacity-0 hover:text-ink-50'}`;
}

/**
 * Page frame: a top bar with the site's pages (a menu on phones), and on the overview a small
 * section index on the left, as on artificialanalysis.ai. Content is wide on large screens.
 */
export default function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const isOverview = route.page === '/';
  const current = useCurrentSection(isOverview);
  const scrolled = useScrolled();
  const heroAsk = useHeroAskVisible(route.page);
  const menuButton = useRef<HTMLButtonElement>(null);
  const updated = catalogueUpdated();
  const lockup = '/brand/gridlens-lockup-dark.svg';

  useEffect(() => { document.body.style.overflow = menu ? 'hidden' : ''; }, [menu]);
  // Escape closes the phone menu and gives the focus back to its button.
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); menuButton.current?.focus(); } };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [menu]);

  return (
    <div className="min-h-screen overflow-x-clip">
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); const m = document.getElementById('main'); m?.focus({ preventScroll: true }); m?.scrollIntoView(); }}>Skip to content</a>
      {/* Opaque, no blur: Safari 26 extends this bar's colour under its own top toolbar (see .site-header in index.css). */}
      <header className="site-header sticky top-0 z-30" data-scrolled={scrolled || undefined}>
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-4 px-4 md:px-6">
          {/* The lockup from the brand kit (outlined Newsreader, cap height centred on the icon); the OET credit is in the footer. */}
          <Link href="/" className="flex shrink-0 items-center" aria-label="GridLens home">
            <img src={lockup} alt="GridLens" width={126} height={30} className="h-[30px] w-auto" />
          </Link>
          <nav aria-label="Pages" className="ml-4 hidden items-center gap-1 lg:flex">
            <Link href="/" className={navClass(route.page === '/')}>Overview</Link>
            <Dropdown label="Tools" active={route.page === '/tools'} width="w-[26rem]">
              {(close) => <ToolItems onPick={close} />}
            </Dropdown>
            {TOP.slice(1).map((p) => <Link key={p.path} href={p.path} className={navClass(route.page === p.path)}>{p.label}</Link>)}
            <Dropdown label="About" active={route.page.startsWith('/about')}>
              {(close) => (
                <ul>
                  {ABOUT.map((p) => (
                    <li key={p.path}><Link href={p.path} onClick={close} className="block rounded-lg px-3 py-2 text-sm text-ink-200 hover:bg-ink-800/70 hover:text-ink-50">{p.label}</Link></li>
                  ))}
                </ul>
              )}
            </Dropdown>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {route.page !== '/ask' && !heroAsk && <AskBox variant="header" />}
            {route.page !== '/ask' && (
              <Link href="/ask" aria-label="Ask GridLens a question"
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink-300 hover:bg-ink-950 hover:text-ink-100 md:hidden">
                <Search size={18} />
              </Link>
            )}
            <a
              href={SUGGEST_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-full border border-ink-700 px-3.5 py-1.5 text-sm text-ink-200 transition-colors hover:border-brand-500/70 hover:text-ink-50 xl:block"
            >
              Suggest an edit
            </a>
            <a href={REPO} target="_blank" rel="noreferrer" aria-label="GridLens on GitHub"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-400 hover:bg-ink-950 hover:text-ink-100">
              <GitHubIcon size={18} />
            </a>
            <button ref={menuButton} type="button" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu} aria-controls="site-menu"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-300 hover:bg-ink-950 lg:hidden">
              <Menu size={20} />
            </button>
          </div>
        </div>
      </header>

      {menu && (
        <div id="site-menu" className="fixed inset-0 z-40 bg-page pt-[env(safe-area-inset-top)] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="flex h-14 items-center justify-between px-4">
            <img src={lockup} alt="GridLens" width={126} height={30} className="h-[30px] w-auto" />
            <button type="button" autoFocus onClick={() => { setMenu(false); menuButton.current?.focus(); }} aria-label="Close menu"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-300 hover:bg-ink-950">
              <X size={20} />
            </button>
          </div>
          <nav aria-label="Pages" className="h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-2">
            {/* Section labels: small red capitals over a hairline, clearly not links. */}
            <p className="mt-2 flex items-center gap-3 px-3 pt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600">Pages</p>
            <ul className="mt-1 space-y-1">
              {[...TOP, { path: '/ask', label: 'Ask GridLens' }].map((p) => (
                <li key={p.path}><MenuLink href={p.path} active={route.page === p.path} onClick={() => setMenu(false)}>{p.label}</MenuLink></li>
              ))}
            </ul>
            <p className="mt-6 flex items-center gap-3 border-t border-ink-700 px-3 pt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600">About</p>
            <ul className="mt-1 space-y-1">
              {ABOUT.map((p) => (
                <li key={p.path}><MenuLink href={p.path} active={route.page === p.path} onClick={() => setMenu(false)}>{p.label}</MenuLink></li>
              ))}
            </ul>
            <p className="mt-6 flex items-center gap-3 border-t border-ink-700 px-3 pt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600">Tools</p>
            <ToolItems onPick={() => setMenu(false)} />
            <a href={SUGGEST_URL} target="_blank" rel="noreferrer" className="mt-6 block rounded-full border border-ink-700 px-4 py-2.5 text-center text-ink-200">
              Suggest an edit
            </a>
          </nav>
        </div>
      )}

      <div className="mx-auto flex max-w-[1440px] gap-10 px-4 md:px-6">
        {isOverview && (
          <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-44 shrink-0 pt-10 xl:block" aria-label="On this page">
            <ul className="space-y-2 text-[13px]">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', `${location.pathname}${location.search}#${s.id}`); }}
                    className={`flex items-center gap-2.5 transition-colors ${current === s.id ? 'text-ink-50' : 'text-ink-400 hover:text-ink-100'}`}
                  >
                    <span className="flex h-2 w-2 shrink-0 items-center justify-center" aria-hidden="true">
                      <span className={`rounded-full transition-all ${current === s.id ? 'h-2 w-2 bg-brand-500' : 'h-1 w-1 bg-ink-500'}`} />
                    </span>
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        )}
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-6 sm:pb-8 outline-none">{children}</main>
      </div>

      {/* The closing picture stays a night scene as its own band (no fade over it); the footer sits in the same dark band. */}
      <footer className="night">
        <VillageNight />
        <div className="night-band"><div className="mx-auto max-w-[1440px] px-4 pb-8 pt-4 text-sm text-ink-400 md:px-6 md:pb-10">
          {/* Top row: what GridLens is, and who makes it. */}
          <div className="flex flex-col gap-5 border-b border-ink-800 pb-7 md:flex-row md:items-end md:justify-between md:gap-10">
            <div className="max-w-md">
              <Link href="/" aria-label="GridLens home" className="inline-flex"><img src="/brand/gridlens-lockup-dark.svg" alt="GridLens" width={126} height={30} className="h-[30px] w-auto" /></Link>
              <p className="mt-3 leading-relaxed text-ink-400">Public evidence of the energy system models used by grid operators, utilities, regulators, consultancies and researchers.</p>
            </div>
            {/* One optical centre line: the text trimmed to cap height (leading 1) and the logo box centred on it. */}
            <a href="https://openenergytransition.org/" target="_blank" rel="noreferrer" className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-3.5 gap-y-3 text-[21px] leading-none hover:text-ink-200">
              <span className="trim-sans">Built and maintained by</span>
              <img src="/brand/oet_fullname_white.svg" alt="Open Energy Transition" width={130} height={30} className="h-[30px] w-auto" />
            </a>
          </div>
          {/* Link columns: 2 × 2 on phones, 4 across from md. */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-6 py-7 md:grid-cols-4">
            {FOOTER_COLUMNS.map((col) => (
              <nav key={col.title} aria-labelledby={`footer-${slug(col.title)}`}>
                <h2 id={`footer-${slug(col.title)}`} className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">{col.title}</h2>
                <ul className="mt-1.5">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.href.startsWith('/') && !l.file
                        ? <Link href={l.href} className={FOOT_LINK}>{l.label}</Link>
                        : <a href={l.href} className={FOOT_LINK} {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
                            {l.label}{l.href.startsWith('http') && <ArrowUpRight size={13} className="shrink-0 text-ink-600" aria-hidden="true" />}
                          </a>}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          {/* Bottom row: licences and the data date. */}
          <div className="flex flex-col gap-x-8 gap-y-2 border-t border-ink-800 pt-4 text-xs text-ink-500 md:flex-row md:items-center md:justify-between">
            <p className="flex flex-wrap items-center gap-x-4 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:hover:text-ink-200 md:[&_a]:min-h-8">
              <span>© {THIS_YEAR} Open Energy Transition</span>
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">Data CC BY 4.0</a>
              <a href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noreferrer">Code MIT</a>
              <Link href="/about/legal">Legal &amp; privacy</Link>
              <a href="https://www.openenergytransition.org/imprint" target="_blank" rel="noreferrer">Imprint</a>
            </p>
            {updated && <p className="shrink-0">Data updated <span className="text-ink-300">{formatDate(updated)}</span></p>}
          </div>
          <p className="mt-3 max-w-3xl text-xs leading-relaxed text-ink-500">
            No cookies, no tracking. Product names and logos are trademarks of their owners, used only to identify the tools;
            GridLens is independent and not endorsed by any vendor.
          </p>
        </div></div>
      </footer>
    </div>
  );
}