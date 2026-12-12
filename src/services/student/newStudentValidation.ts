/**
 *  newStudentValidation.ts
 *
 *  The checks on a student typed in by hand, whose name is asked for in two parts. It is the usual
 *  student validation, except that the name is checked as a first and a last name (each needed)
 *  rather than as one name of a minimum length.
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { Student, ValidationError } from "../../api/types";
import { UI_STRINGS } from "../../constants";
import { StudentValidationService } from "../ValidationService";

/** `first` and `last` joined by a space, leaving out one that is blank: the student's `name`. */
export const joinName = (first?: string | null, last?: string | null): string =>
    [first, last].map(part => (part ?? '').trim()).filter(part => part.length > 0).join(' ');

/** Every problem with the student, in any field; nothing when the student can be saved. */
export function validateNewStudent(student: Student): ValidationError[] {
    const errors: ValidationError[] = [];
    if ((student.first_name ?? '').trim().length === 0) {
        errors.push({ isValid: false, field: 'first_name', message: UI_STRINGS.FIRST_NAME_REQUIRED });
    }
    if ((student.last_name ?? '').trim().length === 0) {
        errors.push({ isValid: false, field: 'last_name', message: UI_STRINGS.LAST_NAME_REQUIRED });
    }
    // the joined name is made from the two, so they are what is checked for it
    return [...errors, ...StudentValidationService.getInstance().validate(student).filter(error => error.field !== 'name')];
}
