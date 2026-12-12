/**
 *  CohortPage.test.tsx
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getById = vi.hoisted(() => vi.fn());
let searchTab: string | null = null;

vi.mock("@digitalaidseattle/core", async () => {
    const React = await import("react");
    return {
        RefreshContext: React.createContext({ refresh: 0, setRefresh: vi.fn() }),
        useNotifications: () => ({ success: vi.fn(), error: vi.fn() })
    };
});
vi.mock("react-router", () => ({ useParams: () => ({ id: "c1" }), useNavigate: () => vi.fn() }));
vi.mock("react-router-dom", () => ({ useSearchParams: () => [{ get: (key: string) => (key === "tab" ? searchTab : null) }] }));
vi.mock("../../api/ceCohortDao", () => ({ CECohortDao: { getInstance: () => ({ getById }) } }));
// the parts of the page that have their own tests, and their own database calls
vi.mock("./CohortCharts", () => ({ CohortCharts: () => null }));
vi.mock("./CohortFacts", () => ({ CohortFacts: () => null }));
vi.mock("./PlansStack", () => ({ PlansStack: () => <div>the plans</div> }));
vi.mock("./StudentTable", () => ({ StudentTable: () => <div>the students table</div> }));
vi.mock("../../components/PlanCard", () => ({ PlanCard: () => null }));
vi.mock("../../components/NewPlanDialog", () => ({ NewPlanDialog: () => null }));
vi.mock("../../components/EditCohortNameDialog", () => ({ EditCohortNameDialog: () => null }));

import { Cohort } from "../../api/types";
import CohortPage from ".";

const COHORT = { id: "c1", name: "Winter", plans: [], enrollments: [] } as unknown as Cohort;
const scrollIntoView = vi.fn();

const renderPage = async () => {
    render(<CohortPage />);
    return screen.findByRole("button", { name: /manage students/i });
};
const studentsTab = () => screen.getByRole("tab", { name: "Students" });

describe("CohortPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        searchTab = null;
        getById.mockResolvedValue(COHORT);
        Element.prototype.scrollIntoView = scrollIntoView;
    });

    it("starts on the plans, and does not scroll anywhere", async () => {
        await renderPage();
        expect(studentsTab().getAttribute("aria-selected")).toBe("false");
        expect(screen.getByText("the plans")).toBeTruthy();
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("Manage students opens the Students tab and scrolls to the tabs", async () => {
        const manage = await renderPage();
        fireEvent.click(manage);
        await waitFor(() => expect(studentsTab().getAttribute("aria-selected")).toBe("true"));
        expect(screen.getByText("the students table")).toBeTruthy();
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
        expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
        // what is scrolled to holds the tabs, so the Students tab is at the top of the screen
        const target = scrollIntoView.mock.contexts[0] as HTMLElement;
        expect(target.contains(studentsTab())).toBe(true);
        expect(target.contains(screen.getByRole("button", { name: /manage students/i }))).toBe(false);
    });

    it("scrolls again when it is pressed again, even with the Students tab already open", async () => {
        const manage = await renderPage();
        fireEvent.click(manage);
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
        fireEvent.click(manage);
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(2));
    });

    it("keeps the tabs clear of the app bar when they are scrolled to", async () => {
        const manage = await renderPage();
        fireEvent.click(manage);
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
        const target = scrollIntoView.mock.contexts[0] as HTMLElement;
        expect(getComputedStyle(target).scrollMarginTop).not.toBe("");
    });

    it("opens on the Students tab from the address, without scrolling", async () => {
        searchTab = "1";
        await renderPage();
        await act(async () => { });
        await waitFor(() => expect(studentsTab().getAttribute("aria-selected")).toBe("true"));
        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});
