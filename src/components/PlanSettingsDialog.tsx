/**
 *  PlanSettingsDialog.tsx
 *
 *  The settings of an existing plan: the least shared time, the range of group sizes and the range
 *  of the number of groups, with a preview of the groups they would make (the numbers of groups, students and
 *  waitlisted students, and the three charts), as in the Create New Plan window. "Update plan" is
 *  what regroups the plan's students and saves it; Cancel leaves the plan as it is.
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from "@mui/material";
import React, { useMemo, useState } from "react";
import { OptimizationStyle, Plan } from "../api/types";
import { planStats } from "../services/plan/planStats";
import { MAX_GROUP_SIZE, OPTIMIZATION_STYLES, UI_STRINGS } from '../constants';
import { GenerationSliders } from "./PlanGenerationControls";
import { DEFAULT_OPTIMIZATION_STYLE, defaultGroupCountRange, GENERATION_DEFAULTS, GenerationChoice, LARGEST_GROUP_SIZE, SMALLEST_GROUP_SIZE, useGenerationControls } from "./useGenerationControls";
import { PlanSummary } from "./PlanSummary";

interface Props {
  plan: Plan;
  isOpen: boolean;
  onClose: () => void;
  /** regroups and saves the plan with these settings; the window stays open, working, until it is done */
  onSubmit: (settings: GenerationChoice) => Promise<void> | void;
}

const within = (count: number, range: { min: number, max: number }) => count >= range.min && count <= range.max;

/** What the window shows while it is open. It is only mounted then, so each time it opens it starts from the plan's own settings. */
const PlanSettingsContent: React.FC<Omit<Props, 'isOpen'>> = ({ plan, onClose, onSubmit }) => {
  const [updating, setUpdating] = useState<boolean>(false);

  // the students as they are placed now; the preview groups them afresh
  const placements = useMemo(() => plan.placements ?? [], [plan.placements]);
  const currentStats = useMemo(() => planStats(plan), [plan]);
  const maxGroupSize = Math.min(Math.max(plan.group_size ?? MAX_GROUP_SIZE, SMALLEST_GROUP_SIZE), LARGEST_GROUP_SIZE);
  const controls = useGenerationControls(
    placements,
    {
      maxGroupSize,
      // the plan's own number of groups, unless it is within the range the slider starts at anyway
      groupCountRange: plan.groups.length > 0 && !within(plan.groups.length, defaultGroupCountRange(placements.length, Math.min(GENERATION_DEFAULTS.minGroupSize, maxGroupSize), maxGroupSize))
        ? { min: plan.groups.length, max: plan.groups.length }
        : undefined,
      // a plan with a style this version does not know starts from the default
      optimizationStyle: OPTIMIZATION_STYLES.some(style => style.value === plan.optimization_style) ? plan.optimization_style : DEFAULT_OPTIMIZATION_STYLE
    },
    currentStats);
  const busy = updating;

  const handleUpdate = async () => {
    if (busy) {
      return;
    }
    setUpdating(true);
    try {
      await onSubmit({
        minOverlapHours: controls.minOverlapHours,
        minGroupSize: controls.minGroupSize,
        maxGroupSize: controls.maxGroupSize,
        groupCountRange: controls.groupCountRange,
        optimizationStyle: controls.optimizationStyle
      });
    } finally {
      setUpdating(false);
    }
  };

  return (
    <>
      <DialogTitle id="plan-settings-title">{UI_STRINGS.PLAN_SETTINGS_TITLE}</DialogTitle>
      <DialogContent>
        <Stack gap={3} sx={{ paddingTop: 1 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{UI_STRINGS.NEW_PLAN_PREVIEW}</Typography>
            <Typography variant="caption" color="text.secondary">
              {controls.showingCurrent ? UI_STRINGS.PLAN_SETTINGS_CURRENT_HELP : UI_STRINGS.PLAN_SETTINGS_PREVIEW_HELP}
            </Typography>
          </Box>
          <PlanSummary stats={controls.stats} />
          <GenerationSliders controls={controls} disabled={busy} />
          <TextField
            select
            size="small"
            label={UI_STRINGS.GENERATION_METHOD}
            value={controls.optimizationStyle}
            disabled={busy}
            onChange={(event) => controls.setOptimizationStyle(event.target.value as OptimizationStyle)}
            sx={{ maxWidth: 280 }}>
            {OPTIMIZATION_STYLES.map(style => <MenuItem key={style.value} value={style.value}>{style.label}</MenuItem>)}
          </TextField>
          <Typography variant="caption" color="text.secondary">{UI_STRINGS.PLAN_SETTINGS_WARNING}</Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ padding: '8px 24px 16px' }}>
        <Button onClick={onClose} disabled={busy}>{UI_STRINGS.CANCEL}</Button>
        <Button
          variant="contained"
          disabled={busy}
          startIcon={updating ? <CircularProgress size={16} color="inherit" /> : undefined}
          onClick={handleUpdate}>
          {updating ? UI_STRINGS.UPDATING_PLAN : UI_STRINGS.UPDATE_PLAN}
        </Button>
      </DialogActions>
    </>
  );
};

const PlanSettingsDialog: React.FC<Props> = ({ isOpen, onClose, onSubmit, plan }) => {
  // a new one for each time the window opens, so the contents start again from the plan's settings
  const [session, setSession] = useState<number>(0);
  const [wasOpen, setWasOpen] = useState<boolean>(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setSession(session + 1);
    }
  }
  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      fullWidth
      // wide enough for the preview to be laid out as a plan card is: the totals to the left of the two charts side by side
      maxWidth="lg"
      aria-labelledby="plan-settings-title">
      <PlanSettingsContent key={session} plan={plan} onClose={onClose} onSubmit={onSubmit} />
    </Dialog>
  );
};

export default PlanSettingsDialog;
