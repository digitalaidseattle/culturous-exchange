import React, { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { Student } from '../api/types';
import StudentForm from './StudentForm';
import { UI_STRINGS } from '../constants';
import { StudentValidationService } from '../services/ValidationService';

interface Props {
  mode: 'add' | 'edit';
  student: Student;
  open: boolean;
  onClose: () => void;
  onChange: (updated: Student) => void;
}

const StudentModal: React.FC<Props> = ({ mode, student, open, onClose, onChange }) => {
  const validationService = StudentValidationService.getInstance();

  const [updated, setUpdated] = useState<Student>(student);
  const [valid, setValid] = useState<boolean>(false);
  const legacyName = Boolean(student.name) && !student.first_name && !student.last_name;

  useEffect(() => {
    if (open) {
      setValid(false);
    }
  }, [open]);

  useEffect(() => {
    setUpdated(student);
  }, [student]);

  function handleChange(result: { student: Student; valid: boolean }) {
    setUpdated(result.student);
    setValid(result.valid);
  };

  function handleSubmit(): void {
    const errors = validationService.validate(updated);
    if (errors.length === 0) {
      onChange({
        ...updated,
        first_name: updated.first_name?.trim() ?? updated.first_name,
        last_name: updated.last_name?.trim() ?? updated.last_name
      });
    } else {
      setValid(false);
    }
  }

  return (
    <React.Fragment>
      <Dialog
        open={open}
        onClose={onClose}
        fullWidth
        maxWidth={'md'}
      >
        <DialogTitle>{mode === 'add' ? `${UI_STRINGS.NEW} ${UI_STRINGS.DETAILS}` : `${UI_STRINGS.EDIT} ${UI_STRINGS.DETAILS}`}</DialogTitle>
        <DialogContent>
          <StudentForm
            key={student.id}
            student={updated}
            legacyName={legacyName}
            showCohort={mode === 'edit'}
            onChange={handleChange}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{UI_STRINGS.CANCEL}</Button>
          <Button
            type="submit"
            color="primary"
            variant="contained"
            disabled={!valid}
            onClick={handleSubmit}
          >
            {UI_STRINGS.SUBMIT}
          </Button>
        </DialogActions>
      </Dialog>
    </React.Fragment>
  );
}

export default StudentModal;

