import { describe, expect, it } from "vitest";
import { formatInterval, nextReview } from "./srs";

describe("spaced repetition (SRS)", () => {
  const fresh = { repetitions: 0, intervalDays: 0, easeFactor: 250 };
  const now = new Date("2026-11-23T10:00:00Z");

  it("menjadwalkan kartu baru sesuai rating", () => {
    expect(nextReview(fresh, "again", now).intervalDays).toBe(0);
    expect(nextReview(fresh, "hard", now).intervalDays).toBe(1);
    expect(nextReview(fresh, "good", now).intervalDays).toBe(1);
    expect(nextReview(fresh, "easy", now).intervalDays).toBe(4);
  });

  it("memperpanjang interval secara bertahap dan mereset saat lupa", () => {
    const step1 = nextReview(fresh, "good", now);
    const step2 = nextReview(step1, "good", now);
    const step3 = nextReview(step2, "good", now);
    expect(step2.intervalDays).toBe(3);
    expect(step3.intervalDays).toBeGreaterThan(step2.intervalDays);

    const forgot = nextReview(step3, "again", now);
    expect(forgot.repetitions).toBe(0);
    expect(forgot.intervalDays).toBe(0);
    expect(forgot.easeFactor).toBeGreaterThanOrEqual(130);
  });

  it("memformat label interval dengan benar", () => {
    expect(formatInterval(0)).toBe("10 menit");
    expect(formatInterval(1)).toBe("1 hari");
    expect(formatInterval(7)).toBe("7 hari");
    expect(formatInterval(60)).toBe("2 bulan");
  });
});
