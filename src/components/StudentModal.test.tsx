import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Student } from '../api/types';
import StudentModal from './StudentModal';

vi.mock('../services/ValidationService', () => ({
  StudentValidationService: { getInstance: () => ({ validate: () => [] }) }
}));

vi.mock('./StudentForm', () => ({
  default: ({ student, legacyName, onChange }: { student: Student; legacyName: boolean; onChange: (result: { student: Student; valid: boolean }) => void }) => (
    <>
      <span>{legacyName ? 'legacy mode' : 'split mode'}</span>
      <button onClick={() => onChange({ student: { ...student, first_name: ' Ana ', last_name: ' Smith ', name: 'Ana Smith' }, valid: true })}>Edit</button>
    </>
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

  it('keeps the initial name mode while the form changes', () => {
    render(<StudentModal mode="edit" student={{ id: '1', name: 'Legacy Name' } as Student} open onClose={() => {}} onChange={() => {}} />);
    expect(screen.getByText('legacy mode')).toBeTruthy();
    fireEvent.click(screen.getByText('Edit'));
    expect(screen.getByText('legacy mode')).toBeTruthy();
  });
});
