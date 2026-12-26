// URLs of the catalogue files, from the `catalogue-split` plugin in vite.config.ts.
declare module 'virtual:catalogue' {
  export const INDEX_URL: string;
  export const DETAILS_URL: string;
  export const COUNT: number;
}
