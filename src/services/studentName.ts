import type { Student } from '../api/types';

export function studentDisplayName(student: Pick<Student, 'name' | 'first_name' | 'last_name'>): string {
  const first = student.first_name?.replace(/^ +| +$/g, '');
  const last = student.last_name?.replace(/^ +| +$/g, '');
  return first && last ? `${first} ${last}` : student.name;
}
