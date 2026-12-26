import { createContext } from 'react';

/** Heading level of chart card titles: h3 under the overview's section headings, h2 on pages without them (tool pages). */
export const CardHeading = createContext<'h2' | 'h3'>('h3');
