/**
 *  newStudentValidation.test.ts
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { describe, expect, it } from "vitest";
import { Student, TimeWindow } from "../../api/types";
import { joinName, validateNewStudent } from "./newStudentValidation";

const window = { day_in_week: "Friday", start_t: "09:00:00", end_t: "12:00:00" } as TimeWindow;

const complete = (): Student => ({
    id: "s1",
    name: "Ada Lovelace",
    first_name: "Ada",
    last_name: "Lovelace",
    email: "ada@example.com",
    city: "Nairobi",
    state: "",
    country: "Kenya",
    age: 16,
    gender: "Female",
    anchor: false,
    timeWindows: [window]
}) as unknown as Student;

const fields = (student: Student) => validateNewStudent(student).map(error => error.field);

describe("joinName", () => {
    it("joins the first and the last name with a space", () => {
        expect(joinName("Ada", "Lovelace")).toBe("Ada Lovelace");
    });

    it("trims them, and leaves out one that is blank or missing", () => {
        expect(joinName("  Ada ", " Lovelace  ")).toBe("Ada Lovelace");
        expect(joinName("Ada", "")).toBe("Ada");
        expect(joinName(undefined, "Lovelace")).toBe("Lovelace");
        expect(joinName(null, null)).toBe("");
    });
});

describe("validateNewStudent", () => {
    it("has nothing to say about a student with every field filled in", () => {
        expect(validateNewStudent(complete())).toEqual([]);
    });

    it("needs a first name and a last name, each", () => {
        expect(fields({ ...complete(), first_name: "" })).toEqual(["first_name"]);
        expect(fields({ ...complete(), last_name: "   " })).toEqual(["last_name"]);
        expect(fields({ ...complete(), first_name: undefined, last_name: null })).toEqual(["first_name", "last_name"]);
        expect(validateNewStudent({ ...complete(), first_name: "" })[0].message).toBe("First name is required");
    });

    it("accepts a short name, as long as there is a first and a last, since the joined name is not checked for its length", () => {
        expect(validateNewStudent({ ...complete(), name: "Al Li", first_name: "Al", last_name: "Li" })).toEqual([]);
        expect(validateNewStudent({ ...complete(), name: "Al", first_name: "A", last_name: "L" })).toEqual([]);
    });

    it("still checks the other fields: email, city, country, age and availability", () => {
        expect(fields({ ...complete(), email: "nope" })).toEqual(["email"]);
        expect(fields({ ...complete(), city: "" })).toEqual(["city"]);
        expect(fields({ ...complete(), country: "" })).toEqual(["country"]);
        expect(fields({ ...complete(), age: 40 })).toEqual(["age"]);
        expect(fields({ ...complete(), timeWindows: [] })).toEqual(["timeWindows"]);
    });

    it("needs a state for a student in the United States", () => {
        expect(fields({ ...complete(), country: "USA", state: "" })).toEqual(["state"]);
        expect(validateNewStudent({ ...complete(), country: "USA", state: "OR" })).toEqual([]);
    });
});
