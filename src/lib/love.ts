/** A small surprise on the Ask page: this question is answered with a yes and a screen full of hearts. */
export const LOVE_QUESTION = 'Should I love open-source?';

export function isLoveQuestion(q: string): boolean {
  return /^\s*(should|do|can|must) i love open[- ]?source( software| tools| models)?\s*[?!.]*\s*$/i.test(q);
}
