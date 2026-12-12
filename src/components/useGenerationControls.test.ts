/**
 *  useGenerationControls.test.ts
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { describe, expect, it } from "vitest";
import { defaultGroupCountRange, GENERATION_DEFAULTS, groupCountText } from "./useGenerationControls";

describe("GENERATION_DEFAULTS", () => {
    it("asks for 2 hours of overlap and groups of 6 to 10 students", () => {
        expect(GENERATION_DEFAULTS).toEqual({ minOverlapHours: 2, minGroupSize: 6, maxGroupSize: 10 });
    });
});

describe("defaultGroupCountRange", () => {
    it("goes from the students divided by the largest group (rounded up) to the students divided by the smallest (rounded down)", () => {
        expect(defaultGroupCountRange(63, 6, 10)).toEqual({ min: 7, max: 10 });
        expect(defaultGroupCountRange(60, 6, 10)).toEqual({ min: 6, max: 10 });
        expect(defaultGroupCountRange(100, 6, 10)).toEqual({ min: 10, max: 16 });
    });

    it("is never empty, nor more than a third of the students, and never starts below 1", () => {
        // too few students to fill a group of 6
        expect(defaultGroupCountRange(5, 6, 10)).toEqual({ min: 1, max: 1 });
        expect(defaultGroupCountRange(0, 6, 10)).toEqual({ min: 1, max: 1 });
        // groups of 1 would allow a group for each student, but a group is at least three
        expect(defaultGroupCountRange(12, 1, 10)).toEqual({ min: 2, max: 4 });
    });

    it("follows the sizes: groups of exactly 4 among 12 students are 3 groups", () => {
        expect(defaultGroupCountRange(12, 4, 4)).toEqual({ min: 3, max: 3 });
    });
});

describe("groupCountText", () => {
    it("says exactly, up to, or from and to", () => {
        expect(groupCountText(7, 7)).toBe("Exactly 7 groups");
        expect(groupCountText(1, 1)).toBe("Exactly 1 group");
        expect(groupCountText(1, 10)).toBe("Up to 10 groups");
        expect(groupCountText(7, 10)).toBe("7 to 10 groups");
    });
});
