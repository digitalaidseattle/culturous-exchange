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

/** What a plan starts with: at least 2 hours shared by each group, and groups of 6 to 10 students. */
export const GENERATION_DEFAULTS = { minOverlapHours: 2, minGroupSize: 6, maxGroupSize: MAX_GROUP_SIZE };

/** The most groups the number of groups can be: a third of the students, rounded up, as a group is at least three students. */
export const mostGroups = (students: number) => Math.max(1, Math.ceil(students / SMALLEST_GROUP_SIZE));

/** How many groups it takes to seat everyone at the largest size; what the number of groups is until it is asked for. */
export const groupsNeeded = (students: number, maxGroupSize: number) => Math.max(1, Math.ceil(students / Math.max(1, maxGroupSize)));

/**
 * The range of the number of groups until one is asked for: from the number it takes to seat everyone at the
 * largest size (the students divided by it, rounded up) to the number of groups of the smallest size the students
 * can fill (the students divided by it, rounded down). 63 students at 6 to 10 per group: 7 to 10 groups.
 */
export const defaultGroupCountRange = (students: number, minGroupSize: number, maxGroupSize: number): GroupCountRange => {
    const most = mostGroups(students);
    const fewest = Math.min(groupsNeeded(students, maxGroupSize), most);
    return { min: fewest, max: Math.min(Math.max(fewest, Math.floor(students / Math.max(1, minGroupSize))), most) };
};

/** The settings that make a grouping. */
export type GenerationChoice = {
    minOverlapHours: number,
    minGroupSize: number,
    maxGroupSize: number,
    /** the least and the most groups to make; nothing means the range from defaultGroupCountRange */
    groupCountRange?: GroupCountRange,
    /** how students are placed when more than one group fits; see OPTIMIZATION_STYLES */
    optimizationStyle?: OptimizationStyle
};

export type GenerationControls = Omit<GenerationChoice, 'optimizationStyle' | 'groupCountRange'> & {
    optimizationStyle: OptimizationStyle,
    /** the range of the number of groups to make: the one asked for, or the default for the group sizes */
    groupCountRange: GroupCountRange,
    /** what the grouping would look like; or, until a setting is changed, the stats given as the current ones */
    stats: PlanStats,
    /** whether `stats` are still the current ones */
    showingCurrent: boolean,
    /** how many students there are to group */
    studentCount: number,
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
    const [maxGroupSize, setMaxGroupSize] = useState<number>(initial.maxGroupSize ?? GENERATION_DEFAULTS.maxGroupSize);
    // never more than the largest size, which a plan made with a smaller one asks for
    const [minGroupSize, setMinGroupSize] = useState<number>(Math.min(initial.minGroupSize ?? GENERATION_DEFAULTS.minGroupSize, initial.maxGroupSize ?? GENERATION_DEFAULTS.maxGroupSize));
    const [optimizationStyle, setOptimizationStyle] = useState<OptimizationStyle>(initial.optimizationStyle ?? DEFAULT_OPTIMIZATION_STYLE);
    // the numbers of groups asked for; nothing until they are, and again when the group sizes change, as they then take a different number
    const [groupCountRange, setGroupCountRangeChoice] = useState<GroupCountRange | undefined>(initial.groupCountRange);
    const [touched, setTouched] = useState<boolean>(false);
    const maxGroupCount = mostGroups(placements.length);
    const standard = defaultGroupCountRange(placements.length, minGroupSize, maxGroupSize);
    const fewest = groupCountRange ? Math.min(groupCountRange.min, maxGroupCount) : standard.min;
    const most = groupCountRange ? Math.min(groupCountRange.max, maxGroupCount) : standard.max;
    const groupCountValue = useMemo<GroupCountRange>(() => ({ min: fewest, max: most }), [fewest, most]);

    // The grouping the settings give
    const stats = useMemo(() => {
        const generated = generatePlan(placements, { maxGroupSize, groupCountRange: groupCountValue, minOverlapHours, minGroupSize, optimizationStyle });
        return planStats({ groups: generated.groups, placements: generated.placements } as unknown as Plan);
    }, [placements, minOverlapHours, minGroupSize, maxGroupSize, groupCountValue, optimizationStyle]);

    const changed = () => setTouched(true);

    return {
        minOverlapHours, minGroupSize, maxGroupSize, groupCountRange: groupCountValue, optimizationStyle,
        stats: !touched && current ? current : stats,
        showingCurrent: !touched && Boolean(current),
        studentCount: placements.length,
        maxGroupCount,
        setMinOverlapHours: (hours) => { setMinOverlapHours(hours); changed(); },
        setGroupSizeRange: (min, max) => {
            if (min !== minGroupSize || max !== maxGroupSize) {
                setGroupCountRangeChoice(undefined);
            }
            setMinGroupSize(min);
            setMaxGroupSize(max);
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
