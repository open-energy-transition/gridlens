import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from 'react';

/** Pages of the site. The overview is the one-pager; the rest hold detail and reference material. */
export const PAGES = [
  { path: '/', label: 'Overview', title: 'GridLens — which tools model the grid, who uses them, and for which decisions' },
  { path: '/organizations', label: 'Organizations', title: 'Organizations · GridLens' },
  { path: '/projects', label: 'Projects & data', title: 'Projects & data · GridLens' },
  { path: '/ask', label: 'Ask', title: 'Ask · GridLens' },
  { path: '/about', label: 'Methodology', title: 'About & methodology · GridLens' },
  { path: '/about/changelog', label: 'Changelog', title: 'Changelog · GridLens' },
  { path: '/about/fund', label: 'Fund coverage', title: 'Fund coverage · GridLens' },
  { path: '/about/contact', label: 'Contact', title: 'Contact · GridLens' },
  { path: '/about/legal', label: 'Legal & privacy', title: 'Legal & privacy · GridLens' },
] as const;

export type PagePath = (typeof PAGES)[number]['path'] | '/tools';

/** Sections of the overview, in page order: the left-hand index and the chart ids. */
export const SECTIONS = [
  { id: 'adoption', label: 'Adoption' },
  { id: 'map', label: 'Where' },
  { id: 'purpose', label: 'Tools by purpose' },
  { id: 'decisions', label: 'Grid decisions' },
  { id: 'builders', label: 'Who builds open source' },
] as const;

/** URL-safe tool name: "PSS/E" → "pss-e". */
export function slug(name: string): string {
  return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Link that opens one project on the Projects page (`?focus=`), leaving the shared filters as they are. */
export function projectHref(projectId: string): string {
  return `/projects?focus=${encodeURIComponent(projectId)}`;
}

/** Tool pages that moved when a tool was renamed; old links keep working. */
const RENAMED_SLUGS: Record<string, string> = { 'digsilent-powerfactory': 'powerfactory' };

export interface Route {
  page: PagePath;
  /** Tool profile: /tools/<slug>. */
  tool?: string;
}

/** Opens the Ask page with a question; an Ask page that is already open answers it in place. */
export function goAsk(question: string) {
  const q = question.trim();
  if (!q) return;
  if (window.location.pathname === '/ask') window.dispatchEvent(new CustomEvent('gridlens:ask', { detail: q }));
  else navigate(`/ask?ask=${encodeURIComponent(q)}`);
}

/** Route for a path; unknown paths show the overview. */
export function parsePath(pathname: string): Route {
  const p = pathname.replace(/\/+$/, '') || '/';
  const tool = p.match(/^\/tools\/([^/]+)$/);
  if (tool) return { page: '/tools', tool: RENAMED_SLUGS[tool[1]] ?? decodeURIComponent(tool[1]) };
  return PAGES.some((pg) => pg.path === p) ? { page: p as PagePath } : { page: '/' };
}

const listeners = new Set<() => void>();

/** Go to an internal path (with optional query/hash) without reloading. */
export function navigate(href: string) {
  window.history.pushState(null, '', href);
  listeners.forEach((l) => l());
  const hash = new URL(href, window.location.origin).hash.slice(1);
  if (hash) requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ block: 'start' }));
  else window.scrollTo(0, 0);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parsePath(window.location.pathname));
  useEffect(() => {
    const update = () => setRoute(parsePath(window.location.pathname));
    listeners.add(update);
    window.addEventListener('popstate', update);
    return () => {
      listeners.delete(update);
      window.removeEventListener('popstate', update);
    };
  }, []);
  return route;
}

/** In-app link: a normal <a href> (so it can be opened in a new tab), navigated without a reload. */
export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function handle(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  }
  return <a href={href} onClick={handle} {...rest} />;
}
