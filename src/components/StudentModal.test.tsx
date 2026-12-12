import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Student } from '../api/types';
import StudentModal from './StudentModal';

vi.mock('../services/ValidationService', () => ({
  StudentValidationService: { getInstance: () => ({ validate: () => [] }) }
}));

vi.mock('./StudentForm', () => ({
  default: ({ student, onChange }: { student: Student; onChange: (result: { student: Student; valid: boolean }) => void }) => (
    <button onClick={() => onChange({ student: { ...student, first_name: ' Ana ', last_name: ' Smith ', name: 'Ana Smith' }, valid: true })}>Edit</button>
  )
}));

afterEach(cleanup);

describe('StudentModal', () => {
  it('trims separate names when submitting', () => {
    const onChange = vi.fn();
    render(<StudentModal mode="add" student={{ id: '1', name: '' } as Student} open onClose={() => {}} onChange={onChange} />);
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.click(screen.getByRole('button', { name: /submit/i }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ first_name: 'Ana', last_name: 'Smith', name: 'Ana Smith' }));
  });
});
