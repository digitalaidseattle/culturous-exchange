import { CEProfile, Facilitator, Student, ValidationError } from "../api/types";
import {
  MIN_NAME_LENGTH,
  MIN_CITY_LENGTH,
  MIN_STUDENT_AGE,
  MAX_STUDENT_AGE,
  MIN_COUNTRY_LENGTH,
  UI_STRINGS,
} from '../constants';

export interface ValidationService<T extends CEProfile> {
  validate(profile: T, field?: string): ValidationError[];
}

export interface Validator<T> {
  validate(data: T): ValidationError[];
}

export class NameValidator implements Validator<CEProfile> {
  validate(profile: CEProfile): ValidationError[] {
    if (profile.name.trim().length < MIN_NAME_LENGTH) {
      return [{ isValid: false, field: 'name', message: `${UI_STRINGS.NAME_AT_LEAST} ${MIN_NAME_LENGTH} ${UI_STRINGS.CHARACTERS}` }]
    }
    return []
  }
}

// CEMT-355: students have separate, mandatory first and last names.
export class FirstNameValidator implements Validator<Student> {
  validate(student: Student): ValidationError[] {
    if ((student.first_name ?? '').trim().length === 0) {
      return [{ isValid: false, field: 'first_name', message: UI_STRINGS.FIRST_NAME_REQUIRED }]
    }
    return []
  }
}

export class LastNameValidator implements Validator<Student> {
  validate(student: Student): ValidationError[] {
    if ((student.last_name ?? '').trim().length === 0) {
      return [{ isValid: false, field: 'last_name', message: UI_STRINGS.LAST_NAME_REQUIRED }]
    }
    return []
  }
}

const EMAIL_REGEX = new RegExp('^[a-zA-Z0-9._]+@[a-zA-Z0-9-]+(\\.[a-zA-Z0-9]+)+$');
export class EmailValidator implements Validator<CEProfile> {
  validate(profile: CEProfile): ValidationError[] {
    if (!profile.email || !EMAIL_REGEX.test(profile.email)) {
      return [{ isValid: false, field: 'email', message: UI_STRINGS.INVALID_EMAIL_FORMAT }]
    }
    return []
  }
}

export class CityValidator implements Validator<CEProfile> {
  validate(profile: CEProfile): ValidationError[] {
    if ((profile.city ?? "").trim().length < MIN_CITY_LENGTH) {
      return [{ isValid: false, field: 'city', message: UI_STRINGS.CITY_REQUIRED }]
    }
    return []
  }
}

export class AgeValidator implements Validator<Student> {
  validate(student: Student): ValidationError[] {
    if (!student.age) {
      return [{ isValid: false, field: 'age', message: UI_STRINGS.STUDENT_AGE_REQUIRED }]
    }
    if (student.age && (student.age < MIN_STUDENT_AGE || student.age > MAX_STUDENT_AGE)) {
      return [{ isValid: false, field: 'age', message: `${UI_STRINGS.AGE_MUST_BETWEEN_PREFIX} ${MIN_STUDENT_AGE} and ${MAX_STUDENT_AGE}.` }]
    }
    return []
  }
}

export class CountryValidator implements Validator<CEProfile> {
  validate(profile: CEProfile): ValidationError[] {
    if ((profile.country ?? "").trim().length < MIN_COUNTRY_LENGTH) {
      return [{ isValid: false, field: 'country', message: UI_STRINGS.COUNTRY_REQUIRED }]
    }
    return []
  }
}

// Country answers that mean the United States, compared after
// trimming, lowercasing, and stripping periods. So "U.S.A." and
// "united states" both match. US students must have a state because
// repeated city names (Portland OR vs Portland ME) make the
// timezone lookup ambiguous without one. CEMT-137.
const US_COUNTRY_VALUES = ['united states', 'united states of america', 'usa', 'us'];

export class StateValidator implements Validator<CEProfile> {
  validate(profile: CEProfile): ValidationError[] {
    const country = (profile.country ?? '').trim().toLowerCase().replace(/\./g, '');
    const isUS = US_COUNTRY_VALUES.includes(country);
    if (isUS && (profile.state ?? '').trim().length === 0) {
      return [{ isValid: false, field: 'state', message: UI_STRINGS.STATE_REQUIRED_US }]
    }
    return []
  }
}

export class TimezoneValidator implements Validator<CEProfile> {
  validate(profile: CEProfile): ValidationError[] {
    console.log(profile);
    if ((profile.time_zone ?? "").trim().length < MIN_NAME_LENGTH) {
      return [{ isValid: false, field: 'time_zone', message: UI_STRINGS.TIMEZONE_REQUIRED }]
    }
    return []
  }
}

const VALID_DAYS = ['Friday', 'Saturday', 'Sunday'];
const VALID_TIME_WINDOW_REGEX = new RegExp('^([0-1]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$');
export class TimeWindowValidator implements Validator<CEProfile> {

  validate(profile: CEProfile): ValidationError[] {
    const timeWindowErrors: ValidationError[] = [];

    if (!profile.timeWindows || profile.timeWindows.length === 0) {
      timeWindowErrors.push({ isValid: false, field: 'timeWindows', message: UI_STRINGS.TIME_WINDOW_REQUIRED });
    }

    for (const tw of profile.timeWindows!) {
      if (!tw.day_in_week || !VALID_DAYS.includes(tw.day_in_week.trim())) {
        timeWindowErrors.push({ isValid: false, field: 'timeWindows', message: UI_STRINGS.DAY_OF_WEEK_MUST_BE });
      }
      if (!tw.start_t || !VALID_TIME_WINDOW_REGEX.test(tw.start_t)) {
        timeWindowErrors.push({ isValid: false, field: 'timeWindows', message: UI_STRINGS.START_TIME_INVALID });
      }
      if (!tw.end_t || !VALID_TIME_WINDOW_REGEX.test(tw.end_t)) {
        timeWindowErrors.push({ isValid: false, field: 'timeWindows', message: UI_STRINGS.END_TIME_INVALID });
      }
    }
    return timeWindowErrors;
  }
}

abstract class ProfileValidationService<T extends CEProfile> implements ValidationService<T> {
  validators: Record<string, Validator<any>>;

  constructor(validators: Record<string, Validator<any>>) {
    this.validators = validators;
  }

  validate(profile: T, field?: string): ValidationError[] {
    if (field && field in this.validators) {
      const validator = this.validators[field];
      return validator.validate(profile);
    } else {
      return Object.values(this.validators).flatMap((validator) =>
        (validator as Validator<T>).validate(profile)
      );
    }
  }
}

class StudentValidationService extends ProfileValidationService<Student> {
  private static _instance: StudentValidationService;

  static getInstance(): StudentValidationService {
    if (!this._instance) {
      this._instance = new StudentValidationService();
    }
    return this._instance;
  }

  constructor() {
    super(
      {
        'first_name': new FirstNameValidator(),
        'last_name': new LastNameValidator(),
        'age': new AgeValidator(),
        'email': new EmailValidator(),
        'city': new CityValidator(),
        'state': new StateValidator(),
        'country': new CountryValidator(),
        'timeWindows': new TimeWindowValidator()
      }
    )
  }
}

class FacilitatorValidationService extends ProfileValidationService<Facilitator> {
  private static _instance: FacilitatorValidationService;

  static getInstance(): FacilitatorValidationService {
    if (!this._instance) {
      this._instance = new FacilitatorValidationService();
    }
    return this._instance;
  }

  private constructor() {
    super(
      {
        'name': new NameValidator(),
        'email': new EmailValidator(),
        'time_zone': new TimezoneValidator(),
        'timeWindows': new TimeWindowValidator()
      }
    )
  }

}


export { StudentValidationService, FacilitatorValidationService }
