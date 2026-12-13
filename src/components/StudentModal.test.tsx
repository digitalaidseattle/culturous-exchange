import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Student } from '../api/types';
import StudentModal from './StudentModal';

vi.mock('../services/ValidationService', () => ({
  StudentValidationService: { getInstance: () => ({ validate: () => [] }) }
}));

vi.mock('./StudentForm', () => ({
  default: ({ student }: { student: Student }) => <span>{`Names: ${student.first_name ?? ''}|${student.last_name ?? ''}`}</span>
}));

afterEach(cleanup);

describe('StudentModal', () => {
  it('prefills a legacy name without saving it', () => {
    const onChange = vi.fn();
    render(<StudentModal mode="edit" student={{ id: '1', name: 'Ana Maria Smith' } as Student} open onClose={() => {}} onChange={onChange} />);
    expect(screen.getByText('Names: Ana|Maria Smith')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

});
