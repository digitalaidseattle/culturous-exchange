import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StudentForm from './StudentForm';
import type { Student } from '../api/types';

vi.mock('../api/ceStudentDao', () => ({
  CEStudentDao: { getInstance: () => ({ getCohortsForStudent: async () => [] }) }
}));

afterEach(cleanup);
const student = { id: '1', name: '', email: 'ana@example.com', city: 'Paris', country: 'France', age: 15, gender: 'Female', tz_offset: 0, anchor: false, timeWindows: [] } as Student;

describe('student name form', () => {
  it('saves separate names and keeps the legacy name in sync', () => {
    const onChange = vi.fn();
    const { container } = render(<StudentForm student={student} onChange={onChange} />);
    const first = container.querySelector<HTMLInputElement>('input[name="first_name"]')!;
    const last = container.querySelector<HTMLInputElement>('input[name="last_name"]')!;
    fireEvent.change(first, { target: { value: 'Ana' } });
    expect(container.textContent).not.toContain('Last name is required');
    expect(onChange.mock.lastCall?.[0].valid).toBe(false);
    fireEvent.change(last, { target: { value: ' ' } });
    expect(container.textContent).toContain('Last name is required');
    fireEvent.change(last, { target: { value: 'Smith' } });
    expect(onChange.mock.lastCall?.[0].student).toMatchObject({ first_name: 'Ana', last_name: 'Smith', name: 'Ana Smith' });
  });

  it('validates the first name using its own field error', () => {
    const onChange = vi.fn();
    const { container } = render(<StudentForm student={student} onChange={onChange} />);
    fireEvent.change(container.querySelector('input[name="first_name"]')!, { target: { value: ' ' } });
    expect(container.textContent).toContain('First name is required');
    expect(container.textContent).not.toContain('Last name is required');
  });

  it('updates both split fields and the full name when editing', () => {
    const onChange = vi.fn();
    const { container } = render(<StudentForm student={{ ...student, name: 'Ana Smith', first_name: 'Ana', last_name: 'Smith' }} onChange={onChange} />);
    fireEvent.change(container.querySelector('input[name="last_name"]')!, { target: { value: 'Jones' } });
    expect(onChange.mock.lastCall?.[0].student).toMatchObject({ first_name: 'Ana', last_name: 'Jones', name: 'Ana Jones' });
  });
});
