/**
 * CEStudentDao.ts
 *
 * @copyright 2026 Digital Aid Seattle
 *
 */
import { CETimeWindowDao } from './ceTimeWindowDao';
import { SupabaseDao } from './SupabaseDao';
import { Cohort, Student } from "./types";
import { getSupabaseClient } from './Configuration';

const DEFAULT_SELECT = '*, timewindow(*)';

function ENTITY_2_JSON(entity: Partial<Student>): any {
  const json = { ...entity };
  delete json.timeWindows;
  // CEMT-355: name stays the full name, built from first and last name,
  // so screens that show student.name need no change.
  if (json.first_name !== undefined || json.last_name !== undefined) {
    const fullName = `${json.first_name ?? ''} ${json.last_name ?? ''}`.trim();
    if (fullName) {
      json.name = fullName;
    }
  }
  return json;
}

function JSON_2_ENTITY(json: any): Student {
  const timeWindowDao = CETimeWindowDao.getInstance();
  const student = {
    ...json,
    timeWindows: (json.timewindow ?? []).map((js: any) => timeWindowDao.mapJson(js))
  }
  delete student.timewindow
  return student
}

class CEStudentDao extends SupabaseDao<Student> {
  private static instance: CEStudentDao;

  static getInstance() {
    if (!CEStudentDao.instance) {
      CEStudentDao.instance = new CEStudentDao(getSupabaseClient(), 'student', { select: DEFAULT_SELECT });
    }
    return CEStudentDao.instance;
  }


  mapJson(json: any): Student {
    return JSON_2_ENTITY(json)
  }

  mapEntity(student: Partial<Student>): any {
    return ENTITY_2_JSON(student);
  }

  async getCohortsForStudent(student: Student): Promise<Cohort[]> {
    try {
      return await this.client
        .from('enrollment')
        .select('cohort(*)')
        .eq('student_id', student.id)
        .then((resp: any) => resp.data.map((json: any) => json.cohort))
    } catch (err) {
      console.error('Unexpected error:', err);
      throw err;
    }
  }

  async findUnenrolled(): Promise<Student[]> {
    try {
      // TODO Scaling this may require using edge function
      const enrollment_ids = await this.client
        .from('enrollment')
        .select('student_id')
        .then((resp: any) => {
          return resp.data?.map((row: any) => row.student_id)
        })
      return this.client
        .from('student')
        .select(DEFAULT_SELECT)
        .not('id', 'in', `(${enrollment_ids})`)
        .then((resp: any) => {
          if (resp.data) {
            return resp.data.map((student: any) => this.mapJson(student))
          }
          else {
            throw new Error('Could not execute query.')
          }
        })
    } catch (err) {
      console.error('Unexpected error:', err);
      throw err;
    }
  }





}

export { CEStudentDao };
