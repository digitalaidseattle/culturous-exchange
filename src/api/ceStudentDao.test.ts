/**
 *  ceStudentDao.test.ts
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CEStudentDao } from "./ceStudentDao";

/** A stand in for the database client: `enrollment` gives the enrolled students' ids, `student` gives the students. */
const clientWith = (enrollment: unknown, students: unknown) => {
    const not = vi.fn();
    const from = vi.fn((table: string) => ({
        select: vi.fn(() => ({
            then: (callback: (resp: unknown) => unknown) => Promise.resolve(callback(table === "enrollment" ? enrollment : students)),
            not
        }))
    }));
    return { from, not };
};

describe("CEStudentDao.findUnenrolled", () => {
    const dao = CEStudentDao.getInstance();

    beforeEach(() => { vi.restoreAllMocks(); });

    it("gives the students who are in no cohort, leaving out the enrolled ones", async () => {
        const client = clientWith(
            { data: [{ student_id: "a" }, { student_id: "c" }] },
            { data: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }, { id: "d", name: "D" }] });
        (dao as unknown as { client: unknown }).client = client;
        const found = await dao.findUnenrolled();
        expect(found.map(student => student.id)).toEqual(["b", "d"]);
    });

    it("does not put the enrolled students' ids in the request, which would make its address too long for the server", async () => {
        const client = clientWith({ data: Array.from({ length: 500 }, (_, i) => ({ student_id: `id-${i}` })) }, { data: [] });
        (dao as unknown as { client: unknown }).client = client;
        await dao.findUnenrolled();
        expect(client.not).not.toHaveBeenCalled();
    });

    it("gives everyone when no one is enrolled, and no one when there are no students", async () => {
        (dao as unknown as { client: unknown }).client = clientWith({ data: [] }, { data: [{ id: "a" }, { id: "b" }] });
        expect((await dao.findUnenrolled()).map(student => student.id)).toEqual(["a", "b"]);
        (dao as unknown as { client: unknown }).client = clientWith({ data: null }, { data: [] });
        expect(await dao.findUnenrolled()).toEqual([]);
    });

    it("says so when the students cannot be read", async () => {
        (dao as unknown as { client: unknown }).client = clientWith({ data: [] }, { data: null });
        vi.spyOn(console, "error").mockImplementation(() => { });
        await expect(dao.findUnenrolled()).rejects.toThrow("Could not execute query.");
    });
});
