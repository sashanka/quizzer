// Leitner box scheduling. A card you recall climbs a box and goes quiet for
// longer; a card you miss drops to box 1 and comes back in the same session.
// That asymmetry is the whole point - study time concentrates on what is not
// yet known instead of being spent re-reading what is.

const DAY = 24 * 60 * 60 * 1000;

// Days to wait after a correct answer, indexed by the box the card lands in.
export const INTERVALS = [0, 1, 3, 7, 21];
export const MAX_BOX = INTERVALS.length;

export interface CardProgress {
  box: number;
  due: number;
}

export const newProgress = (): CardProgress => ({ box: 1, due: 0 });

export const review = (
  progress: CardProgress,
  recalled: boolean,
  now: number = Date.now()
): CardProgress => {
  if (!recalled) {
    // Due immediately, so a missed card reappears before the session ends.
    return { box: 1, due: now };
  }

  const box = Math.min(progress.box + 1, MAX_BOX);
  return { box, due: now + INTERVALS[box - 1] * DAY };
};

export const dueCards = (
  ids: string[],
  progress: Record<string, CardProgress>,
  now: number = Date.now()
): string[] => ids.filter((id) => {
  const p = progress[id];
  // A card never studied has no progress entry and is always due.
  return !p || p.due <= now;
});
