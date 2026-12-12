/**
 *  cePlanService.test.ts
 *
 *  @copyright 2025 Digital Aid Seattle
 *
 */
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import { CEGroupDao } from "../../api/ceGroupDao";
import { CEPlacementDao } from "../../api/cePlacementDao";
import { CEPlanDao } from "../../api/cePlanDao";
import { Group, Placement, Plan } from "../../api/types";
import { CEPlacementService } from "../cePlacementService";
import { CEGroupService } from "../group/ceGroupService";
import { CEPlanService } from "./cePlanService";

describe("planService", () => {
    const groupDao = CEGroupDao.getInstance();
    const planDao = CEPlanDao.getInstance();
    const placementDao = CEPlacementDao.getInstance();

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("mapJson", () => {

        const json = {
            id: "plan1",
            name: "Test Plan",
            placement: [
                { id: "placement1", plan_id: "plan1", student_id: "student1", group_id: "group1", anchor: false, priority: 0 },
                { id: "placement2", plan_id: "plan1", student_id: "student2", group_id: null, anchor: true, priority: 0 }
            ],
            grouptable: [
                { id: "group1", plan_id: "plan1", name: "Group 1", country_count: 2, time_windows: [] }
            ]
        }

        const placement1 = { group_id: "group1" } as Placement;
        const placement2 = { group_id: null } as Placement;
        const group = { id: "group1" } as Group;

        vi.spyOn(placementDao, "mapJson")
            .mockReturnValueOnce(placement1)
            .mockReturnValueOnce(placement2);
        vi.spyOn(groupDao, "mapJson").mockReturnValue(group);

        const result = planDao.mapJson(json);
        expectTypeOf(result).toMatchTypeOf<Plan>();
        expect(result.id).toBe("plan1");
        expect(result.name).toBe("Test Plan");
        expect(result.placements.length).toBe(2);
        expect(result.groups.length).toBe(1);
        // placement1 is grouped under group1; placement2 has no group
        expect(result.groups[0].placements).toEqual([placement1]);
        // the raw supabase join fields are removed
        expect((result as any).placement).toBeUndefined();
        expect((result as any).grouptable).toBeUndefined();
    });

    it("save reports the plan, each group and each placement as it is saved", async () => {
        const groupService = CEGroupService.getInstance();
        const placementService = CEPlacementService.getInstance();
        const order: string[] = [];
        vi.spyOn(planDao, "upsert").mockImplementation(async plan => { order.push("plan"); return plan as Plan; });
        vi.spyOn(groupService, "save").mockImplementation(async group => { order.push("group"); return group; });
        vi.spyOn(placementService, "save").mockImplementation(async placement => { order.push("placement"); return placement; });

        const plan = { id: "p", groups: [{ id: "g1" }, { id: "g2" }], placements: [{ student_id: "a" }, { student_id: "b" }, { student_id: "c" }] } as unknown as Plan;
        const reports: { step: string, done: number, total: number }[] = [];
        const result = await CEPlanService.getInstance().save(plan, progress => reports.push({ ...progress }));

        expect(result).toBe(plan);
        expect(order).toEqual(["plan", "group", "group", "placement", "placement", "placement"]);
        // 1 plan + 2 groups + 3 placements, counted up from none
        expect(reports.map(r => r.done)).toEqual([0, 1, 2, 3, 4, 5, 6]);
        expect(reports.every(r => r.step === "saving" && r.total === 6)).toBe(true);
    });

    it("save works with nobody listening", async () => {
        vi.spyOn(planDao, "upsert").mockResolvedValue({} as Plan);
        const plan = { id: "p", groups: [], placements: [] } as unknown as Plan;
        await expect(CEPlanService.getInstance().save(plan)).resolves.toBe(plan);
    });
});
