/**
 * Algoritma Spaced Repetition (SM-2 ringan) untuk flashcard StudyMate.
 * Ease factor disimpan sebagai integer × 100 (250 = 2.50, minimal 130 = 1.30).
 */
export type ReviewRating = "again" | "hard" | "good" | "easy";

export type SrsState = {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
};

export type SrsNext = SrsState & { nextReviewAt: Date };

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_EASE = 130;

export function nextReview(current: SrsState, rating: ReviewRating, now = new Date()): SrsNext {
  let { repetitions, intervalDays, easeFactor } = current;

  if (rating === "again") {
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(MIN_EASE, easeFactor - 20);
    // Ulang lagi dalam 10 menit pada sesi yang sama.
    return { repetitions, intervalDays, easeFactor, nextReviewAt: new Date(now.getTime() + 10 * 60_000) };
  }

  if (rating === "hard") {
    intervalDays = repetitions === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
    repetitions += 1;
    easeFactor = Math.max(MIN_EASE, easeFactor - 15);
  } else if (rating === "good") {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 3;
    else intervalDays = Math.max(intervalDays + 1, Math.round((intervalDays * easeFactor) / 100));
    repetitions += 1;
  } else {
    // easy
    if (repetitions === 0) intervalDays = 4;
    else intervalDays = Math.max(intervalDays + 2, Math.round(((intervalDays * easeFactor) / 100) * 1.3));
    repetitions += 1;
    easeFactor = Math.min(350, easeFactor + 15);
  }

  return {
    repetitions,
    intervalDays,
    easeFactor,
    nextReviewAt: new Date(now.getTime() + intervalDays * DAY_MS),
  };
}

export function formatInterval(days: number): string {
  if (days <= 0) return "10 menit";
  if (days === 1) return "1 hari";
  if (days < 30) return `${days} hari`;
  const months = Math.round(days / 30);
  return `${months} bulan`;
}
