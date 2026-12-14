/**
 *  NewPlanDialog.test.tsx
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const notifications = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const navigate = vi.hoisted(() => vi.fn());
const createPlan = vi.hoisted(() => vi.fn());
const setRefresh = vi.hoisted(() => vi.fn());

// the notification helper comes from the shared library, and creating a plan writes to the database; stand in for them
vi.mock("@digitalaidseattle/core", async () => {
    const React = await import("react");
    return {
        RefreshContext: React.createContext({ refresh: 0, setRefresh }),
        useNotifications: () => notifications
    };
});
vi.mock("react-router", () => ({ useNavigate: () => navigate }));
vi.mock("../services/cohort/ceCohortService", () => ({
    CECohortService: { getInstance: () => ({ createPlan }) }
}));

import { Cohort, Enrollment, Student, TimeWindow } from "../api/types";
import { CETimeWindowService, DEFAULT_TIMEZONE } from "../services/time/ceTimeWindowService";
import { NewPlanDialog } from "./NewPlanDialog";
import { ProgressToastProvider } from "./ProgressToast";

const timeWindowService = CETimeWindowService.getInstance();
const DAYS = ["Friday", "Saturday", "Sunday"];
const window = (day: 0 | 1 | 2, from: string, to: string) => ({
    day_in_week: DAYS[day],
    start_date_time: timeWindowService.localTimeToUTC(day, `${from}:00:00`, DEFAULT_TIMEZONE),
    end_date_time: timeWindowService.localTimeToUTC(day, `${to}:00:00`, DEFAULT_TIMEZONE)
}) as TimeWindow;
const WHOLE_WEEKEND = () => [window(0, "07", "22"), window(1, "07", "22"), window(2, "07", "22")];

const cohortOf = (students: Student[], planNames: string[] = []): Cohort => ({
    id: "cohort",
    name: "Cohort",
    plans: planNames.map((name, i) => ({ id: `plan-${i}`, name })),
    enrollments: students.map(student => ({ cohort_id: "cohort", student_id: student.id, student }) as Enrollment)
}) as Cohort;

const student = (id: string, windows: TimeWindow[], country = "Country"): Student =>
    ({ id, name: id, country, timeWindows: windows, anchor: false }) as Student;

// twelve students free all weekend: two groups of six at the default settings
const twelveFree = () => Array.from({ length: 12 }, (_, i) => student(`s${String(i).padStart(2, "0")}`, WHOLE_WEEKEND(), i % 2 ? "Brazil" : "Kenya"));

const renderDialog = (cohort: Cohort = cohortOf(twelveFree()), onClose = vi.fn()) => {
    render(<NewPlanDialog cohort={cohort} open onClose={onClose} />);
    return { onClose };
};

const total = (label: string) => Number(screen.getByText(label).previousElementSibling!.textContent);
const slider = (name: string) => screen.getByRole("slider", { name }) as HTMLInputElement;
// what the two bar charts are drawing: the hours of shared time of each group, and its students and countries
const barCharts = () => screen.getAllByTestId("bar-chart").map(chart => JSON.parse(chart.dataset.props!) as { xAxis: { data: string[] }[], series: { data: number[], label: string }[] });
const setSlider = (name: string, value: number) => fireEvent.change(slider(name), { target: { value } });
const waitlistTotal = () => total("Waitlisted students");
// the plan's usual starting settings ask for 2 hours of overlap and groups of 6 or more; some tests want the groupings without those
const relaxed = () => { setSlider("Minimum overlap", 0); setSlider("Minimum group size", 3); };
const createButton = () => screen.getByRole("button", { name: /create plan|creating/i }) as HTMLButtonElement;

describe("NewPlanDialog", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        createPlan.mockResolvedValue({ id: "new-plan", name: "My Plan" });
    });

    describe("settings", () => {
        it("asks for a name, a minimum overlap, and a range of group sizes", () => {
            renderDialog();
            expect(screen.getByText("Create New Plan", { selector: "h2" })).toBeTruthy();
            expect(screen.queryByText("New Plan", { selector: "h2" })).toBeNull();
            expect((screen.getByLabelText("Plan name") as HTMLInputElement).value).toBe("Plan 1");
            expect(slider("Minimum overlap")).toBeTruthy();
            expect(slider("Minimum group size")).toBeTruthy();
            expect(slider("Maximum group size")).toBeTruthy();
            expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
            expect(createButton().textContent).toBe("Create plan");
        });

        it("shows the cohort's name, labelled Cohort, to the left of the plan name", () => {
            renderDialog();
            const cohortField = screen.getByLabelText("Cohort") as HTMLInputElement;
            const planField = screen.getByLabelText("Plan name") as HTMLInputElement;
            expect(cohortField.value).toBe("Cohort");
            expect(Boolean(cohortField.compareDocumentPosition(planField) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
            // side by side in the same row, so their text lines up
            expect(cohortField.closest(".MuiTextField-root")!.parentElement).toBe(planField.closest(".MuiTextField-root")!.parentElement);
        });

        it("labels the cohort and the plan name the same way: small text on the field's top edge", () => {
            renderDialog();
            const labelOf = (name: string) => screen.getByText(name, { selector: "label" });
            // the plan name has the cursor, so it is focused and the cohort is not
            const muiClasses = (element: Element) => Array.from(element.classList).filter(name => name.startsWith("Mui") && name !== "Mui-focused").sort();
            expect(muiClasses(labelOf("Cohort"))).toEqual(muiClasses(labelOf("Plan name")));
            expect(muiClasses(labelOf("Cohort"))).toContain("MuiInputLabel-shrink");
            expect(muiClasses(labelOf("Cohort"))).toContain("MuiInputLabel-outlined");
            expect(labelOf("Cohort").getAttribute("data-shrink")).toBe("true");
            expect(labelOf("Plan name").getAttribute("data-shrink")).toBe("true");
        });

        it("cannot change the cohort's name from here, and is not a stop when tabbing", () => {
            renderDialog();
            const cohortField = screen.getByLabelText("Cohort") as HTMLInputElement;
            expect(cohortField.readOnly).toBe(true);
            expect(cohortField.tabIndex).toBe(-1);
            fireEvent.change(cohortField, { target: { value: "Changed" } });
            expect(cohortField.value).toBe("Cohort");
        });

        it("keeps the plan name where the cursor starts", () => {
            renderDialog();
            expect(document.activeElement).toBe(screen.getByLabelText("Plan name"));
        });

        describe("the default name", () => {
            const planName = () => (screen.getByLabelText("Plan name") as HTMLInputElement).value;

            it("is Plan 1 for a cohort with no plans", () => {
                renderDialog();
                expect(planName()).toBe("Plan 1");
            });

            it("is the number after the cohort's last default named plan", () => {
                renderDialog(cohortOf(twelveFree(), ["Plan 1", "Plan 2"]));
                expect(planName()).toBe("Plan 3");
            });

            it("is Plan 4 when Plan 3 exists but there is no Plan 1", () => {
                renderDialog(cohortOf(twelveFree(), ["Plan 3"]));
                expect(planName()).toBe("Plan 4");
            });

            it("is Plan 1 again when Plan 1 was renamed and no other plan has a default name", () => {
                renderDialog(cohortOf(twelveFree(), ["Spring groups", "New Plan"]));
                expect(planName()).toBe("Plan 1");
            });

            it("is created with that name when nothing is typed", async () => {
                const cohort = cohortOf(twelveFree(), ["Plan 1", "Plan 2"]);
                renderDialog(cohort);
                fireEvent.click(createButton());
                await waitFor(() => expect(createPlan).toHaveBeenCalledWith(cohort, expect.objectContaining({ name: "Plan 3" }), expect.any(Function)));
            });

            it("does not replace a name the user typed", async () => {
                renderDialog(cohortOf(twelveFree(), ["Plan 1"]));
                fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "My groups" } });
                expect(planName()).toBe("My groups");
                fireEvent.click(createButton());
                await waitFor(() => expect(createPlan).toHaveBeenCalled());
                expect(createPlan.mock.calls[0][1].name).toBe("My groups");
            });

            it("can be cleared to type something else, which leaves the field empty", () => {
                renderDialog(cohortOf(twelveFree(), ["Plan 1"]));
                fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "" } });
                expect(planName()).toBe("");
                expect(createButton().disabled).toBe(true);
            });

            it("follows the cohort's plans when they change, until the user types", () => {
                const students = twelveFree();
                const { rerender } = render(<NewPlanDialog cohort={cohortOf(students, ["Plan 1"])} open onClose={vi.fn()} />);
                expect(planName()).toBe("Plan 2");
                // Plan 1 is renamed in the meantime, and Plan 2 is made somewhere else
                rerender(<NewPlanDialog cohort={cohortOf(students, ["Final", "Plan 2"])} open onClose={vi.fn()} />);
                expect(planName()).toBe("Plan 3");
                rerender(<NewPlanDialog cohort={cohortOf(students, ["Final"])} open onClose={vi.fn()} />);
                expect(planName()).toBe("Plan 1");
            });

            it("starts over from the default name when the window is opened again", async () => {
                const cohort = cohortOf(twelveFree(), ["Plan 1"]);
                const { rerender } = render(<NewPlanDialog cohort={cohort} open onClose={vi.fn()} />);
                fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "Typed" } });
                rerender(<NewPlanDialog cohort={cohort} open={false} onClose={vi.fn()} />);
                await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 5000 });
                rerender(<NewPlanDialog cohort={cohort} open onClose={vi.fn()} />);
                expect(planName()).toBe("Plan 2");
            });
        });

        it("titles the group size control \"Group size\", with one slider and a thumb at each end", () => {
            renderDialog();
            expect(screen.getAllByText("Group size")).toHaveLength(1);
            expect(screen.queryByText("Minimum group size")).toBeNull();
            expect(screen.getAllByRole("slider")).toHaveLength(5);
            expect(slider("Minimum group size").closest(".MuiSlider-root")).toBe(slider("Maximum group size").closest(".MuiSlider-root"));
        });

        it("starts with 2 hours of minimum overlap and groups of 6 to 10 students", () => {
            renderDialog();
            expect(slider("Minimum overlap").value).toBe("2");
            expect(slider("Minimum group size").value).toBe("6");
            expect(slider("Maximum group size").value).toBe("10");
            expect(screen.getByText("2 hours")).toBeTruthy();
            expect(screen.getByText("6 to 10 students")).toBeTruthy();
        });

        it("says what a minimum is as it changes, with units", () => {
            renderDialog();
            setSlider("Minimum overlap", 1);
            expect(screen.getByText("1 hour")).toBeTruthy();
            setSlider("Minimum overlap", 2.5);
            expect(screen.getByText("2.5 hours")).toBeTruthy();
            setSlider("Minimum group size", 7);
            expect(screen.getByText("7 to 10 students")).toBeTruthy();
            setSlider("Maximum group size", 12);
            expect(screen.getByText("7 to 12 students")).toBeTruthy();
            setSlider("Minimum overlap", 0);
            expect(screen.getByText("No minimum")).toBeTruthy();
        });

        it("says \"Up to\" when there is no minimum size, and \"Exactly\" when both ends meet", () => {
            renderDialog();
            setSlider("Minimum group size", 3);
            expect(screen.getByText("Up to 10 students")).toBeTruthy();
            setSlider("Maximum group size", 6);
            expect(screen.getByText("Up to 6 students")).toBeTruthy();
            setSlider("Minimum group size", 6);
            expect(screen.getByText("Exactly 6 students")).toBeTruthy();
            setSlider("Minimum group size", 3);
            setSlider("Maximum group size", 3);
            expect(screen.getByText("Exactly 3 students")).toBeTruthy();
        });

        it("allows overlap in half hours, and group sizes from 3 to 15", () => {
            renderDialog();
            expect(slider("Minimum overlap").step).toBe("0.5");
            expect(slider("Minimum group size").min).toBe("3");
            expect(slider("Minimum group size").max).toBe("15");
            expect(slider("Maximum group size").min).toBe("3");
            expect(slider("Maximum group size").max).toBe("15");
        });

        it("keeps the minimum from passing the maximum", () => {
            renderDialog();
            setSlider("Minimum group size", 14);
            expect(slider("Minimum group size").value).toBe("10");
            expect(slider("Maximum group size").value).toBe("10");
            setSlider("Maximum group size", 3);
            expect(slider("Maximum group size").value).toBe("10");
        });

        it("explains what happens to students who do not fit", () => {
            renderDialog();
            expect(screen.getByText(/goes on the waitlist/i)).toBeTruthy();
        });
    });

    describe("preview", () => {
        it("shows the groups, students, and waitlist the plan would have", () => {
            renderDialog();
            expect(total("Groups")).toBe(2);
            expect(total("Students")).toBe(12);
            expect(total("Waitlisted students")).toBe(0);
        });

        it("puts the charts below the summary numbers and above the sliders", () => {
            renderDialog();
            const after = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
            const waitlisted = screen.getByText("Waitlisted students");
            const charts = screen.getAllByTestId("bar-chart");
            expect(after(screen.getByText("Preview"), waitlisted)).toBe(true);
            expect(after(waitlisted, charts[0])).toBe(true);
            expect(after(charts[charts.length - 1], slider("Minimum overlap"))).toBe(true);
            expect(after(slider("Minimum overlap"), slider("Maximum group size"))).toBe(true);
        });

        it("shows the two bar charts, one above the other", () => {
            renderDialog();
            expect(screen.getAllByRole("heading", { level: 4 }).map(heading => heading.textContent))
                .toEqual(["Time Overlap per Group (hrs)", "Students & Countries per Group"]);
            expect(barCharts()).toHaveLength(2);
        });

        it("shows each group as a bar in each chart, and fewer bars when groups are broken up", () => {
            renderDialog();
            // 2 groups, so 2 bars in each chart
            expect(barCharts().map(chart => chart.xAxis[0].data)).toEqual([["Group 1", "Group 2"], ["Group 1", "Group 2"]]);
            setSlider("Minimum group size", 7);
            // 1 group left
            expect(barCharts().map(chart => chart.xAxis[0].data)).toEqual([["Group 1"], ["Group 1"]]);
        });

        it("updates the groups and the waitlist as the minimum group size changes", () => {
            renderDialog();
            expect(total("Groups")).toBe(2);
            // two groups of 6 cannot both have 7, so one is broken up and the rest of its students wait
            setSlider("Minimum group size", 7);
            expect(total("Groups")).toBe(1);
            expect(total("Waitlisted students")).toBe(2);
            expect(total("Students")).toBe(12);
            // and back again
            setSlider("Minimum group size", 1);
            expect(total("Groups")).toBe(2);
            expect(total("Waitlisted students")).toBe(0);
        });

        it("updates the groups as the largest group size changes", () => {
            renderDialog();
            relaxed();
            expect(total("Groups")).toBe(2);
            // twelve students in groups of at most 4 take three groups
            setSlider("Maximum group size", 4);
            expect(total("Groups")).toBe(3);
            expect(total("Students")).toBe(12);
            expect(total("Waitlisted students")).toBe(0);
            // or one group of 12
            setSlider("Maximum group size", 12);
            expect(total("Groups")).toBe(1);
            // and back again
            setSlider("Maximum group size", 10);
            expect(total("Groups")).toBe(2);
        });

        it("waitlists students who do not fit when the largest group is small and the minimum is high", () => {
            renderDialog();
            setSlider("Minimum group size", 5);
            setSlider("Maximum group size", 5);
            // three groups of 4 cannot reach 5, so they are broken up, and two groups of 5 are formed from what is left
            expect(total("Students")).toBe(12);
            expect(total("Waitlisted students")).toBe(2);
        });

        it("updates the students in each group as the groups change", () => {
            renderDialog();
            const students = () => barCharts()[1].series.find(series => series.label === "Students")!.data;
            expect(students()).toEqual([6, 6]);
            setSlider("Minimum group size", 7);
            expect(students()).toEqual([10]);
        });

        it("waitlists students who cannot give the minimum overlap", () => {
            // eleven free all weekend, one free only Friday 8 to 9
            const students = [...Array.from({ length: 11 }, (_, i) => student(`a${String(i).padStart(2, "0")}`, WHOLE_WEEKEND())), student("z", [window(0, "08", "09")])];
            renderDialog(cohortOf(students));
            setSlider("Minimum group size", 3);
            // the usual 2 hours leaves out the one who is free for an hour
            expect(total("Waitlisted students")).toBe(1);
            setSlider("Minimum overlap", 0);
            expect(total("Waitlisted students")).toBe(0);
            setSlider("Minimum overlap", 1.5);
            expect(total("Waitlisted students")).toBe(1);
        });

        it("shows the overlap chart in hours of real shared time", () => {
            const students = ["a", "b", "c"].map(id => student(id, [window(0, "08", "12")]));
            renderDialog(cohortOf(students));
            // three students are fewer than the usual smallest group
            setSlider("Minimum group size", 3);
            expect(barCharts()[0].series).toEqual([{ data: [4], label: "hours" }]);
        });

        it("says so when the cohort has no students, and shows an empty plan", () => {
            renderDialog(cohortOf([]));
            expect(screen.getByText(/no students yet/i)).toBeTruthy();
            expect(total("Groups")).toBe(0);
            expect(total("Students")).toBe(0);
        });

        it("leaves the cohort's students as they were", () => {
            const cohort = cohortOf(twelveFree());
            const before = JSON.stringify(cohort);
            renderDialog(cohort);
            setSlider("Minimum group size", 7);
            setSlider("Minimum overlap", 3);
            expect(JSON.stringify(cohort)).toBe(before);
        });
    });

    describe("creating the plan", () => {
        it("does nothing until Create plan is pressed", () => {
            renderDialog();
            setSlider("Minimum group size", 7);
            expect(createPlan).not.toHaveBeenCalled();
            expect(navigate).not.toHaveBeenCalled();
        });

        it("creates the plan with the name and settings, and takes the user to the cohort's plans", async () => {
            const cohort = cohortOf(twelveFree());
            const { onClose } = renderDialog(cohort);
            fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "Spring Groups" } });
            setSlider("Minimum overlap", 1.5);
            setSlider("Minimum group size", 4);
            setSlider("Maximum group size", 8);
            fireEvent.click(createButton());

            await waitFor(() => expect(notifications.success).toHaveBeenCalledWith("Plan My Plan created."));
            expect(navigate).toHaveBeenCalledWith("/cohort/cohort?tab=0");
            expect(createPlan).toHaveBeenCalledWith(cohort, { name: "Spring Groups", minOverlapHours: 1.5, minGroupSize: 4, maxGroupSize: 8, groupCountRange: { min: 2, max: 3 } }, expect.any(Function));
            expect(onClose).toHaveBeenCalled();
            // the cohort page is told to read its plans again, to show the new one
            expect(setRefresh).toHaveBeenCalled();
        });

        it("creates the plan with the default settings when nothing was changed", async () => {
            const cohort = cohortOf(twelveFree());
            renderDialog(cohort);
            fireEvent.click(createButton());
            await waitFor(() => expect(createPlan).toHaveBeenCalledWith(cohort, { name: "Plan 1", minOverlapHours: 2, minGroupSize: 6, maxGroupSize: 10, groupCountRange: { min: 2, max: 2 } }, expect.any(Function)));
        });

        it("trims spaces around the name", async () => {
            renderDialog();
            fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "  Fall Plan  " } });
            fireEvent.click(createButton());
            await waitFor(() => expect(createPlan).toHaveBeenCalled());
            expect(createPlan.mock.calls[0][1].name).toBe("Fall Plan");
        });

        it("cannot create a plan without a name", () => {
            renderDialog();
            fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "" } });
            expect(createButton().disabled).toBe(true);
            fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "   " } });
            expect(createButton().disabled).toBe(true);
            fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "Fall" } });
            expect(createButton().disabled).toBe(false);
            fireEvent.click(createButton());
        });

        it("closes the window and goes to the cohort's plans at once, while the plan is still being made", async () => {
            let finish: (plan: unknown) => void = () => { };
            createPlan.mockReturnValue(new Promise(resolve => { finish = resolve; }));
            const { onClose } = renderDialog();
            fireEvent.click(createButton());
            // the plan is not made yet, and the user has already left
            expect(createPlan).toHaveBeenCalledTimes(1);
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(navigate).toHaveBeenCalledWith("/cohort/cohort?tab=0");
            expect(notifications.success).not.toHaveBeenCalled();
            expect(setRefresh).not.toHaveBeenCalled();

            finish({ id: "p", name: "Done" });
            await waitFor(() => expect(notifications.success).toHaveBeenCalledWith("Plan Done created."));
            expect(setRefresh).toHaveBeenCalledTimes(1);
            // and it is not taken to the new plan itself
            expect(navigate).toHaveBeenCalledTimes(1);
        });

        it("cannot be pressed twice while the window is leaving", async () => {
            createPlan.mockReturnValue(new Promise(() => { }));
            renderDialog();
            fireEvent.click(createButton());
            await waitFor(() => expect(createButton().disabled).toBe(true));
            fireEvent.click(createButton());
            expect(createPlan).toHaveBeenCalledTimes(1);
        });

        it("reports a failure, after the user has already gone to the cohort's plans", async () => {
            createPlan.mockRejectedValue(new Error("offline"));
            const { onClose } = renderDialog();
            fireEvent.click(createButton());
            await waitFor(() => expect(notifications.error).toHaveBeenCalledWith("Could not create plan. offline"));
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(navigate).toHaveBeenCalledWith("/cohort/cohort?tab=0");
            expect(notifications.success).not.toHaveBeenCalled();
            // the plans are read again, as a plan may have been started
            expect(setRefresh).toHaveBeenCalled();
        });

        it("shows a progress toast while the plan is made, with what the service reports, and says Done", async () => {
            let report: (progress: { step: string, done: number, total: number }) => void = () => { };
            let finish: (plan: { id: string, name: string }) => void = () => { };
            createPlan.mockImplementation((_cohort, _options, listener) => new Promise(resolve => { report = listener; finish = resolve; }));
            render(<ProgressToastProvider><NewPlanDialog cohort={cohortOf(twelveFree())} open onClose={vi.fn()} /></ProgressToastProvider>);
            expect(screen.queryByRole("status")).toBeNull();

            fireEvent.click(createButton());
            await screen.findByText("Creating Plan 1");
            act(() => report({ step: "saving", done: 7, total: 20 }));
            expect(screen.getByText("Saving the groups and students: 7 of 20")).toBeTruthy();

            // the window is gone, and the toast stays
            expect(navigate).toHaveBeenCalledWith("/cohort/cohort?tab=0");
            act(() => finish({ id: "p", name: "Plan 1" }));
            await waitFor(() => expect(notifications.success).toHaveBeenCalledWith("Plan Plan 1 created."));
            expect(screen.getByText("Done")).toBeTruthy();
        });

        it("takes the toast away when making the plan fails", async () => {
            createPlan.mockRejectedValue(new Error("offline"));
            render(<ProgressToastProvider><NewPlanDialog cohort={cohortOf(twelveFree())} open onClose={vi.fn()} /></ProgressToastProvider>);
            fireEvent.click(createButton());
            await waitFor(() => expect(notifications.error).toHaveBeenCalledWith("Could not create plan. offline"));
            await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
        });

        it("is a large window, wide enough for the charts to sit side by side as they do on a plan card", () => {
            renderDialog();
            expect(document.querySelector(".MuiDialog-paperWidthLg")).toBeTruthy();
            expect(document.querySelector(".MuiDialog-paperWidthMd")).toBeNull();
        });

        it("closes without creating anything on Cancel", () => {
            const { onClose } = renderDialog();
            setSlider("Minimum group size", 5);
            fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
            expect(onClose).toHaveBeenCalled();
            expect(createPlan).not.toHaveBeenCalled();
            expect(navigate).not.toHaveBeenCalled();
        });
    });

    describe("number of groups", () => {
        // twelve free students, so groups of at most 10 take two groups, and there can be four at most
        const fewest = () => slider("Fewest groups");
        const most = () => slider("Most groups");

        it("has a Number of groups range slider below the charts, starting at what it takes to seat everyone", () => {
            renderDialog();
            const after = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
            const charts = screen.getAllByTestId("bar-chart");
            expect(screen.getAllByText("Number of groups")).toHaveLength(1);
            expect(after(charts[charts.length - 1], fewest())).toBe(true);
            expect(after(slider("Maximum group size"), fewest())).toBe(true);
            expect(fewest().value).toBe("2");
            expect(most().value).toBe("2");
            // one slider with a handle at each end
            expect(fewest().closest(".MuiSlider-root")).toBe(most().closest(".MuiSlider-root"));
            expect(screen.getByText("Exactly 2 groups")).toBeTruthy();
        });

        it("goes from 1 to a third as many groups as there are students", () => {
            renderDialog();
            expect(fewest().min).toBe("1");
            expect(fewest().max).toBe("4");
            expect(most().max).toBe("4");
        });

        it("goes up to 21 for 63 students and 4 for 10", () => {
            const some = (count: number) => Array.from({ length: count }, (_, i) => student(`s${String(i).padStart(2, "0")}`, WHOLE_WEEKEND()));
            const { unmount } = render(<NewPlanDialog cohort={cohortOf(some(63))} open onClose={vi.fn()} />);
            expect(most().max).toBe("21");
            unmount();
            render(<NewPlanDialog cohort={cohortOf(some(10))} open onClose={vi.fn()} />);
            expect(most().max).toBe("4");
        });

        it("has no Optimize button or progress bar any more", () => {
            renderDialog();
            expect(screen.queryByRole("button", { name: /optimize/i })).toBeNull();
            expect(screen.queryByText(/Optimize|50 configurations|Comparing groupings/)).toBeNull();
        });

        it("says the range in words: exactly, up to, or from and to", () => {
            renderDialog();
            setSlider("Most groups", 4);
            expect(screen.getByText("2 to 4 groups")).toBeTruthy();
            setSlider("Fewest groups", 1);
            expect(screen.getByText("Up to 4 groups")).toBeTruthy();
            setSlider("Fewest groups", 4);
            expect(screen.getByText("Exactly 4 groups")).toBeTruthy();
            setSlider("Fewest groups", 1);
            setSlider("Most groups", 1);
            expect(screen.getByText("Exactly 1 group")).toBeTruthy();
        });

        it("keeps the fewest from passing the most", () => {
            renderDialog();
            setSlider("Fewest groups", 4);
            expect(Number(fewest().value)).toBeLessThanOrEqual(Number(most().value));
            setSlider("Most groups", 1);
            expect(Number(most().value)).toBeGreaterThanOrEqual(Number(fewest().value));
        });

        it("makes that many groups when the range is one number, spreading the students out when that is more", () => {
            renderDialog();
            relaxed();
            setSlider("Most groups", 4);
            setSlider("Fewest groups", 4);
            expect(screen.getByText("Exactly 4 groups")).toBeTruthy();
            expect(total("Groups")).toBe(4);
            expect(total("Students")).toBe(12);
            expect(waitlistTotal()).toBe(0);
            expect(barCharts().map(chart => chart.xAxis[0].data.length)).toEqual([4, 4]);
        });

        it("waitlists the students who do not fit when there are fewer groups than it takes", () => {
            renderDialog();
            setSlider("Fewest groups", 1);
            setSlider("Most groups", 1);
            expect(screen.getByText("Exactly 1 group")).toBeTruthy();
            expect(total("Groups")).toBe(1);
            expect(waitlistTotal()).toBe(2);
        });

        it("uses the fewest groups, within the range, that leave the fewest students on the waitlist", () => {
            renderDialog();
            // one group takes 10 of the 12; two take everyone
            setSlider("Fewest groups", 1);
            setSlider("Most groups", 4);
            expect(screen.getByText("Up to 4 groups")).toBeTruthy();
            expect(total("Groups")).toBe(2);
            expect(waitlistTotal()).toBe(0);
        });

        it("follows the group sizes until a range is asked for, and keeps it through other settings", () => {
            renderDialog();
            // twelve students: from the groups it takes at the largest size to the groups the smallest size can fill
            expect(fewest().value).toBe("2");
            expect(most().value).toBe("2");
            relaxed();
            expect(fewest().value).toBe("2");
            expect(most().value).toBe("4");
            setSlider("Maximum group size", 4);
            expect(fewest().value).toBe("3");
            expect(most().value).toBe("4");
            expect(total("Groups")).toBe(3);

            setSlider("Most groups", 4);
            setSlider("Fewest groups", 4);
            setSlider("Minimum overlap", 1);
            setSlider("Minimum group size", 3);
            expect(fewest().value).toBe("4");
            expect(most().value).toBe("4");
            expect(total("Groups")).toBe(4);

            // a different largest size takes a different number of groups
            setSlider("Maximum group size", 6);
            expect(fewest().value).toBe("2");
            expect(most().value).toBe("4");
            expect(total("Groups")).toBe(2);
        });

        it("is off when the cohort has no students", () => {
            const { unmount } = render(<NewPlanDialog cohort={cohortOf([])} open onClose={vi.fn()} />);
            expect(fewest().disabled).toBe(true);
            expect(most().disabled).toBe(true);
            unmount();

        });

        it("creates the plan with the range it started with when none was asked for", async () => {
            renderDialog();
            fireEvent.click(createButton());
            await waitFor(() => expect(createPlan).toHaveBeenCalled());
            expect(createPlan.mock.calls[0][1].groupCountRange).toEqual({ min: 2, max: 2 });
            expect(createPlan.mock.calls[0][1]).not.toHaveProperty("shuffleSeed");
        });

        it("hands the range over to the plan it creates", async () => {
            renderDialog();
            setSlider("Fewest groups", 2);
            setSlider("Most groups", 4);
            fireEvent.click(createButton());
            await waitFor(() => expect(createPlan).toHaveBeenCalled());
            expect(createPlan.mock.calls[0][1]).toMatchObject({ minOverlapHours: 2, minGroupSize: 6, maxGroupSize: 10, groupCountRange: { min: 2, max: 4 } });
        });

        it("starts again from the usual range when the window is opened again", async () => {
            const cohort = cohortOf(twelveFree());
            const { rerender } = render(<NewPlanDialog cohort={cohort} open onClose={vi.fn()} />);
            setSlider("Most groups", 4);
            rerender(<NewPlanDialog cohort={cohort} open={false} onClose={vi.fn()} />);
            await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 5000 });
            rerender(<NewPlanDialog cohort={cohort} open onClose={vi.fn()} />);
            expect(fewest().value).toBe("2");
            expect(most().value).toBe("2");
        });
    });
});
