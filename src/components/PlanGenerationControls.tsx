/**
 *  PlanGenerationControls.tsx
 *
 *  What the Create New Plan window and the plan settings window share: the sliders for the settings
 *  that decide how students are grouped (the least shared time, the range of group sizes and the
 *  range of the number of groups). The state, including the preview of the groups the settings would make, is
 *  in `useGenerationControls`; `GenerationSliders` draws the sliders.
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { Box, Slider, Stack, Typography } from "@mui/material";
import { UI_STRINGS } from "../constants";
import { formatNumber } from "../services/plan/planStats";
import { GenerationControls, groupCountText, groupSizeText, LARGEST_GROUP_SIZE, MAX_MIN_OVERLAP_HOURS, SMALLEST_GROUP_SIZE } from "./useGenerationControls";

/** Sliders with more steps than this have no mark at each step, which would run together. */
const MOST_MARKS = 20;

/** A slider with its name and current value above it. A list of values makes a slider with a thumb for each. */
const Setting: React.FC<{
    label: string,
    valueText: string,
    sliderLabels: string[],
    value: number | number[],
    min: number,
    max: number,
    step: number,
    disabled: boolean,
    onChange: (value: number | number[]) => void
}> = ({ label, valueText, sliderLabels, value, min, max, step, disabled, onChange }) => (
    <Box>
        <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={1}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{label}</Typography>
            <Typography variant="body2">{valueText}</Typography>
        </Stack>
        <Slider
            getAriaLabel={(index) => sliderLabels[index] ?? sliderLabels[0]}
            value={value}
            min={min}
            max={max}
            step={step}
            marks={max - min <= MOST_MARKS}
            disableSwap
            disabled={disabled}
            onChange={(_event, newValue) => onChange(newValue)} />
    </Box>
);

/** The sliders, with the help text under them. */
export const GenerationSliders: React.FC<{ controls: GenerationControls, disabled: boolean }> =
    ({ controls, disabled }) => {
        const { minOverlapHours, minGroupSize, maxGroupSize, groupCountRange: groupCountValue, maxGroupCount } = controls;
        return (
            <Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', columnGap: 4, rowGap: 1 }}>
                    <Setting
                        label={UI_STRINGS.MIN_OVERLAP_LABEL}
                        valueText={minOverlapHours === 0
                            ? UI_STRINGS.NO_MINIMUM
                            : `${formatNumber(minOverlapHours)} ${minOverlapHours === 1 ? UI_STRINGS.UNIT_HOUR : UI_STRINGS.HOURS}`}
                        sliderLabels={[UI_STRINGS.MIN_OVERLAP_LABEL]}
                        value={minOverlapHours}
                        min={0}
                        max={MAX_MIN_OVERLAP_HOURS}
                        step={0.5}
                        disabled={disabled}
                        onChange={(value) => controls.setMinOverlapHours(value as number)} />
                    <Setting
                        label={UI_STRINGS.GROUP_SIZE_LABEL}
                        valueText={groupSizeText(minGroupSize, maxGroupSize)}
                        sliderLabels={[UI_STRINGS.MIN_GROUP_SIZE_LABEL, UI_STRINGS.MAX_GROUP_SIZE_LABEL]}
                        value={[minGroupSize, maxGroupSize]}
                        min={SMALLEST_GROUP_SIZE}
                        max={LARGEST_GROUP_SIZE}
                        step={1}
                        disabled={disabled}
                        onChange={(value) => {
                            const [least, most] = value as number[];
                            controls.setGroupSizeRange(least, most);
                        }} />
                    <Setting
                        label={UI_STRINGS.GROUP_COUNT_LABEL}
                        valueText={groupCountText(groupCountValue.min, groupCountValue.max)}
                        sliderLabels={[UI_STRINGS.MIN_GROUP_COUNT_LABEL, UI_STRINGS.MAX_GROUP_COUNT_LABEL]}
                        value={[groupCountValue.min, groupCountValue.max]}
                        min={1}
                        max={maxGroupCount}
                        step={1}
                        disabled={disabled || maxGroupCount === 1}
                        onChange={(value) => {
                            const [fewest, most] = value as number[];
                            controls.setGroupCountRange(fewest, most);
                        }} />
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', marginTop: 1 }}>
                    {UI_STRINGS.NEW_PLAN_HELP}
                </Typography>
            </Box>
        );
    };
