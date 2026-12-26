/** The GitHub repository, and the issue forms the site links to. */
export const REPO = 'https://github.com/open-energy-transition/gridlens';
export const SUGGEST_URL = `${REPO}/issues/new/choose`;

/** A prefilled data-correction issue for one project. */
export function correctionUrl(projectId: string, title: string): string {
  const entry = `${title} (${projectId}), https://gridlens.org/projects?q=${encodeURIComponent(projectId)}`;
  return `${REPO}/issues/new?template=data_correction.yml&entry=${encodeURIComponent(entry)}`;
}

/** Host name for a link label: "https://www.openenergytransition.org/x" → "openenergytransition.org". */
export function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
