import { useUrlState } from './urlState';

export const THIS_YEAR = new Date().getFullYear();
/** First year the overview shows: the last 10 years, this one included. Older projects stay in the projects table. */
export const TIMELINE_FROM = THIS_YEAR - 9;
/** Start years the reader can pick; a timeline always runs to this year. */
export const TIMELINE_STARTS = Array.from({ length: THIS_YEAR - 3 - TIMELINE_FROM + 1 }, (_, i) => TIMELINE_FROM + i);

/** The first year of every timeline (`?momentum_from=`): one value, so all timeline cards on a page move together. */
export function useTimelineFrom(): [number, (year: number) => void] {
  const [param, setParam] = useUrlState('momentum_from', String(TIMELINE_FROM));
  const from = TIMELINE_STARTS.includes(Number(param)) ? Number(param) : TIMELINE_FROM;
  return [from, (year) => setParam(String(year))];
}
