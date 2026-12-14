/**
 * CEStudentDao.ts
 *
 * @copyright 2026 Digital Aid Seattle
 *
 */
import { SupabaseConfiguration, SupabaseDAO } from "@digitalaidseattle/supabase";

import { CETimeWindowDao } from './ceTimeWindowDao';
import { Cohort, Student } from "./types";

const DEFAULT_SELECT = '*, timewindow(*)';

function ENTITY_2_JSON(entity: Partial<Student>): any {
  const json = { ...entity };
  delete json.timeWindows;
  delete json.cohorts;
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

class CEStudentDao extends SupabaseDAO<Student> {
  private static instance: CEStudentDao;

  static getInstance() {
    if (!CEStudentDao.instance) {
      CEStudentDao.instance = new CEStudentDao(SupabaseConfiguration.getInstance().getSupabaseClient(),
        'student',
        {
          select: DEFAULT_SELECT,
          mapper: JSON_2_ENTITY
        });
    }
    return CEStudentDao.instance;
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
      const enrolled = new Set<string>(await this.client
        .from('enrollment')
        .select('student_id')
        .then((resp: any) => {
          return (resp.data ?? []).map((row: any) => row.student_id)
        }))
      // The enrolled students are left out here, not in the query: a `not in` list of every enrolled student's id
      // makes the address of the request so long that the server refuses it, once there are a few dozen.
      return this.client
        .from('student')
        .select(DEFAULT_SELECT)
        .then((resp: any) => {
          if (resp.data) {
            return resp.data
              .filter((student: any) => !enrolled.has(student.id))
              .map((student: any) => this.mapJson(student))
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
