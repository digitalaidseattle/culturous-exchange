import type { Student } from '../api/types';

export function studentDisplayName(student: Pick<Student, 'name' | 'first_name' | 'last_name'>): string {
  const first = student.first_name;
  const last = student.last_name;
  return first && last ? `${first} ${last}` : student.name;
}
