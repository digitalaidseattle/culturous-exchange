import {
  Box,
  Button,
  Checkbox,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Radio,
  Select,
  SelectChangeEvent,
  Stack,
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
        value={selectedProfiles}
        onChange={handleChange}
        input={<OutlinedInput label="Tag" />}
        renderValue={(selected) =>
          selected.map((s_id) => findFacilitator(s_id)!.name).join(", ")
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
 * state the time zone is worked out from. Below it, the students who are not in a cohort yet can be chosen instead.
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
        <DialogContent>
          <Stack sx={{ display: "flex", flexWrap: "wrap" }}>
            <Stack direction={'row'} alignItems={'center'}>
              <Radio value="add" checked={mode === 'add'} onChange={() => setMode('add')} inputProps={{ 'aria-label': UI_STRINGS.ADD_NEW_STUDENT }} />
              <Typography>{UI_STRINGS.ADD_NEW_STUDENT}</Typography>
            </Stack>
            <Collapse in={mode === 'add'} timeout="auto" unmountOnExit>
              <Box sx={{ m: 2 }}>
                <StudentForm
                  student={newStudent}
                  showCohort={false}
                  splitName
                  onChange={updateStudent} />
              </Box>
            </Collapse>
            <Divider>{UI_STRINGS.OR}</Divider>
            <Stack direction={'row'} alignItems={'center'}>
              <Radio value="select" checked={mode === 'select'} onChange={() => setMode('select')} inputProps={{ 'aria-label': UI_STRINGS.ADD_EXISTING_STUDENTS }} />
              <Typography>{UI_STRINGS.ADD_EXISTING_STUDENTS}</Typography>
            </Stack>
            <Collapse in={mode === 'select'} timeout="auto" unmountOnExit>
              <AddForm profiles={profiles} onChange={handleSelectStudents} />
            </Collapse>
          </Stack>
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
