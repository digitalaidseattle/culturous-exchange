import { describe, expect, it } from "vitest";
import { Student, TimeWindow } from "../api/types";
import { AgeValidator, CityValidator, CountryValidator, NameValidator, StateValidator, StudentValidationService, TimeWindowValidator } from "./ValidationService";
describe("SpeadsheetValidationService", () => {
    it('accepts short names and rejects blank names', () => {
        const validator = new NameValidator();
        expect(validator.validate({ name: 'Li' } as Student)).toEqual([]);
        expect(validator.validate({ name: ' ' } as Student)).toEqual([
            { isValid: false, field: 'name', message: 'Name is required' }
        ]);
    });
    it('validates separate student names', () => {
        const validator = StudentValidationService.getInstance();
        const student = { first_name: ' ', last_name: 'Smith' } as Student;
        expect(validator.validate(student, 'first_name')).toEqual([
            { isValid: false, field: 'first_name', message: 'First name is required' }
        ]);
        expect(validator.validate(student, 'last_name')).toEqual([]);
        student.first_name = 'Ana';
        student.last_name = '';
        expect(validator.validate(student, 'first_name')).toEqual([]);
        expect(validator.validate(student, 'last_name')).toEqual([
            { isValid: false, field: 'last_name', message: 'Last name is required' }
        ]);
    });
    it('requires both names in full student validation', () => {
        const student = {
            name: 'Ana Smith', first_name: 'Ana', last_name: 'Smith', age: 15,
            email: 'ana@example.com', city: 'Paris', country: 'France',
            timeWindows: [{ day_in_week: 'Friday', start_t: '07:00:00', end_t: '12:00:00' }]
        } as Student;
        const validator = StudentValidationService.getInstance();
        expect(validator.validate(student)).toEqual([]);
        student.last_name = '';
        expect(validator.validate(student)).toEqual([
            { isValid: false, field: 'last_name', message: 'Last name is required' }
        ]);
    });
    it("validate age", () => {
        const validator = new AgeValidator();
        const student = {
            age: null
        } as Student;
        let response = validator.validate(student);
        expect(response.length).toBe(1);
        expect(response[0].isValid).toBe(false);
        student.age = 12;
        response = validator.validate(student);
        expect(response.length).toBe(1);
        expect(response[0].isValid).toBe(false);
        expect(response[0].message).toBe('Age must between 13 and 19.');
        student.age = 20;
        response = validator.validate(student);
        expect(response.length).toBe(1);
        expect(response[0].isValid).toBe(false);
        expect(response[0].message).toBe('Age must between 13 and 19.');
        student.age = 13;
        response = validator.validate(student);
        expect(response.length).toBe(0);
    });
    it("validate country", () => {
        const validator = new CountryValidator();
        const student = {
            country: ""
        } as Student;
        let response = validator.validate(student);
        expect(response.length).toBe(1);
        expect(response[0].isValid).toBe(false);
        expect(response[0].message).toBe('Country is required');
        student.country = " ";
        expect(validator.validate(student)).toHaveLength(1);
        student.country = "A";
        expect(validator.validate(student)).toHaveLength(0);
        student.country = "Peru";
        response = validator.validate(student);
        expect(response.length).toBe(0);
    });
    it("validate country", () => {
        const validator = new CountryValidator();
        const student = {
            country: ""
        } as Student;
        let response = validator.validate(student);
        expect(response.length).toBe(1);
        expect(response[0].isValid).toBe(false);
        expect(response[0].message).toBe('Country is required');
        student.country = "Peru";
        response = validator.validate(student);
        expect(response.length).toBe(0);
    });
    it("validate city", () => {
        const validator = new CityValidator();
        const student = {
            city: ""
        } as Student;
        let response = validator.validate(student);
        expect(response.length).toBe(1);
        expect(response[0].isValid).toBe(false);
        expect(response[0].message).toBe('City is required');
        student.city = " ";
        expect(validator.validate(student)).toHaveLength(1);
        student.city = "A";
        expect(validator.validate(student)).toHaveLength(0);
        student.city = "Aiea";
        response = validator.validate(student);
        expect(response.length).toBe(0);
    });
    it("validate state", () => {
        const validator = new StateValidator();

        // US student without a state fails
        const student = {
            country: "United States",
            state: ""
        } as Student;
        let response = validator.validate(student);
        expect(response.length).toBe(1);
        expect(response[0].isValid).toBe(false);
        expect(response[0].message).toBe('State is required for students in the United States');

        // US country spelling variants still require a state
        student.country = "U.S.A.";
        response = validator.validate(student);
        expect(response.length).toBe(1);

        student.country = "  usa  ";
        response = validator.validate(student);
        expect(response.length).toBe(1);

        // US student with a state passes
        student.country = "United States";
        student.state = "Oregon";
        response = validator.validate(student);
        expect(response.length).toBe(0);

        // Non-US student without a state passes
        student.country = "Peru";
        student.state = "";
        response = validator.validate(student);
        expect(response.length).toBe(0);

        // Missing state field entirely on a non-US student passes
        student.state = undefined;
        response = validator.validate(student);
        expect(response.length).toBe(0);
    });
    it("validate timewindows", () => {
        const validator = new TimeWindowValidator();
        const student = {
            timeWindows: [] as TimeWindow[]
        } as Student;
        let response = validator.validate(student);
        expect(response.length).toBe(1);
        expect(response[0].message).toBe('A time window is required.');
        student.timeWindows = [{ day_in_week: "Friday", start_t: "07:00:00", end_t: "12:00:00" } as TimeWindow];
        response = validator.validate(student);
        expect(response.length).toBe(0);
    });
});
