/**
 *  PlanSettingsDialog.test.tsx
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const notifications = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@digitalaidseattle/core", () => ({ useNotifications: () => notifications }));

import { Placement, Plan, Student, TimeWindow } from "../api/types";
import { CETimeWindowService, DEFAULT_TIMEZONE } from "../services/time/ceTimeWindowService";
import PlanSettingsDialog from "./PlanSettingsDialog";

const service = CETimeWindowService.getInstance();
const window = (day: 0 | 1 | 2) => ({
    start_date_time: service.localTimeToUTC(day, "07:00:00", DEFAULT_TIMEZONE),
    end_date_time: service.localTimeToUTC(day, "22:00:00", DEFAULT_TIMEZONE)
}) as TimeWindow;

const placement = (id: string, group_id: string | null): Placement =>
    ({ plan_id: "p", student_id: id, group_id, anchor: false, priority: 0, student: { id, name: id, country: "Kenya", anchor: false, timeWindows: [window(0), window(1), window(2)] } as Student }) as Placement;

// twelve students free all weekend, as they sit in a plan already grouped in threes: four groups
const planOf = (group_size?: number) => {
    const placements = Array.from({ length: 12 }, (_, i) => placement(`s${String(i).padStart(2, "0")}`, `g${i % 4}`));
    const groups = [0, 1, 2, 3].map(i => ({ id: `g${i}`, name: `Group ${i + 1}`, time_windows: [], placements: placements.filter(p => p.group_id === `g${i}`) }));
    return { id: "p", name: "Plan", group_size, groups, placements } as unknown as Plan;
};

const slider = (name: string) => screen.getByRole("slider", { name }) as HTMLInputElement;
const total = (label: string) => Number(screen.getByText(label).previousElementSibling!.textContent);
const button = (name: RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;

const renderDialog = (props: Partial<React.ComponentProps<typeof PlanSettingsDialog>> = {}) => {
    const handlers = { onClose: vi.fn(), onSubmit: vi.fn().mockResolvedValue(undefined) };
    render(<PlanSettingsDialog plan={planOf(6)} isOpen {...handlers} {...props} />);
    return handlers;
};

describe("PlanSettingsDialog", () => {
    beforeEach(() => { vi.clearAllMocks(); });

    it("has the generation sliders, starting from the plan's group size", () => {
        renderDialog();
        expect(screen.getByRole("heading", { name: "Plan settings" })).toBeTruthy();
        expect(slider("Minimum overlap").value).toBe("2");
        // never more than the plan's largest group
        expect(slider("Minimum group size").value).toBe("6");
        expect(slider("Maximum group size").value).toBe("6");
    });

    it("has a Number of groups range slider, starting from the plan's own number of groups", () => {
        renderDialog();
        // twelve students in groups of at most six would take two groups, but the plan has four
        expect(slider("Fewest groups").value).toBe("4");
        expect(slider("Most groups").value).toBe("4");
        // and a group is at least three students, so there can be at most four
        expect(slider("Most groups").max).toBe("4");
        expect(screen.getByText("Exactly 4 groups")).toBeTruthy();
    });

    it("starts the number of groups at the usual range when the plan has a number within it", () => {
        const plan = planOf(6);
        // two groups of six
        plan.groups = plan.groups.slice(0, 2);
        plan.placements.forEach((p, i) => { p.group_id = `g${i % 2}`; });
        plan.groups.forEach(g => { g.placements = plan.placements.filter(p => p.group_id === g.id); });
        renderDialog({ plan });
        expect(slider("Fewest groups").value).toBe("2");
        expect(slider("Most groups").value).toBe("2");
        // so it follows the group sizes
        fireEvent.change(slider("Minimum group size"), { target: { value: 3 } });
        fireEvent.change(slider("Maximum group size"), { target: { value: 4 } });
        expect(slider("Fewest groups").value).toBe("3");
        expect(slider("Most groups").value).toBe("4");
    });

    it("shows the groups a different number would make, as the preview", () => {
        renderDialog();
        fireEvent.change(slider("Minimum group size"), { target: { value: 3 } });
        fireEvent.change(slider("Fewest groups"), { target: { value: 3 } });
        fireEvent.change(slider("Most groups"), { target: { value: 3 } });
        expect(total("Groups")).toBe(3);
        expect(total("Students")).toBe(12);
        expect(screen.queryByText(/This is the plan as it is now/)).toBeNull();
        fireEvent.change(slider("Fewest groups"), { target: { value: 1 } });
        fireEvent.change(slider("Most groups"), { target: { value: 1 } });
        expect(total("Groups")).toBe(1);
        expect(total("Waitlisted students")).toBe(6);
    });

    it("has the summary stats, first of the plan as it is now", () => {
        renderDialog();
        expect(total("Groups")).toBe(4);
        expect(total("Students")).toBe(12);
        expect(total("Waitlisted students")).toBe(0);
        expect(screen.getByText(/This is the plan as it is now/)).toBeTruthy();
    });

    it("shows the groups the settings would make once a setting is changed", () => {
        renderDialog();
        // twelve free students in groups of at most seven: two groups, nobody waitlisted
        fireEvent.change(slider("Maximum group size"), { target: { value: 7 } });
        expect(total("Groups")).toBe(2);
        expect(total("Students")).toBe(12);
        fireEvent.change(slider("Minimum group size"), { target: { value: 3 } });
        fireEvent.change(slider("Maximum group size"), { target: { value: 4 } });
        expect(total("Groups")).toBe(3);
        expect(screen.queryByText(/This is the plan as it is now/)).toBeNull();
        expect(screen.getByText(/Updates as you change the settings/)).toBeTruthy();
    });

    it("has Cancel and Update plan, and no Optimize", () => {
        renderDialog();
        expect(button(/^cancel$/i)).toBeTruthy();
        expect(screen.queryByRole("button", { name: /optimize/i })).toBeNull();
        expect(button(/^update plan$/i)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
    });

    it("Cancel closes without updating", () => {
        const { onClose, onSubmit } = renderDialog();
        fireEvent.click(button(/^cancel$/i));
        expect(onClose).toHaveBeenCalled();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it("Update plan hands over the settings, and stays busy until done", async () => {
        let finish: () => void = () => { };
        const onSubmit = vi.fn().mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
        renderDialog({ onSubmit });
        fireEvent.change(slider("Minimum overlap"), { target: { value: 2 } });
        fireEvent.change(slider("Minimum group size"), { target: { value: 3 } });
        fireEvent.change(slider("Maximum group size"), { target: { value: 5 } });
        fireEvent.click(button(/^update plan$/i));
        // the range of groups follows the group sizes: 12 students in groups of 3 to 5
        expect(onSubmit).toHaveBeenCalledWith({ minOverlapHours: 2, minGroupSize: 3, maxGroupSize: 5, groupCountRange: { min: 3, max: 4 }, optimizationStyle: "country" });
        expect(button(/updating plan/i).disabled).toBe(true);
        expect(button(/^cancel$/i).disabled).toBe(true);
        finish();
        await waitFor(() => expect(button(/^update plan$/i).disabled).toBe(false));
    });

    it("has a Generation method, starting from the plan's own, and hands over the one chosen", () => {
        const onSubmit = vi.fn().mockResolvedValue(undefined);
        render(<PlanSettingsDialog plan={{ ...planOf(6), optimization_style: "smallest_first" } as Plan} isOpen onClose={vi.fn()} onSubmit={onSubmit} />);
        const method = screen.getByRole("combobox", { name: "Generation Method" });
        expect(method.textContent).toBe("Least Availability");
        fireEvent.mouseDown(method);
        fireEvent.click(screen.getByRole("option", { name: "Balanced Groups" }));
        // the preview is now of the new method, no longer of the plan as it is
        expect(screen.queryByText(/This is the plan as it is now/)).toBeNull();
        fireEvent.click(button(/^update plan$/i));
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ optimizationStyle: "balanced" }));
    });

    it("starts a plan with a method it does not know on the default one", () => {
        render(<PlanSettingsDialog plan={{ ...planOf(6), optimization_style: "mystery" } as unknown as Plan} isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
        expect(screen.getByRole("combobox", { name: "Generation Method" }).textContent).toBe("Country Balanced");
    });

    it("starts again from the plan's settings each time it opens", () => {
        const { rerender } = render(<PlanSettingsDialog plan={planOf(6)} isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
        fireEvent.change(slider("Maximum group size"), { target: { value: 3 } });
        rerender(<PlanSettingsDialog plan={planOf(6)} isOpen={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
        rerender(<PlanSettingsDialog plan={planOf(6)} isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
        expect(slider("Maximum group size").value).toBe("6");
        expect(screen.getByText(/This is the plan as it is now/)).toBeTruthy();
    });

    it("says under Preview that the plan is not changed until Update Plan, and no longer talks of Optimize", () => {
        renderDialog();
        expect(screen.getByText(/The plan is not changed until you press Update Plan/)).toBeTruthy();
        fireEvent.change(slider("Maximum group size"), { target: { value: 7 } });
        expect(screen.getByText(/Updates as you change the settings\. The plan is not changed until you press Update Plan/)).toBeTruthy();
        expect(screen.queryByText(/Optimize|configurations/)).toBeNull();
    });

    it("hands over the plan's own number of groups when nothing was changed, so updating keeps it", () => {
        const { onSubmit } = renderDialog();
        fireEvent.click(button(/^update plan$/i));
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ groupCountRange: { min: 4, max: 4 }, maxGroupSize: 6 }));
    });

    it("hands over the range of the number of groups that was set", () => {
        const { onSubmit } = renderDialog();
        fireEvent.change(slider("Fewest groups"), { target: { value: 2 } });
        fireEvent.change(slider("Most groups"), { target: { value: 3 } });
        fireEvent.click(button(/^update plan$/i));
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ groupCountRange: { min: 2, max: 3 } }));
    });

    it("turns off the sliders while the plan is being updated", () => {
        renderDialog({ onSubmit: vi.fn().mockReturnValue(new Promise(() => { })) });
        fireEvent.click(button(/^update plan$/i));
        expect(slider("Fewest groups").disabled).toBe(true);
        expect(slider("Most groups").disabled).toBe(true);
        expect(slider("Maximum group size").disabled).toBe(true);
    });

    it("says that updating replaces moves made by hand", () => {
        renderDialog();
        expect(screen.getByText(/regroups all of its students/)).toBeTruthy();
    });

    it("is wide enough for the preview to be laid out like a plan card", () => {
        renderDialog();
        // the charts sit side by side from 900 pixels of room, which a medium window (900 less padding) never has
        expect(screen.getByRole("dialog").closest(".MuiDialog-paper") ?? screen.getByRole("dialog")).toBeTruthy();
        expect(document.querySelector(".MuiDialog-paperWidthLg")).toBeTruthy();
        expect(document.querySelector(".MuiDialog-paperWidthMd")).toBeNull();
    });

    it("starts the number of groups at the plan's own when it is outside the usual range", () => {
        // four groups of three: the usual range for 12 students in groups of up to 6 is exactly 2
        renderDialog();
        expect(slider("Fewest groups").value).toBe("4");
        expect(slider("Most groups").value).toBe("4");
    });
});
