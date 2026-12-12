/**
 *  ProgressToast.tsx
 *
 *  A floating toast, at the top right of the screen, that shows how far along making or updating a
 *  plan is: what it is doing now, how many of its steps are done, and a bar that fills as they are.
 *  It sits above the windows and stays over the page when the plan opens. `ProgressToastProvider`
 *  is mounted once, around the app; `useProgressToast().track` shows it for the length of a task.
 *  Where there is no provider (in tests, say) `track` just runs the task.
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { Box, LinearProgress, Paper, Snackbar, Typography } from "@mui/material";
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { UI_STRINGS } from "../constants";
import { overallProgress, PlanProgress, PlanProgressListener, PlanStep } from "../services/plan/planProgress";

/** How long the toast stays, full, once the task is done. */
const DONE_SHOWN_MS = 1500;

const STEP_LABELS: Record<PlanStep, string> = {
    preparing: UI_STRINGS.PROGRESS_PREPARING,
    clearing: UI_STRINGS.PROGRESS_CLEARING,
    grouping: UI_STRINGS.PROGRESS_GROUPING,
    saving: UI_STRINGS.PROGRESS_SAVING
};

type ToastState = { title: string, fraction: number, detail: string, finished: boolean };

type ProgressToastApi = {
    /** Shows the toast while `task` runs, and hands the task what to call as it makes progress. Gives back what the task gives back, or throws what it throws. */
    track: <T>(title: string, task: (report: PlanProgressListener) => Promise<T>) => Promise<T>
};

const ProgressToastContext = createContext<ProgressToastApi>({
    track: (_title, task) => task(() => { })
});

export const useProgressToast = () => useContext(ProgressToastContext);

/** The words under the title: what is being done, and how many of its steps are finished. */
export const progressDetail = (progress: PlanProgress) =>
    progress.step === 'grouping' || progress.total <= 1
        ? STEP_LABELS[progress.step]
        : `${STEP_LABELS[progress.step]}: ${progress.done} ${UI_STRINGS.COMPARED_OF} ${progress.total}`;

export const ProgressToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [state, setState] = useState<ToastState | null>(null);
    // the task the toast is for, so that a task that finishes late does not close the toast of a later one
    const current = useRef<number>(0);
    const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const track = useCallback(async <T,>(title: string, task: (report: PlanProgressListener) => Promise<T>): Promise<T> => {
        const mine = ++current.current;
        if (hideTimer.current) {
            clearTimeout(hideTimer.current);
            hideTimer.current = null;
        }
        setState({ title, fraction: 0, detail: UI_STRINGS.PROGRESS_STARTING, finished: false });
        try {
            const result = await task((progress) => {
                if (current.current === mine) {
                    // the bar only ever moves forward
                    setState(before => before && ({
                        ...before,
                        fraction: Math.max(before.fraction, overallProgress(progress)),
                        detail: progressDetail(progress)
                    }));
                }
            });
            if (current.current === mine) {
                setState(before => before && ({ ...before, fraction: 1, detail: UI_STRINGS.PROGRESS_DONE, finished: true }));
                hideTimer.current = setTimeout(() => setState(null), DONE_SHOWN_MS);
            }
            return result;
        } catch (error) {
            // the one who asked reports what went wrong
            if (current.current === mine) {
                setState(null);
            }
            throw error;
        }
    }, []);

    const api = useMemo(() => ({ track }), [track]);

    return (
        <ProgressToastContext.Provider value={api}>
            {children}
            <Snackbar
                open={state !== null}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                // below the app bar, so that its buttons stay clear
                sx={{ top: { xs: 64, sm: 72 } }}>
                <Paper
                    role="status"
                    aria-live="polite"
                    elevation={6}
                    sx={{ width: 320, maxWidth: 'calc(100vw - 32px)', padding: 2 }}>
                    {state &&
                        <>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{state.title}</Typography>
                                <Typography variant="body2" color="text.secondary">{Math.round(100 * state.fraction)}%</Typography>
                            </Box>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', minHeight: '1.5em' }}>{state.detail}</Typography>
                            <LinearProgress
                                aria-label={state.title}
                                variant="determinate"
                                value={100 * state.fraction}
                                color={state.finished ? 'success' : 'primary'}
                                sx={{ marginTop: 1, height: 6, borderRadius: 3 }} />
                        </>}
                </Paper>
            </Snackbar>
        </ProgressToastContext.Provider>
    );
};
