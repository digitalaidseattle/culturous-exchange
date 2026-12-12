import { studentDisplayName } from '../services/studentName';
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
import React, { useEffect, useState } from "react";
import { CEProfile, Student } from "../api/types";
import { UI_STRINGS } from '../constants';
import { CEStudentService } from "../services/student/CEStudentService";
import StudentForm from "./StudentForm";
import { StudentValidationService } from "../services/ValidationService";
import { useNotifications } from "@digitalaidseattle/core";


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
          selected.map((s_id) => studentDisplayName(findFacilitator(s_id)!)).join(", ")
        }
      >
        {profiles.map((prof) => (
          <MenuItem key={prof.id as string | undefined} value={prof.id as string | undefined}>
            <Checkbox
              checked={selectedProfiles.find((s_id) => s_id === prof.id) !== undefined}
            />
            <ListItemText primary={studentDisplayName(prof)} />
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
  onSubmit: (profiles: CEProfile[]) => void;
}

export const AddStudentModal: React.FC<Props> = ({
  title,
  isOpen,
  onClose,
  onSubmit,
  profiles,
}) => {
  const validationService = StudentValidationService.getInstance();
  const notifications = useNotifications();

  const [mode, setMode] = useState<'select' | 'add'>('select');
  const [disabled, setDisabled] = useState<boolean>(true);

  const [selectedProfiles, setSelectedProfiles] = useState<string[]>([]);
  const [newStudent, setNewStudent] = useState<Student>(CEStudentService.getInstance().empty());

  useEffect(() => {
    if (isOpen) {
      setMode('select');
      setSelectedProfiles([]);
      setNewStudent(CEStudentService.getInstance().empty());
      setDisabled(true);
    }
  }, [isOpen]);

  function handleSelectStudents(result: { selected: string[]; valid: boolean; }): void {
    setSelectedProfiles(result.selected);
    setDisabled(!result.valid);
  }

  function updateStudent(result: { student: Student; valid: boolean; }): void {
    setNewStudent(result.student);
    setDisabled(!result.valid);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); // prevent form from refreshing the page
    if (mode === 'select') {
      const profilesToAdd = profiles.filter(prof => selectedProfiles.includes(prof.id as string));
      onSubmit(profilesToAdd);
      setSelectedProfiles([]);
      return profilesToAdd;
    } else {
      const errors = validationService.validate(newStudent);
      if (errors.length > 0) {
        const errorMessage = errors.map(e => e.message).join('. \n');
        notifications.error(errorMessage);
        console.error('Adding student failed:', errors);
      } else {
        throw new Error('woot');
        // const savedStudent = await CEStudentService.getInstance().save(newStudent);
        // onSubmit([savedStudent]);
        // setSelectedProfiles([]);
        // return [savedStudent];
      }
    }
  }

  return (
    <React.Fragment>
      <Dialog
        open={isOpen}
        onClose={onClose}
        fullWidth={true}
        maxWidth={'lg'}
      >
        <DialogTitle><Typography fontWeight={600}>{title}</Typography></DialogTitle>
        <DialogContent>
          <Stack sx={{ display: "flex", flexWrap: "wrap" }}>
            <Stack direction={'row'} alignItems={'center'}>
              <Radio value="select" checked={mode === 'select'} onChange={() => setMode('select')} />
              <Typography>Add students not assigned to a cohort</Typography>
            </Stack>
            <Collapse in={mode === 'select'} timeout="auto" unmountOnExit>
              <AddForm profiles={profiles} onChange={handleSelectStudents} />
            </Collapse>
            <Divider>Or</Divider>
            <Stack direction={'row'} alignItems={'center'}>
              <Radio value="add" checked={mode === 'add'} onChange={() => setMode('add')} />
              <Typography>Add a student to the cohort</Typography>
            </Stack>
          </Stack>
          <Collapse in={mode === 'add'} timeout="auto" unmountOnExit>
            <Box sx={{ m: 2 }}>
              <StudentForm
                key={newStudent.id}
                student={newStudent}
                legacyName={false}
                showCohort={false}
                onChange={updateStudent} />
            </Box>
          </Collapse>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{UI_STRINGS.CANCEL}</Button>
          <Button
            type="submit"
            color="primary"
            variant="contained"
            disabled={disabled}
            onClick={handleSubmit}>{UI_STRINGS.SUBMIT}</Button>
        </DialogActions>
      </Dialog>
    </React.Fragment >
  );
};

