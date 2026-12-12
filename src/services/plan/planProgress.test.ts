/**
 *  planProgress.test.ts
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { describe, expect, it } from "vitest";
import { overallProgress, PlanStep } from "./planProgress";

const at = (step: PlanStep, done: number, total: number) => overallProgress({ step, done, total });

describe("overallProgress", () => {
    it("is 0 at the start of the first step and 1 at the end of the last", () => {
        expect(at("preparing", 0, 2)).toBe(0);
        expect(at("saving", 10, 10)).toBeCloseTo(1, 10);
    });

    it("never goes backward through the steps, from the first to the last", () => {
        const steps: PlanStep[] = ["preparing", "clearing", "grouping", "saving"];
        const along = steps.flatMap(step => [0, 1, 2, 3, 4].map(done => at(step, done, 4)));
        along.forEach((value, i) => expect(value).toBeGreaterThanOrEqual(i === 0 ? 0 : along[i - 1]));
    });

    it("starts each step where the one before it ended", () => {
        expect(at("clearing", 0, 5)).toBeCloseTo(at("preparing", 1, 1), 10);
        expect(at("grouping", 0, 1)).toBeCloseTo(at("clearing", 5, 5), 10);
        expect(at("saving", 0, 7)).toBeCloseTo(at("grouping", 1, 1), 10);
    });

    it("moves part of the way through a step as its work is done", () => {
        expect(at("saving", 5, 10)).toBeGreaterThan(at("saving", 0, 10));
        expect(at("saving", 5, 10)).toBeLessThan(at("saving", 10, 10));
    });

    it("counts a step with nothing to do as done, and keeps a count past the total inside the step", () => {
        expect(at("clearing", 0, 0)).toBeCloseTo(at("grouping", 0, 1), 10);
        expect(at("saving", 50, 10)).toBeCloseTo(at("saving", 10, 10), 10);
        expect(at("saving", -3, 10)).toBeCloseTo(at("saving", 0, 10), 10);
    });
});
