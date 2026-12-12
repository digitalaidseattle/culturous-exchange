/**
 *  ProgressToast.test.tsx
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlanProgressListener } from "../services/plan/planProgress";
import { ProgressToastProvider, progressDetail, useProgressToast } from "./ProgressToast";

type Task = (report: PlanProgressListener) => Promise<string>;

// a button that runs a task with the toast
const Runner: React.FC<{ task: Task, title?: string, onDone?: (result: string) => void, onFail?: (error: unknown) => void }> =
    ({ task, title = "Creating Plan 1", onDone, onFail }) => {
        const { track } = useProgressToast();
        return <button onClick={() => track(title, task).then(r => onDone?.(r), e => onFail?.(e))}>go</button>;
    };

/** A task that waits to be told to finish, and lets the test report progress as it goes. */
const controllable = () => {
    let report: PlanProgressListener = () => { };
    let finish: (value: string) => void = () => { };
    let fail: (error: unknown) => void = () => { };
    const task: Task = (listener) => new Promise<string>((resolve, reject) => { report = listener; finish = resolve; fail = reject; });
    return { task, report: (p: Parameters<PlanProgressListener>[0]) => act(() => report(p)), finish: (v = "ok") => act(() => finish(v)), fail: (e: unknown) => act(() => fail(e)) };
};

const toast = () => screen.queryByRole("status");
const bar = () => screen.getByRole("progressbar");

describe("ProgressToast", () => {
    afterEach(() => { vi.useRealTimers(); });

    it("is not shown until a task is tracked", () => {
        render(<ProgressToastProvider><Runner task={async () => "x"} /></ProgressToastProvider>);
        expect(toast()).toBeNull();
    });

    it("shows its title, starting at 0%, with a progress bar, in a polite live region at the top right", async () => {
        const { task } = controllable();
        render(<ProgressToastProvider><Runner task={task} /></ProgressToastProvider>);
        fireEvent.click(screen.getByText("go"));
        const region = await screen.findByRole("status");
        expect(region.getAttribute("aria-live")).toBe("polite");
        expect(screen.getByText("Creating Plan 1")).toBeTruthy();
        expect(screen.getByText("0%")).toBeTruthy();
        expect(screen.getByText("Starting")).toBeTruthy();
        expect(bar().getAttribute("aria-valuenow")).toBe("0");
        expect(bar().getAttribute("aria-label")).toBe("Creating Plan 1");
        const snackbar = region.closest(".MuiSnackbar-root")!;
        expect(snackbar.className).toContain("MuiSnackbar-anchorOriginTopRight");
    });

    it("says what is being done and how far along it is as progress is reported", async () => {
        const { task, report } = controllable();
        render(<ProgressToastProvider><Runner task={task} /></ProgressToastProvider>);
        fireEvent.click(screen.getByText("go"));
        await screen.findByRole("status");

        report({ step: "clearing", done: 12, total: 63 });
        expect(screen.getByText("Clearing the old groups: 12 of 63")).toBeTruthy();
        const clearing = Number(bar().getAttribute("aria-valuenow"));
        expect(clearing).toBeGreaterThan(5);

        report({ step: "saving", done: 30, total: 70 });
        expect(screen.getByText("Saving the groups and students: 30 of 70")).toBeTruthy();
        expect(Number(bar().getAttribute("aria-valuenow"))).toBeGreaterThan(clearing);
        expect(screen.getByText(/^\d+%$/).textContent).toBe(`${Math.round(Number(bar().getAttribute("aria-valuenow")))}%`);
    });

    it("never moves the bar backward", async () => {
        const { task, report } = controllable();
        render(<ProgressToastProvider><Runner task={task} /></ProgressToastProvider>);
        fireEvent.click(screen.getByText("go"));
        await screen.findByRole("status");
        report({ step: "saving", done: 40, total: 50 });
        const before = Number(bar().getAttribute("aria-valuenow"));
        report({ step: "saving", done: 0, total: 50 });
        expect(Number(bar().getAttribute("aria-valuenow"))).toBe(before);
    });

    it("fills and says Done when the task finishes, then goes away, and gives the task's result back", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        const { task, finish } = controllable();
        const onDone = vi.fn();
        render(<ProgressToastProvider><Runner task={task} onDone={onDone} /></ProgressToastProvider>);
        fireEvent.click(screen.getByText("go"));
        await screen.findByRole("status");
        await finish("made it");
        expect(onDone).toHaveBeenCalledWith("made it");
        expect(screen.getByText("100%")).toBeTruthy();
        expect(screen.getByText("Done")).toBeTruthy();
        expect(bar().getAttribute("aria-valuenow")).toBe("100");

        act(() => { vi.advanceTimersByTime(2000); });
        await waitFor(() => expect(toast()).toBeNull());
    });

    it("goes away at once when the task fails, and throws what the task threw, for the caller to report", async () => {
        const { task, fail } = controllable();
        const onFail = vi.fn();
        render(<ProgressToastProvider><Runner task={task} onFail={onFail} /></ProgressToastProvider>);
        fireEvent.click(screen.getByText("go"));
        await screen.findByRole("status");
        const error = new Error("offline");
        await fail(error);
        expect(onFail).toHaveBeenCalledWith(error);
        await waitFor(() => expect(toast()).toBeNull());
    });

    it("shows the newer task when a second one starts, and the older one finishing does not close it", async () => {
        const first = controllable();
        const second = controllable();
        const Two: React.FC = () => {
            const { track } = useProgressToast();
            return <>
                <button onClick={() => { track("First", first.task); }}>one</button>
                <button onClick={() => { track("Second", second.task); }}>two</button>
            </>;
        };
        render(<ProgressToastProvider><Two /></ProgressToastProvider>);
        fireEvent.click(screen.getByText("one"));
        await screen.findByText("First");
        fireEvent.click(screen.getByText("two"));
        await screen.findByText("Second");
        expect(screen.queryByText("First")).toBeNull();

        await first.finish();
        expect(screen.getByText("Second")).toBeTruthy();
        expect(screen.queryByText("Done")).toBeNull();
        // and the older one reporting does not change the newer one
        first.report({ step: "saving", done: 9, total: 10 });
        expect(bar().getAttribute("aria-valuenow")).toBe("0");
    });

    it("just runs the task, with something to report to, when there is no provider", async () => {
        const onDone = vi.fn();
        const task: Task = async (report) => { report({ step: "saving", done: 1, total: 2 }); return "plain"; };
        render(<Runner task={task} onDone={onDone} />);
        fireEvent.click(screen.getByText("go"));
        await waitFor(() => expect(onDone).toHaveBeenCalledWith("plain"));
        expect(toast()).toBeNull();
    });

    it("words a step with its count, except the grouping and steps of one", () => {
        expect(progressDetail({ step: "saving", done: 3, total: 9 })).toBe("Saving the groups and students: 3 of 9");
        expect(progressDetail({ step: "grouping", done: 0, total: 1 })).toBe("Building the groups");
        expect(progressDetail({ step: "preparing", done: 1, total: 1 })).toBe("Preparing the plan");
    });
});
