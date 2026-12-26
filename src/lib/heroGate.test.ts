import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterGrow, growEnded, growStarted, holdIndex, MAX_HOLD_MS } from './heroGate';

const settled = async (p: Promise<void>) => {
  let done = false;
  void p.then(() => { done = true; });
  await Promise.resolve();
  await Promise.resolve();
  return done;
};

describe('heroGate', () => {
  afterEach(() => { growEnded(); vi.useRealTimers(); });

  it('lets the index through at once when nothing grows', async () => {
    expect(await settled(afterGrow())).toBe(true);
  });

  it('holds the index while the field may grow and releases it when the build-up ends', async () => {
    holdIndex();
    const p = afterGrow();
    expect(await settled(p)).toBe(false);
    growStarted();
    expect(await settled(p)).toBe(false);
    growEnded();
    expect(await settled(p)).toBe(true);
    expect(await settled(afterGrow())).toBe(true);
  });

  it('never holds longer than its time limit', async () => {
    vi.useFakeTimers();
    growStarted();
    const p = afterGrow();
    vi.advanceTimersByTime(MAX_HOLD_MS - 1);
    expect(await settled(p)).toBe(false);
    vi.advanceTimersByTime(1);
    expect(await settled(p)).toBe(true);
  });
});
