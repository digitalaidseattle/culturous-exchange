/**
 *  NewPlanPanel.tsx
 *
 *  The contents of the "Create New Plan" window, with its title and buttons, so the same
 *  panel can be the whole of that window (NewPlanDialog) or one step of the Create Cohort
 *  window. It shows the cohort and asks for a name, a minimum overlap, a range of group
 *  sizes and a range of the number of groups, and shows what the plan would look like as the settings
 *  change: the numbers of groups, students and waitlisted students, and the three charts of
 *  group size, countries per group and time overlap per group. The preview is the real grouping
 *  run in memory on the cohort's students, so the plan that "Create plan" makes comes out the
 *  same. Nothing is saved until "Create plan" is pressed, and then the window closes at once and the
 *  user is taken to the cohort's plans, where a progress toast follows the plan being made (see
 *  ProgressToast) and the new plan appears when it is done.
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { RefreshContext, useNotifications } from "@digitalaidseattle/core";
import {
    Box,
    Button,
    CircularProgress,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography
} from "@mui/material";
import { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Cohort, Placement } from "../api/types";
import { UI_STRINGS } from "../constants";
import { CECohortService } from "../services/cohort/ceCohortService";
import { nextDefaultPlanName } from "../services/plan/planNaming";
import { GenerationSliders } from "./PlanGenerationControls";
import { useProgressToast } from "./ProgressToast";
import { useGenerationControls } from "./useGenerationControls";
import { PlanSummary } from "./PlanSummary";

/** The cohort's page, on its plans (the first tab): where Create plan leaves the user. */
const cohortPlansPath = (cohort: Cohort) => `/cohort/${cohort.id}?tab=0`;

/** `onClose` is what Cancel does, and what happens as soon as Create plan is pressed: the plan is then made with the window gone. */
export const NewPlanPanel = (props: { cohort: Cohort, onClose: () => void }) => {
    const { cohort, onClose } = props;
    const navigate = useNavigate();
    const notifications = useNotifications();
    const progressToast = useProgressToast();
    const { setRefresh } = useContext(RefreshContext);

    // the name the user typed, or null until they type one, when the plan is named "Plan N" after the cohort's other plans
    const [typedName, setTypedName] = useState<string | null>(null);
    const name = typedName ?? nextDefaultPlanName(cohort.plans);
    const [creating, setCreating] = useState<boolean>(false);
    // One placement for each enrolled student, as the plan will have
    const placements = useMemo(
        () => (cohort.enrollments ?? [])
            .filter(enrollment => enrollment.student)
            .map(enrollment => ({
                plan_id: 'preview',
                student_id: enrollment.student_id,
                anchor: enrollment.student!.anchor || false,
                priority: 0,
                student: enrollment.student
            }) as Placement),
        [cohort]);

    // the settings, and the grouping they would give
    const controls = useGenerationControls(placements);
    const { minOverlapHours, minGroupSize, maxGroupSize, groupCountRange, stats } = controls;
    const busy = creating;

    const trimmedName = name.trim();
    const canCreate = trimmedName.length > 0 && !busy;

    const handleCreate = async () => {
        if (!canCreate) {
            return;
        }
        // pressed once: the window takes a moment to leave, and a second press would make a second plan
        setCreating(true);
        // The plan is made in the background: the window closes at once, and the toast shows how far along it is.
        // What is made is what the preview showed, so the settings are read now, before the window goes away.
        const making = progressToast.track(`${UI_STRINGS.PROGRESS_CREATING_PLAN} ${trimmedName}`, report =>
            CECohortService.getInstance().createPlan(cohort, {
                name: trimmedName,
                minOverlapHours,
                minGroupSize,
                maxGroupSize,
                groupCountRange
            }, report));
        onClose();
        navigate(cohortPlansPath(cohort));
        try {
            const plan = await making;
            notifications.success(`Plan ${plan.name} created.`);
            // the cohort page reads its plans again, which brings the new plan into the list; a new number each time, since
            // this panel is gone by now and cannot know what the page's count has reached
            setRefresh(Date.now());
        } catch (error) {
            console.error('Could not create plan.', error);
            notifications.error(`Could not create plan. ${error instanceof Error ? error.message : error}`);
            setRefresh(Date.now());
        }
    };

    return (
        <>
            <DialogTitle>{UI_STRINGS.CREATE_NEW_PLAN}</DialogTitle>
            <DialogContent>
                <Stack gap={3} sx={{ paddingTop: 1 }}>
                    {/* the cohort the plan is for, shown to the left of the plan's name; the two fields line up */}
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                        <TextField
                            label={UI_STRINGS.COHORT_LABEL}
                            sx={{ flex: '1 1 180px', minWidth: 0 }}
                            value={cohort.name ?? ''}
                            slotProps={{
                                input: { readOnly: true, sx: { bgcolor: 'action.hover' } },
                                htmlInput: { tabIndex: -1 }
                            }} />
                        <TextField
                            autoFocus
                            label={UI_STRINGS.PLAN_NAME_LABEL}
                            sx={{ flex: '2 1 280px', minWidth: 0 }}
                            value={name}
                            disabled={busy}
                            onChange={(event) => setTypedName(event.target.value)} />
                    </Box>

                    <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{UI_STRINGS.NEW_PLAN_PREVIEW}</Typography>
                        <Typography variant="caption" color="text.secondary">
                            {placements.length === 0 ? UI_STRINGS.NEW_PLAN_NO_STUDENTS : UI_STRINGS.NEW_PLAN_PREVIEW_HELP}
                        </Typography>
                    </Box>
                    <PlanSummary stats={stats} />

                    <GenerationSliders controls={controls} disabled={busy} />

                </Stack>
            </DialogContent>
            <DialogActions sx={{ padding: '8px 24px 16px' }}>
                <Button onClick={onClose} disabled={busy}>{UI_STRINGS.CANCEL}</Button>
                <Button
                    variant="contained"
                    disabled={!canCreate}
                    startIcon={creating ? <CircularProgress size={16} color="inherit" /> : undefined}
                    onClick={handleCreate}>
                    {creating ? UI_STRINGS.CREATING_PLAN : UI_STRINGS.CREATE_PLAN}
                </Button>
            </DialogActions>
        </>
    );
};
