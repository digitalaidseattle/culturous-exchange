import { studentDisplayName } from '../../services/studentName';
/**
 *  StudentsDetailsTable.tsx
 *
 *  @copyright 2025 Digital Aid Seattle
 *
 */
import { useContext, useEffect, useState } from 'react';

import { Button, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import {
  DataGrid,
  getGridNumericOperators,
  getGridStringOperators,
  GridColDef,
  GridFilterModel,
  GridRenderCellParams,
  GridSortModel
} from '@mui/x-data-grid';

import { DeleteOutlined, StarFilled } from '@ant-design/icons';
import { LoadingContext, RefreshContext, useNotifications } from '@digitalaidseattle/core';
import { ConfirmationDialog } from '@digitalaidseattle/mui';
import { PageInfo, QueryModel } from '@digitalaidseattle/core';
import { CEStudentDao } from '../../api/ceStudentDao';
import { Student } from '../../api/types';
import DisplayTimeWindow from '../../components/DisplayTimeWindow';
import { TimeSlots } from '../../components/TimeSlots';
import { DEFAULT_TABLE_PAGE_SIZE, SERVICE_ERRORS, UI_STRINGS } from '../../constants';
import StudentModal from '../../components/StudentModal';
import { CEStudentService } from '../../services/student/CEStudentService';
import { CEStudentListDao } from '../../api/ceStudentListDao';

const StudentsDetailsTable: React.FC = () => {
  const listDao = CEStudentListDao.getInstance();
  const studentDao = CEStudentDao.getInstance();
  const studentService = CEStudentService.getInstance();

  const { setLoading } = useContext(LoadingContext);
  const { refresh, setRefresh } = useContext(RefreshContext);

  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: DEFAULT_TABLE_PAGE_SIZE });
  const [sortModel, setSortModel] = useState<GridSortModel>([{ field: 'name', sort: 'asc' }]);
  const [filterModel, setFilterModel] = useState<GridFilterModel>({ items: [] });
  const [pageInfo, setPageInfo] = useState<PageInfo<Student>>({ rows: [], totalRowCount: 0 });
  const notifications = useNotifications();

  const [showDetails, setShowDetails] = useState<boolean>(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const [deleteStudent, setDeleteStudent] = useState<Student | null>(null);
  const [deleteMessage, setDeleteMessage] = useState<string>(UI_STRINGS.ARE_YOU_SURE_DELETE_STUDENT);
  const [deleteConfirmation, showDeleteConfirmation] = useState<boolean>(false);

  useEffect(() => {
    if (paginationModel && sortModel && filterModel) {
      // Only one filter field is supported at a time in Free MUI distribution
      setLoading(true);
      const queryModel = {
        page: paginationModel.page,
        pageSize: paginationModel.pageSize,
        sortField: sortModel.length === 0 ? 'name' : sortModel[0].field,
        sortDirection: sortModel.length === 0 ? 'asc' : sortModel[0].sort,
        filterModel: filterModel
      } as QueryModel;
      listDao
        .find(queryModel)
        .then((pi) => setPageInfo(pi))
        .catch((err) => console.error(err))
        .finally(() => setLoading(false));
    }
  }, [paginationModel, sortModel, filterModel, refresh]);

  const toggleAnchor = async (student: Student) => {
    try {
      student.anchor = !student.anchor;
      studentDao
        .update(student.id!, { anchor: student.anchor })
        .then((resp) => {
          console.log('Anchor status updated:', resp);
          setRefresh(refresh + 1);
        });
    } catch (error) {
      console.error(SERVICE_ERRORS.ERROR_TOGGLING_ANCHOR, error);
      notifications.error(UI_STRINGS.FAILED_UPDATE_ANCHOR);
      // Revert optimistic update
      setPageInfo({ ...pageInfo });
    }
  };

  function handleDeleteStudent(param: GridRenderCellParams) {
    return (evt: any) => {
      studentDao.getCohortsForStudent(param.row)
        .then((cohorts) => {
          if (cohorts.length > 0) {
            notifications.error(`${UI_STRINGS.CANNOT_DELETE_STUDENT_PREFIX} ${studentDisplayName(param.row)} ${UI_STRINGS.CANNOT_DELETE_STUDENT_SUFFIX}`);
            return;
          } else {
            setDeleteStudent(param.row);
            setDeleteMessage(`${UI_STRINGS.CONFIRM_DELETE_STUDENT_PREFIX} ${studentDisplayName(param.row)}?`);
            showDeleteConfirmation(true);
          }
          evt.stopPropagation()
        })
    }
  }

  function doDeleteStudent() {
    if (deleteStudent) {
      studentService.delete(deleteStudent.id!)
        .then(() => {
          notifications.success(`${UI_STRINGS.DELETION_SUCCESS_PREFIX} ${studentDisplayName(deleteStudent)} ${UI_STRINGS.DELETION_SUCCESS_SUFFIX}`);
          setRefresh(refresh + 1);
        })
        .catch((err) => {
          console.error(`${UI_STRINGS.DELETION_FAILED_PREFIX} ${err.message}`);
          notifications.error(`${UI_STRINGS.DELETION_FAILED_PREFIX} ${err.message}`);
        })
        .finally(() => {
          setSelectedStudent(null);
          showDeleteConfirmation(false);
        })
    }
  }

  function doUpdateStudent(student: Student) {
    studentService.save(student)
      .then(() => {
        notifications.success(`Student ${studentDisplayName(student)} updated successfully`);
        setRefresh(refresh + 1);
      })
      .catch((err) => {
        console.error(`Update failed: ${err.message}`);
        notifications.error(`Update failed: ${err.message}`);
      })
      .finally(() => {
        setSelectedStudent(null);
        setShowDetails(false);
      })
  }

  const columns: GridColDef[] = [
    {
      field: 'id',
      headerName: '',
      width: 75,
      renderCell: (param: GridRenderCellParams) => {
        return (
          <Button
            color='error'
            onClick={handleDeleteStudent(param)} >
            <DeleteOutlined />
          </Button>
        );
      }
    },
    {
      field: 'cohort',
      headerName: UI_STRINGS.COHORT,
      width: 150,
      // Cohort names come from the nested enrollment(*, cohort(*)) select; a student may be in several cohorts.
      renderCell: (params: GridRenderCellParams) => {
        return (params.row.cohorts ?? []).length === 0
          ? <Typography color="textSecondary">{UI_STRINGS.NO_COHORT}</Typography>
          : <Typography>
            {(params.row.cohorts ?? [])
              .filter((cohort: any) => !!cohort.name)
              .map((cohort: any, idx: number) => (
                <span key={cohort.id}>
                  {idx > 0 && ', '}
                  <Link
                    component={RouterLink}
                    to={`/cohort/${cohort.id}`}
                    underline="hover"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {cohort.name}
                  </Link>
                </span>
              ))}
          </Typography>
      },
      // Not a column on the student table, so server-side sort/filter can't use it.
      filterable: false,
      sortable: false,
    },
    {
      field: 'name',
      valueGetter: (_value, row) => studentDisplayName(row),
      headerName: UI_STRINGS.NAME,
      width: 150,
      filterOperators: getGridStringOperators()
        .filter((operator) => listDao.supportedStringFilters().includes(operator.value))
    },
    {
      field: 'email',
      headerName: UI_STRINGS.EMAIL,
      width: 200,
      filterOperators: getGridStringOperators()
        .filter((operator) => listDao.supportedStringFilters().includes(operator.value))

    },
    {
      field: 'city',
      headerName: UI_STRINGS.CITY,
      width: 120,
      filterOperators: getGridStringOperators()
        .filter((operator) => listDao.supportedStringFilters().includes(operator.value))
    },
    {
      field: 'state',
      headerName: UI_STRINGS.STATE,
      width: 100,
      filterOperators: getGridStringOperators()
        .filter((operator) => listDao.supportedStringFilters().includes(operator.value))
    },
    {
      field: 'country',
      headerName: UI_STRINGS.COUNTRY,
      width: 100,
      filterOperators: getGridStringOperators()
        .filter((operator) => listDao.supportedStringFilters().includes(operator.value))
    },
    {
      field: "anchor",
      headerName: UI_STRINGS.ANCHOR,
      width: 75,
      type: "boolean",
      renderCell: (param: GridRenderCellParams) => {
        return (
          <StarFilled
            style={{
              fontSize: "150%",
              color: param.row.anchor ? "green" : "gray",
            }}
            onClick={() => toggleAnchor(param.row)}
          />
        );
      }
    },
    {
      field: 'age',
      headerName: UI_STRINGS.AGE,
      width: 75,
      type: 'number',
      filterOperators: getGridNumericOperators()
        .filter((operator) => listDao.supportedNumberFilters().includes(operator.value))
    },
    {
      field: 'gender',
      headerName: UI_STRINGS.GENDER,
      width: 100,
      filterOperators: getGridStringOperators()
        .filter((operator) => listDao.supportedStringFilters().includes(operator.value))
    },
    {
      field: 'time_zone',
      headerName: UI_STRINGS.TIME_ZONE,
      width: 150,
      filterOperators: getGridStringOperators()
        .filter((operator) => listDao.supportedStringFilters().includes(operator.value))
    },
    {
      field: 'preferences',
      headerName: UI_STRINGS.TIME_SLOTS_LABEL,
      width: 200,
      renderCell: (params) => {
        return <TimeSlots timeWindows={params.row.timeWindows ?? []} />
      },
      filterable: false,
      sortable: false,
    },
    {
      field: 'timeWindows',
      headerName: UI_STRINGS.AVAILABILITIES,
      flex: 1,
      renderCell: (params) => {
        const timeWindows = Array.isArray(params.value) ? params.value : [];
        return <DisplayTimeWindow timeWindows={timeWindows} timezone={params.row.time_zone} />
      },
      filterable: false,
      sortable: false,

    }
  ];


  return (columns &&
    <>
      <DataGrid
        rows={pageInfo.rows}
        columns={columns}
        initialState={{
          columns: {
            columnVisibilityModel: {
              preferences: false,
              timeWindows: false,
            },
          },
        }}
        sx={{
          '& .MuiDataGrid-cell': {
            display: 'flex',
            alignItems: 'center',
          },
        }}
        rowCount={pageInfo.totalRowCount}
        pageSizeOptions={[5, 10, 25, 100]}

        paginationMode="server"
        paginationModel={paginationModel}
        onPaginationModelChange={setPaginationModel}

        sortingMode="server"
        sortModel={sortModel}
        onSortModelChange={setSortModel}

        filterMode="server"
        filterModel={filterModel}
        onFilterModelChange={setFilterModel}

        onRowDoubleClick={(row) => {
          setSelectedStudent(row.row);
          setShowDetails(true);
        }}
      />
      {selectedStudent && (
        <StudentModal
          mode={'edit'}
          student={selectedStudent}
          open={showDetails}
          onClose={() => {
            setSelectedStudent(null);
            setShowDetails(false);
          }}
          onChange={doUpdateStudent} />
      )}
      <ConfirmationDialog
        message={deleteMessage}
        open={deleteConfirmation}
        handleConfirm={function (): void {
          doDeleteStudent();
        }}
        handleCancel={function (): void {
          showDeleteConfirmation(false);
        }} />
    </>
  );
};

export default StudentsDetailsTable;
