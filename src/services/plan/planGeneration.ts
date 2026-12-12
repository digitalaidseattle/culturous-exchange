/**
 *  planGeneration.ts
 *
 *  Works out which students go in which group. It has no database access, so the
 *  "New Plan" window can run it over and over as the settings change, and the plan
 *  that is finally created is built by the very same code.
 *
 *  How it works:
 *
 *  1. Make the empty groups: as many as the group count asks for, or, when none is
 *     given, enough for everyone: the number of students divided by the largest
 *     group allowed, rounded up. Every group starts with the whole program
 *     weekend as its shared time. When a range of group counts is given, steps 1
 *     to 4 are run for each count in it, and the smallest count that waitlists the
 *     fewest students is kept.
 *  2. Place students one at a time, anchor students first. A student can join a
 *     group that is not full and shares enough time with them. Joining narrows
 *     the group's shared time down to the time everyone in it has. Of the groups
 *     a student could join, the one with the most shared time wins (or the least,
 *     for "smallest first"); a tie goes to the emptier group. "Country balanced",
 *     the default, instead prefers a group with no student from the same country,
 *     and then the smaller group.
 *  3. A student who fits no group goes on the waitlist.
 *  4. If groups must have a minimum size, take the smallest group that is too
 *     small, break it up, and try to place its students in the other groups.
 *     Repeat until every group is big enough. Students who fit nowhere are
 *     waitlisted.
 *
 *  "Shared time" is the real length of the time windows the whole group has in
 *  common, in hours. The order students are placed in is fixed, by anchor and then
 *  by student id, so the same students and settings always give the same groups.
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { v4 as uuid } from 'uuid';

import { Identifier } from '@digitalaidseattle/core';
import { Group, OptimizationStyle, Placement, TimeWindow } from '../../api/types';
import { MAX_GROUP_SIZE } from '../../constants';
import { CEGroupService } from '../group/ceGroupService';
import { CETimeWindowService } from '../time/ceTimeWindowService';

/** A least and a most number of groups, both counts included. */
export type GroupCountRange = { min: number, max: number };

export type GenerationSettings = {
    /** the most students in a group; defaults to MAX_GROUP_SIZE */
    maxGroupSize?: number;
    /**
     * how many groups to make to begin with; nothing means enough for everyone at the largest size. Fewer groups than
     * that leave students on the waitlist; more spread the students out, and a group left with no one is dropped.
     * With a range, every count in it is tried and the smallest count that waitlists the fewest students is used.
     */
    groupCountRange?: GroupCountRange;
    /** groups with fewer students than this are broken up; 1 means no minimum */
    minGroupSize?: number;
    /** the least shared time, in hours, a student may leave a group with; 0 means any shared time */
    minOverlapHours?: number;
    /**
     * How a student is placed when more than one group fits (see OPTIMIZATION_STYLES): 'country' (the default),
     * 'largest_first', 'smallest_first', 'balanced' or 'random'. A group with no students yet is always used first.
     */
    optimizationStyle?: OptimizationStyle;
};

type ResolvedSettings = Required<Omit<GenerationSettings, 'groupCountRange'>> & {
    /** the numbers behind the 'random' style, always the same, so the preview matches the saved plan */
    random: () => number;
};

export type GeneratedPlan = {
    /** the groups that were kept, each with its students and shared time */
    groups: Group[];
    /** every student, with group_id set, or null for the waitlist */
    placements: Placement[];
};

type Candidate = {
    /** shared time as the counting rule measures it; used to rank groups */
    duration: number;
    group: Group;
    /** what the group's shared time would be if the student joined */
    intersect: TimeWindow[];
};

const byStudentId = (a: Placement, b: Placement) => String(a.student_id).localeCompare(String(b.student_id));

/** The group a student should join, or null if there is none. */
function bestGroup(groups: Group[], placement: Placement, settings: ResolvedSettings): Candidate | null {
    const timeWindowService = CETimeWindowService.getInstance();
    const candidates: Candidate[] = groups
        .filter(group => (group.placements?.length ?? 0) < settings.maxGroupSize)    // not full
        .map(group => {
            const intersect = timeWindowService.intersectionTimeWindowsMultiple(
                group.time_windows ?? [],
                placement.student?.timeWindows ?? []
            );
            return { duration: timeWindowService.totalDuration(intersect), group, intersect };
        })
        // some shared time is needed, and at least the minimum
        .filter(candidate => candidate.duration > 0
            && timeWindowService.totalHours(candidate.intersect) >= settings.minOverlapHours);
    if (candidates.length === 0) {
        return null;
    }
    const size = (candidate: Candidate) => candidate.group.placements?.length ?? 0;
    // a group with no students yet comes first, whatever the style
    const empty = candidates.find(candidate => size(candidate) === 0);
    if (empty) {
        return empty;
    }
    if (settings.optimizationStyle === OptimizationStyle.Random) {
        return candidates[Math.floor(settings.random() * candidates.length)];
    }
    if (settings.optimizationStyle === OptimizationStyle.Country) {
        // favor a group with no student from the student's country, then the smaller group
        const country = (placement.student?.country ?? '').toLowerCase();
        const hasCountry = (candidate: Candidate) =>
            (candidate.group.placements ?? []).some(other => (other.student?.country ?? '').toLowerCase() === country);
        return candidates.sort((a, b) => Number(hasCountry(a)) - Number(hasCountry(b)) || size(a) - size(b))[0];
    }
    return candidates.sort((a, b) => {
        // 'balanced' fills the smallest group; the others rank by shared time, the most ('largest_first') or the least ('smallest_first')
        const spread = settings.optimizationStyle === OptimizationStyle.Balanced
            ? size(a) - size(b)
            : settings.optimizationStyle === OptimizationStyle.SmallestFirst
                ? a.duration - b.duration
                : b.duration - a.duration;
        // on a tie, fill the emptier group first
        return spread !== 0 ? spread : size(a) - size(b);
    })[0];
}

/** Puts the student in the best group, or on the waitlist. Returns whether they got a group. */
function place(groups: Group[], placement: Placement, settings: ResolvedSettings): boolean {
    const best = bestGroup(groups, placement, settings);
    if (best === null) {
        placement.group_id = null;
        return false;
    }
    placement.group_id = best.group.id;
    best.group.placements!.push(placement);
    best.group.time_windows = best.intersect;
    return true;
}

/** A small repeatable random number generator (mulberry32). */
function randomFrom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Anchor students first, then everyone else, each in a fixed order, by student id. */
function inPlacementOrder(placements: Placement[]): Placement[] {
    const anchors = placements.filter(placement => placement.anchor).sort(byStudentId);
    const others = placements.filter(placement => !placement.anchor).sort(byStudentId);
    return [...anchors, ...others];
}

/** The grouping with this many groups to begin with. */
function generateWithCount(placements: Placement[], options: GenerationSettings, groupCount: number, planId?: Identifier | null): GeneratedPlan {
    const maxGroupSize = Math.max(1, options.maxGroupSize ?? MAX_GROUP_SIZE);
    const settings: ResolvedSettings = {
        maxGroupSize,
        // a minimum above the maximum could never be met
        minGroupSize: Math.min(Math.max(1, options.minGroupSize ?? 1), maxGroupSize),
        minOverlapHours: Math.max(0, options.minOverlapHours ?? 0),
        optimizationStyle: options.optimizationStyle ?? OptimizationStyle.Country,
        random: randomFrom(0x5bd1e995)
    };

    // work on copies, so the students and placements that were passed in are left as they were
    const ordered = inPlacementOrder(placements.map(placement => ({ ...placement, group_id: null }) as Placement));

    const groupService = CEGroupService.getInstance();
    let groups: Group[] = Array.from({ length: groupCount }, (_, i) => {
        const group = { id: uuid(), plan_id: planId ?? undefined, name: `Group ${i + 1}`, country_count: 0, placements: [] } as unknown as Group;
        group.time_windows = groupService.createDefaultTimewindows(group);
        return group;
    });

    ordered.forEach(placement => place(groups, placement, settings));

    // Break up groups that are too small, smallest first, and try to place their students elsewhere.
    // Each round removes a group, so this always finishes.
    for (;;) {
        const tooSmall = groups.filter(group => group.placements!.length < settings.minGroupSize);
        if (tooSmall.length === 0) {
            break;
        }
        const smallest = tooSmall.reduce((best, group) => group.placements!.length < best.placements!.length ? group : best);
        groups = groups.filter(group => group !== smallest);
        const moving = inPlacementOrder(smallest.placements!);
        smallest.placements = [];
        moving.forEach(placement => place(groups, placement, settings));
    }

    groups.forEach((group, i) => group.name = `Group ${i + 1}`);
    return { groups, placements: ordered };
}

/**
 * Groups the students. With a range of group counts, every count in it is tried and the grouping with the fewest
 * students on the waitlist is kept; of those that tie, the one with the fewest groups.
 */
export function generatePlan(placements: Placement[], options: GenerationSettings = {}, planId?: Identifier | null): GeneratedPlan {
    const maxGroupSize = Math.max(1, options.maxGroupSize ?? MAX_GROUP_SIZE);
    const needed = Math.ceil(placements.length / maxGroupSize);
    const range = options.groupCountRange;
    if (!range) {
        return generateWithCount(placements, options, needed, planId);
    }
    const fewest = Math.max(0, Math.floor(range.min));
    const most = Math.max(fewest, Math.floor(range.max));
    let best: GeneratedPlan | null = null;
    let bestWaitlisted = Infinity;
    for (let count = fewest; count <= most; count++) {
        const generated = generateWithCount(placements, options, count, planId);
        const waitlisted = generated.placements.filter(placement => !placement.group_id).length;
        if (waitlisted < bestWaitlisted) {
            best = generated;
            bestWaitlisted = waitlisted;
        }
    }
    return best!;
}
