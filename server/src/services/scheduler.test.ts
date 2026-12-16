import { review, dueCards, newProgress, CardProgress } from './scheduler';

const DAY = 24 * 60 * 60 * 1000;

describe('Leitner scheduler', () => {
  const t0 = new Date('2026-01-01T00:00:00Z').getTime();

  it('starts a new card in box 1, due immediately', () => {
    const p = newProgress();
    expect(p.box).toBe(1);
    expect(p.due).toBe(0);
  });

  it('promotes a card one box when recalled', () => {
    const p = review(newProgress(), true, t0);
    expect(p.box).toBe(2);
  });

  it('schedules a promoted card further out each box', () => {
    let p = newProgress();
    const gaps: number[] = [];
    for (let i = 0; i < 4; i++) {
      p = review(p, true, t0);
      gaps.push(Math.round((p.due - t0) / DAY));
    }
    expect(gaps).toEqual([1, 3, 7, 21]);
  });

  it('caps promotion at the highest box', () => {
    let p = newProgress();
    for (let i = 0; i < 10; i++) p = review(p, true, t0);
    expect(p.box).toBe(5);
  });

  it('sends a missed card back to box 1 and makes it due now', () => {
    let p = newProgress();
    for (let i = 0; i < 3; i++) p = review(p, true, t0);
    expect(p.box).toBeGreaterThan(1);

    p = review(p, false, t0);
    expect(p.box).toBe(1);
    expect(p.due).toBeLessThanOrEqual(t0);
  });

  it('returns only cards whose due time has arrived', () => {
    const progress: Record<string, CardProgress> = {
      fresh: newProgress(),
      later: { box: 3, due: t0 + 5 * DAY },
      ready: { box: 2, due: t0 - DAY },
    };
    const due = dueCards(['fresh', 'later', 'ready', 'never-seen'], progress, t0);
    expect(due.sort()).toEqual(['fresh', 'never-seen', 'ready']);
  });

  it('treats an unseen card as due', () => {
    expect(dueCards(['brand-new'], {}, t0)).toEqual(['brand-new']);
  });
});
