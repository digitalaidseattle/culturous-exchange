/**
 *  useGenerationControls.ts
 *
 *  The state and the work behind the plan generation controls (see PlanGenerationControls): the
 *  settings, and the preview of the grouping they would make.
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { useMemo, useState } from "react";
import { OptimizationStyle, Placement, Plan } from "../api/types";
import { MAX_GROUP_SIZE, UI_STRINGS } from "../constants";
import { generatePlan, GroupCountRange } from "../services/plan/planGeneration";
import { PlanStats, planStats } from "../services/plan/planStats";

/** The most hours of overlap that can be asked for. */
export const MAX_MIN_OVERLAP_HOURS = 8;

/** The ends of the group size slider: the smallest group that can be asked for, and the largest. A group is at least three students. */
export const SMALLEST_GROUP_SIZE = 3;
export const LARGEST_GROUP_SIZE = 15;

/** The placement style a plan has until another is chosen. */
export const DEFAULT_OPTIMIZATION_STYLE = OptimizationStyle.Country;

export const GENERATION_DEFAULTS = { minOverlapHours: 0, minGroupSize: SMALLEST_GROUP_SIZE, maxGroupSize: MAX_GROUP_SIZE };

/** The most groups the number of groups can be: a third of the students, rounded up, as a group is at least three students. */
export const mostGroups = (students: number) => Math.max(1, Math.ceil(students / SMALLEST_GROUP_SIZE));

/** How many groups it takes to seat everyone at the largest size; what the number of groups is until it is asked for. */
export const groupsNeeded = (students: number, maxGroupSize: number) => Math.max(1, Math.ceil(students / Math.max(1, maxGroupSize)));

/** The settings that make a grouping. */
export type GenerationChoice = {
    minOverlapHours: number,
    minGroupSize: number,
    maxGroupSize: number,
    /** the least and the most groups to make; nothing means enough for everyone at the largest size */
    groupCountRange?: GroupCountRange,
    /** how students are placed when more than one group fits; see OPTIMIZATION_STYLES */
    optimizationStyle?: OptimizationStyle
};

export type GenerationControls = Omit<GenerationChoice, 'optimizationStyle'> & {
    optimizationStyle: OptimizationStyle,
    /** what the grouping would look like; or, until a setting is changed, the stats given as the current ones */
    stats: PlanStats,
    /** whether `stats` are still the current ones */
    showingCurrent: boolean,
    /** how many students there are to group */
    studentCount: number,
    /** the range of the number of groups the slider shows: the one asked for, or the number it takes to seat everyone at the largest size */
    groupCountValue: GroupCountRange,
    /** the most groups the slider goes to: a third of the students, rounded up (see mostGroups) */
    maxGroupCount: number,
    setMinOverlapHours: (hours: number) => void,
    setGroupSizeRange: (min: number, max: number) => void,
    setGroupCountRange: (min: number, max: number) => void,
    setOptimizationStyle: (style: OptimizationStyle) => void
};

/**
 * `placements` are the students to group; any group they are in is ignored. A plan that already
 * has groups passes its `current` stats, which are what the preview shows until the settings are touched:
 * its own settings are not all saved with it, so grouping afresh could not match it.
 */
export function useGenerationControls(
    placements: Placement[], initial: Partial<GenerationChoice> = {}, current?: PlanStats
): GenerationControls {
    const [minOverlapHours, setMinOverlapHours] = useState<number>(initial.minOverlapHours ?? GENERATION_DEFAULTS.minOverlapHours);
    const [minGroupSize, setMinGroupSize] = useState<number>(initial.minGroupSize ?? GENERATION_DEFAULTS.minGroupSize);
    const [maxGroupSize, setMaxGroupSize] = useState<number>(initial.maxGroupSize ?? GENERATION_DEFAULTS.maxGroupSize);
    const [optimizationStyle, setOptimizationStyle] = useState<OptimizationStyle>(initial.optimizationStyle ?? DEFAULT_OPTIMIZATION_STYLE);
    // the numbers of groups asked for; nothing until they are, and again when the largest group size changes, as it then takes a different number
    const [groupCountRange, setGroupCountRangeChoice] = useState<GroupCountRange | undefined>(initial.groupCountRange);
    const [touched, setTouched] = useState<boolean>(false);
    const maxGroupCount = mostGroups(placements.length);
    const needed = Math.min(groupsNeeded(placements.length, maxGroupSize), maxGroupCount);
    const groupCountValue: GroupCountRange = groupCountRange
        ? { min: Math.min(groupCountRange.min, maxGroupCount), max: Math.min(groupCountRange.max, maxGroupCount) }
        : { min: needed, max: needed };
    // what is passed to the grouping: nothing, until a range is asked for
    const asked = groupCountRange !== undefined;
    const fewestAsked = groupCountValue.min;
    const mostAsked = groupCountValue.max;
    const groupCountAsked = useMemo(() => asked ? { min: fewestAsked, max: mostAsked } : undefined, [asked, fewestAsked, mostAsked]);

    // The grouping the settings give
    const stats = useMemo(() => {
        const generated = generatePlan(placements, { maxGroupSize, groupCountRange: groupCountAsked, minOverlapHours, minGroupSize, optimizationStyle });
        return planStats({ groups: generated.groups, placements: generated.placements } as unknown as Plan);
    }, [placements, minOverlapHours, minGroupSize, maxGroupSize, groupCountAsked, optimizationStyle]);

    const changed = () => setTouched(true);

    return {
        minOverlapHours, minGroupSize, maxGroupSize, groupCountRange: groupCountAsked, optimizationStyle,
        stats: !touched && current ? current : stats,
        showingCurrent: !touched && Boolean(current),
        studentCount: placements.length,
        groupCountValue,
        maxGroupCount,
        setMinOverlapHours: (hours) => { setMinOverlapHours(hours); changed(); },
        setGroupSizeRange: (min, max) => {
            setMinGroupSize(min);
            if (max !== maxGroupSize) {
                setMaxGroupSize(max);
                setGroupCountRangeChoice(undefined);
            }
            changed();
        },
        setGroupCountRange: (min, max) => { setGroupCountRangeChoice({ min, max }); changed(); },
        setOptimizationStyle: (style) => { setOptimizationStyle(style); changed(); }
    };
}

/** The group size range in words: "5 to 10 students", "Up to 10 students", "Exactly 6 students". */
export const groupSizeText = (min: number, max: number) => {
    const students = (count: number) => `${count} ${count === 1 ? UI_STRINGS.UNIT_STUDENT : UI_STRINGS.UNIT_STUDENTS}`;
    if (min === max) {
        return `${UI_STRINGS.EXACTLY} ${students(max)}`;
    }
    return min === SMALLEST_GROUP_SIZE
        ? `${UI_STRINGS.UP_TO} ${students(max)}`
        : `${min} ${UI_STRINGS.TO} ${students(max)}`;
};

/** The range of the number of groups in words: "5 to 8 groups", "Up to 8 groups", "Exactly 7 groups". */
export const groupCountText = (min: number, max: number) => {
    const groups = (count: number) => `${count} ${count === 1 ? UI_STRINGS.UNIT_GROUP : UI_STRINGS.UNIT_GROUPS}`;
    if (min === max) {
        return `${UI_STRINGS.EXACTLY} ${groups(max)}`;
    }
    return min === 1
        ? `${UI_STRINGS.UP_TO} ${groups(max)}`
        : `${min} ${UI_STRINGS.TO} ${groups(max)}`;
};
