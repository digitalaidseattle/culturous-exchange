/**
 * CEStudentDao.ts
 *
 * @copyright 2026 Digital Aid Seattle
 *
 */
import { SupabaseConfiguration, SupabaseDAO } from '@digitalaidseattle/supabase';
import { DataAccessOptions, QueryModel } from '@digitalaidseattle/core';
import { CETimeWindowDao } from './ceTimeWindowDao';
import { Cohort, Student } from "./types";

const DEFAULT_SELECT = '*, timewindow(*), enrollment(*, cohort(*))';

function studentQueryField(field: string): string {
  return field === 'name' ? 'display_name' : field;
}

function mapStudentQuery(queryModel: QueryModel): QueryModel {
  return {
    ...queryModel,
    sortField: studentQueryField(queryModel.sortField),
    ...(queryModel.filterModel && {
      filterModel: {
        ...queryModel.filterModel,
        items: queryModel.filterModel.items.map(item => ({
          ...item,
          field: studentQueryField(item.field)
        }))
      }
    })
  };
}

function JSON_2_ENTITY(json: any): Student {
  const timeWindowDao = CETimeWindowDao.getInstance();
  const student = {
    ...json,
    timeWindows: (json.timewindow ?? []).map((js: any) => timeWindowDao.mapJson(js)),
    cohorts: (json.enrollment ?? []).map((js: any) => js.cohort as Cohort)
  }
  delete student.timewindow
  delete student.enrollment
  return student
}

class CEStudentListDao extends SupabaseDAO<Student> {
  private static instance: CEStudentListDao;

  static getInstance() {
    if (!CEStudentListDao.instance) {
      CEStudentListDao.instance = new CEStudentListDao(SupabaseConfiguration.getInstance().getSupabaseClient(), 'student', { select: DEFAULT_SELECT });
    }
    return CEStudentListDao.instance;
  }

  find(queryModel: QueryModel, opts?: DataAccessOptions<Student>) {
    return super.find(mapStudentQuery(queryModel), opts);
  }

  mapJson(json: any): Student {
    return JSON_2_ENTITY(json)
  }
}

export { CEStudentListDao };
