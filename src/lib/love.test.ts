import { describe, it, expect } from 'vitest';
import { isLoveQuestion, LOVE_QUESTION } from './love';

describe('isLoveQuestion', () => {
  it('recognises the question and close variants only', () => {
    expect(isLoveQuestion(LOVE_QUESTION)).toBe(true);
    expect(isLoveQuestion('should i love opensource')).toBe(true);
    expect(isLoveQuestion('Do I love open source tools?!')).toBe(true);
    expect(isLoveQuestion('Should I love open-source tools in Africa?')).toBe(false);
    expect(isLoveQuestion('Which open-source tools are used?')).toBe(false);
  });
});
