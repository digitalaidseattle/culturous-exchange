/**
 *  planProgress.ts
 *
 *  How far along making or updating a plan is. Building the groups themselves takes a few
 *  milliseconds; nearly all the time is the database: every student's placement and every group
 *  (with its time windows) is cleared and saved with a request of its own. So progress is counted
 *  in those requests, in four steps that come one after the other:
 *
 *  - preparing: the plan and its placements are created, or the plan's settings are saved
 *  - clearing: the placements are taken out of their old groups, and the old groups are deleted
 *  - grouping: the students are placed in groups (in memory)
 *  - saving: the plan, each group and each placement are saved
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */

export type PlanStep = 'preparing' | 'clearing' | 'grouping' | 'saving';

/** `done` of `total` units of work in a step are finished. */
export type PlanProgress = { step: PlanStep, done: number, total: number };

export type PlanProgressListener = (progress: PlanProgress) => void;

/** The share of the whole each step is given, in the order the steps run. Clearing and saving take two requests for each student. */
const SHARES: [PlanStep, number][] = [
    ['preparing', 0.05],
    ['clearing', 0.35],
    ['grouping', 0.05],
    ['saving', 0.55]
];

/** How far along the whole is, from 0 to 1. */
export function overallProgress(progress: PlanProgress): number {
    let before = 0;
    for (const [step, share] of SHARES) {
        if (step === progress.step) {
            const fraction = progress.total <= 0 ? 1 : Math.min(1, Math.max(0, progress.done / progress.total));
            return before + share * fraction;
        }
        before += share;
    }
    return 0;
}
