import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Select,
  SelectChangeEvent,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import React, { useEffect, useMemo, useState } from "react";
import { CEProfile, Student } from "../api/types";
import { UI_STRINGS } from '../constants';
import { CEStudentService } from "../services/student/CEStudentService";
import StudentForm from "./StudentForm";
import { validateNewStudent } from "../services/student/newStudentValidation";


const AddForm: React.FC<{
  profiles: CEProfile[],
  onChange: (result: { selected: string[], valid: boolean }) => void
}> = ({ profiles, onChange }) => {

  const [selectedProfiles, setSelectedProfiles] = useState<string[]>([]);
  function handleChange(event: SelectChangeEvent<typeof selectedProfiles>) {
    const ids = event.target.value as unknown as string[];
    setSelectedProfiles(ids);
    onChange({ selected: ids, valid: ids.length > 0 });
  }

  function findFacilitator(id: string) {
    return profiles.find((prof) => id === prof.id);
  }

  return (
    <FormControl id='select' sx={{ m: 1, width: '100%' }} >
      <Select
        sx={{ m: 1, width: "100%" }}
        multiple
        displayEmpty
        value={selectedProfiles}
        onChange={handleChange}
        inputProps={{ 'aria-label': UI_STRINGS.CHOOSE_STUDENTS }}
        input={<OutlinedInput />}
        renderValue={(selected) =>
          selected.length === 0
            ? <Typography color="text.secondary">{profiles.length === 0 ? UI_STRINGS.NO_UNASSIGNED_STUDENTS : UI_STRINGS.CHOOSE_STUDENTS}</Typography>
            : selected.map((s_id) => findFacilitator(s_id)!.name).join(", ")
        }
      >
        {profiles.map((prof) => (
          <MenuItem key={prof.id as string | undefined} value={prof.id as string | undefined}>
            <Checkbox
              checked={selectedProfiles.find((s_id) => s_id === prof.id) !== undefined}
            />
            <ListItemText primary={prof.name} />
          </MenuItem>
        ))}
      </Select>
    </FormControl >
  )
}

interface Props {
  title: string;
  profiles: CEProfile[];
  isOpen: boolean;
  onClose: () => void;
  /** adds students who are not in a cohort to this one */
  onSubmit: (profiles: CEProfile[]) => void;
  /** saves a student typed in by hand and adds them to this cohort; the window stays open, working, until it is done */
  onCreate?: (student: Student) => Promise<void> | void;
}

/** A student with nothing typed in yet. */
const blankStudent = (): Student => ({ ...CEStudentService.getInstance().empty(), first_name: '', last_name: '' });

/**
 * Adds students to the cohort. It opens on the form for a new student: a first and a last name, and every
 * other field the students table has (email, country, anchor, age, gender, availability), with the city and
 * state the time zone is worked out from. A second tab lets the students who are not in a cohort yet be chosen instead.
 */
export const AddStudentModal: React.FC<Props> = ({
  title,
  isOpen,
  onClose,
  onSubmit,
  onCreate,
  profiles,
}) => {
  const [mode, setMode] = useState<'select' | 'add'>('add');
  const [saving, setSaving] = useState<boolean>(false);

  const [selectedProfiles, setSelectedProfiles] = useState<string[]>([]);
  const [newStudent, setNewStudent] = useState<Student>(blankStudent());

  useEffect(() => {
    if (isOpen) {
      setMode('add');
      setSelectedProfiles([]);
      setNewStudent(blankStudent());
      setSaving(false);
    }
  }, [isOpen]);

  // the student can be added once every field is right, not only the ones that were touched
  const newStudentErrors = useMemo(() => validateNewStudent(newStudent), [newStudent]);
  const disabled = saving || (mode === 'add' ? newStudentErrors.length > 0 : selectedProfiles.length === 0);

  function handleSelectStudents(result: { selected: string[]; valid: boolean; }): void {
    setSelectedProfiles(result.selected);
  }

  function updateStudent(result: { student: Student; valid: boolean; }): void {
    setNewStudent(result.student);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); // prevent form from refreshing the page
    if (disabled) {
      return;
    }
    if (mode === 'select') {
      const profilesToAdd = profiles.filter(prof => selectedProfiles.includes(prof.id as string));
      onSubmit(profilesToAdd);
      setSelectedProfiles([]);
    } else {
      setSaving(true);
      try {
        await onCreate?.(newStudent);
      } finally {
        setSaving(false);
      }
    }
  }

  return (
    <React.Fragment>
      <Dialog
        open={isOpen}
        // do not close the window while the student is being saved
        onClose={saving ? undefined : onClose}
        fullWidth={true}
        maxWidth={'md'}
        aria-labelledby="add-student-title"
      >
        <DialogTitle id="add-student-title"><Typography component="span" fontWeight={600}>{title}</Typography></DialogTitle>
        {/* the two ways of adding a student, as tabs along the top */}
        <Tabs
          value={mode}
          onChange={(_event, value: 'select' | 'add') => setMode(value)}
          aria-label={title}
          sx={{ borderBottom: 1, borderColor: 'divider', paddingX: 2 }}>
          <Tab value="add" label={UI_STRINGS.ADD_NEW_STUDENT} id="add-student-tab-add" aria-controls="add-student-panel" disabled={saving} />
          <Tab value="select" label={UI_STRINGS.ADD_EXISTING_STUDENTS} id="add-student-tab-select" aria-controls="add-student-panel" disabled={saving} />
        </Tabs>
        <DialogContent>
          <Box role="tabpanel" id="add-student-panel" aria-labelledby={`add-student-tab-${mode}`} sx={{ paddingTop: 2, minHeight: 490 }}>
            {mode === 'add'
              ? <StudentForm
                student={newStudent}
                showCohort={false}
                splitName
                onChange={updateStudent} />
              : <AddForm profiles={profiles} onChange={handleSelectStudents} />}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>{UI_STRINGS.CANCEL}</Button>
          <Button
            type="submit"
            color="primary"
            variant="contained"
            disabled={disabled}
            onClick={handleSubmit}>{saving ? UI_STRINGS.ADDING_STUDENT : mode === 'add' ? UI_STRINGS.ADD_STUDENT : UI_STRINGS.SUBMIT}</Button>
        </DialogActions>
      </Dialog>
    </React.Fragment >
  );
};
