import { studentDisplayName } from '../../services/studentName';

/**
 *  TimeLine.tsx
 *
 *  @copyright 2025 Digital Aid Seattle
 *
 */

import { Fragment, useContext, useEffect, useState } from "react";

import {
    DndContext,
    DragEndEvent,
    DragOverlay,
    DragStartEvent,
    DropAnimation,
    KeyboardSensor,
    PointerSensor,
    closestCorners,
    defaultDropAnimation,
    useSensor,
    useSensors
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    IconButton,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography
} from "@mui/material";
import { addHours, compareAsc, getHours, isFriday, isSaturday, isSunday } from "date-fns";

import { MoreOutlined, StarFilled, StarOutlined } from "@ant-design/icons";
import { Identifier } from "@digitalaidseattle/core";
import "@digitalaidseattle/draganddrop/dist/draganddrop.css";
import { CEGroupDao } from "../../api/ceGroupDao";
import { CEPlanDao } from "../../api/cePlanDao";
import { CEPlanService } from "../../services/plan/cePlanService";
import { Group, Placement, Plan, Student, TimeWindow } from "../../api/types";
import { ENDING_HOUR, OFFICE_HOURS, STARTING_HOUR, UI_STRINGS, WAITLIST_ID } from '../../constants';
import { studentMover } from "../../services/plan/studentMover";
import StudentModal from "../../components/StudentModal";
import { FacilitatorMenu } from "./FacilitatorMenu";
import { PlanContext } from "./PlanContext";
import { ViewDetailsContext } from "./ViewDetailsContext";

type TimeRow = {
    id: Identifier;
    groupId: Identifier;
    studentId: Identifier | null;
    label: string;
    type: 'group' | 'anchor' | 'student' | 'waitlist' | 'facilitator';
    friday: boolean[];
    saturday: boolean[];
    sunday: boolean[];
}

function calcAvailability(time_windows: TimeWindow[]): { friday: any; saturday: any; sunday: any; } {
    const range = ENDING_HOUR - STARTING_HOUR + 1
    const friday = Array(range).fill(false);
    const saturday = Array(range).fill(false);
    const sunday = Array(range).fill(false);
    time_windows.forEach(tw => {
        let timeCounter = tw.start_date_time;
        while (compareAsc(timeCounter, tw.end_date_time) !== 1) {
            const index = getHours(timeCounter) - STARTING_HOUR;
            if (index < range) {
                if (isFriday(timeCounter)) {
                    friday[index] = true;
                } else if (isSaturday(timeCounter)) {
                    saturday[index] = true;
                } else if (isSunday(timeCounter)) {
                    sunday[index] = true;
                }
            }
            timeCounter = addHours(timeCounter, 1);
        }
    });
    return {
        friday: friday,
        saturday: saturday,
        sunday: sunday
    }
}

interface SortableRowProps {
    id: string;
    row: TimeRow;
}
const SortableRow: React.FC<SortableRowProps> = ({ id, row }) => {
    const groupDao = CEGroupDao.getInstance();

    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [group, setGroup] = useState<Group>();
    const { plan, setPlan } = useContext(PlanContext);

    const style = {
        height: '20px',
        width: '200px',
        padding: 2,
        transform: CSS.Transform.toString(transform),
        transition,
        cursor: "grab",
        borderTop: (row.type === 'group' || row.type === 'waitlist') ? '2px solid black' : '1px solid black',
        borderBottom: (row.type === 'group' || row.type === 'waitlist') ? '2px solid black' : '1px solid black',
    };

    useEffect(() => {
        if (row.type === 'group') {
            groupDao.getById(row.groupId)
                .then(group => setGroup(group!))
        }
    }, [row]);

    const handleClick = (event: React.MouseEvent<HTMLElement>) => {
        setAnchorEl(event.currentTarget);
    };

    function labelCell(row: TimeRow) {
        switch (row.type) {
            case 'group':
                return (
                    <TableCell style={style}>
                        <Stack direction={'row'} spacing={{ xs: 1, sm: 1 }} >
                            <IconButton size="small" onClick={handleClick}>
                                <MoreOutlined />
                            </IconButton>
                            <Typography fontWeight={600}>{row.label}</Typography>
                        </Stack>
                    </TableCell>
                )
            case 'waitlist':
                return (
                    <TableCell style={style}>
                        <Stack direction={'row'} spacing={{ xs: 1, sm: 1 }} >
                            <Typography fontWeight={600}>{row.label}</Typography>
                        </Stack>
                    </TableCell>
                )
            case 'facilitator':
                return (
                    <TableCell style={style}>
                        <Stack direction={'row'} spacing={{ xs: 1, sm: 1 }} >
                            <Typography fontWeight={600}>Facilitator: {row.label}</Typography>
                        </Stack>
                    </TableCell>
                )
            default:
                const icon = row.type === 'anchor'
                    ? <StarFilled style={{ fontSize: '150%', color: 'green' }} />
                    : <StarOutlined style={{ fontSize: '150%', color: 'gray' }} />;
                return (
                    <TableCell style={style}>
                        <Stack direction={'row'} spacing={{ xs: 1, sm: 1 }}>
                            {icon}
                            <Typography>{row.label}</Typography>
                        </Stack>
                    </TableCell>
                )

        }
    }

    function dayCells(row: TimeRow) {
        const size = '20px';
        const color = row.type === 'group'
            ? '#90ee90'
            : '#90e9eeff';
        const style = {
            width: size,
            padding: 0,
            height: size
        }
        return (
            <Fragment key={row.id} >
                {row.friday.map((available, idx) =>
                    <td key={`${row.id}-f-${idx}`}
                        style={{ ...style, backgroundColor: available ? color : 'white' }}>
                        {available ? '✓' : ''}
                    </td>
                )}
                {row.saturday.map((available, idx) =>
                    <td key={`${row.id}-f-${idx}`}
                        style={{ ...style, backgroundColor: available ? color : 'white' }}>
                        {available ? '✓' : ''}
                    </td>
                )}
                {row.sunday.map((available, idx) =>
                    <td key={`${row.id}-f-${idx}`}
                        style={{ ...style, backgroundColor: available ? color : 'white' }}>
                        {available ? '✓' : ''}
                    </td>
                )}
            </Fragment>
        )
    }

    function refresh() {
        CEPlanDao.getInstance()
            .getById(plan.id!)
            .then(updated => setPlan(updated!));
    }

    switch (row.type) {
        case 'group':
            return (
                <TableRow ref={setNodeRef} style={style} hover>
                    {labelCell(row)}
                    {dayCells(row)}
                    <FacilitatorMenu anchorElement={anchorEl} group={group!} onChange={() => refresh()} />
                </TableRow>
            )
        case 'waitlist':
            return (
                <TableRow ref={setNodeRef} style={style} hover>
                    {labelCell(row)}
                    {dayCells(row)}
                </TableRow>
            )
        default:
            return (
                <TableRow ref={setNodeRef} {...attributes} {...listeners} style={style} hover>
                    {labelCell(row)}
                    {dayCells(row)}
                </TableRow>
            )
    }

}

export const TimeLine: React.FC = () => {
    const planService = CEPlanService.getInstance()

    const { plan, setPlan } = useContext(PlanContext);
    const { viewDetails } = useContext(ViewDetailsContext);

    const [initialized, setInitialized] = useState<boolean>(false);
    const [rows, setRows] = useState<TimeRow[]>([]);
    const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
    const [selectedRow, setSelectedRow] = useState<TimeRow>();

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5, // Enable sort function when dragging 5px   💡 here!!!
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );
    const dropAnimation: DropAnimation = {
        ...defaultDropAnimation,
    };

    useEffect(() => {
        // If plan is not defined, we don't want to initialize
        if (plan) {
            refresh();
        }
    }, [plan, viewDetails, initialized]);

    function refresh() {
        setInitialized(false);
        setRows(calculateRows(plan));
        setInitialized(true);
    }

    function createStudentRows(placements: Placement[]): TimeRow[] {
        const rows = placements.map(placement => {
            const { friday, saturday, sunday } = calcAvailability(placement.student?.timeWindows!)
            const row = {
                id: placement.student_id,
                groupId: placement.group_id,
                studentId: placement.student_id,
                label: placement.student ? studentDisplayName(placement.student) : '',
                type: placement.anchor ? 'anchor' : 'student',
                friday: friday,
                saturday: saturday,
                sunday: sunday,
            } as TimeRow;
            return row;
        })
        return rows;
    }

    function createGroupRow(group: Group): TimeRow {
        const response = calcAvailability(group.time_windows!)
        return {
            id: group.id,
            groupId: group.id,
            label: group.name,
            type: 'group',
            friday: response.friday,
            saturday: response.saturday,
            sunday: response.sunday,
        } as TimeRow
    }

    function createFacilitatorRows(group: Group): TimeRow[] {
        const rows = (group.assignments ?? [])
            .map(assignment => {
                const facilitator = assignment.facilitator;
                const { friday, saturday, sunday } = calcAvailability(facilitator!.timeWindows ?? [])
                const row = {
                    id: facilitator!.id,
                    groupId: group.id,
                    studentId: null,
                    label: facilitator!.name,
                    type: 'facilitator',
                    friday: friday,
                    saturday: saturday,
                    sunday: sunday,
                } as TimeRow;
                return row;
            })
        return rows;
    }

    function createWaitlistRow(): TimeRow {
        const response = calcAvailability([])
        return {
            id: WAITLIST_ID,
            groupId: WAITLIST_ID,
            label: UI_STRINGS.WAITLIST,
            type: 'waitlist',
            friday: response.friday,
            saturday: response.saturday,
            sunday: response.sunday,
        } as TimeRow
    }

    function calculateRows(plan: Plan): TimeRow[] {
        const tempRows: TimeRow[] = [];
        plan.groups
            .sort((g0, g1) => g0.name.localeCompare(g1.name))
            .forEach(group => {
                tempRows.push(createGroupRow(group));
                if (viewDetails.showGroupDetails) {
                    createFacilitatorRows(group)
                        .forEach(fRow => tempRows.push(fRow));
                    tempRows.push();
                }
                if (viewDetails.showStudentDetails) {
                    createStudentRows(plan.placements.filter(p => p.group_id === group.id))
                        .forEach(sRow => tempRows.push(sRow));
                }
            });
        tempRows.push(createWaitlistRow());
        createStudentRows(plan.placements.filter(p => !p.group_id))
            .forEach(sRow => { tempRows.push(sRow) });
        return tempRows;
    }

    const handleDragStart = ({ active }: DragStartEvent) => {
        setSelectedRow(rows.find(row => row.id === active.id))
    };

    const handleDragEnd = ({ active, over }: DragEndEvent) => {
        if (active.id !== over?.id) {
            const activeIndex = rows.findIndex((row) => row.id === active.id);
            const overIndex = rows.findIndex((row) => row.id === over!.id);
            const activeRow = rows[activeIndex];
            const overRow = rows[overIndex];
            if (activeRow !== undefined && overRow !== undefined) {
                setRows(arrayMove(rows, activeIndex, overIndex));
                studentMover.run(plan, activeRow.studentId!, overRow.groupId)
                    .then(moved => {
                        planService.save(moved)
                            .then(saved => {
                                setPlan(saved);
                                refresh();
                            })
                    })
                    .finally(() => setSelectedRow(undefined))
            }
        }
    };

    return (
        <>
            {!plan &&
                <Typography>No plan found.</Typography>
            }
            {initialized &&
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCorners}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                >
                    <Table border={1} style={{ borderCollapse: 'collapse', width: '100%' }}>
                        <TableHead>
                            <tr>
                                <th style={{ minWidth: '250px' }} rowSpan={2}>
                                </th>
                                <th colSpan={OFFICE_HOURS.length} style={{ textAlign: 'center' }}>
                                    Friday
                                </th>
                                <th colSpan={OFFICE_HOURS.length} style={{ textAlign: 'center' }}>
                                    Saturday
                                </th>
                                <th colSpan={OFFICE_HOURS.length} style={{ textAlign: 'center' }}>
                                    Sunday
                                </th>
                            </tr>
                            <tr>
                                {OFFICE_HOURS.map((hour, idx) =>
                                    <th key={`fri-${idx}`} style={{ minWidth: "25px", textAlign: 'center' }}>
                                        {hour}
                                    </th>
                                )}
                                {OFFICE_HOURS.map((hour, idx) =>
                                    <th key={`sat-${idx}`} style={{ minWidth: "25px", textAlign: 'center' }}>
                                        {hour}
                                    </th>
                                )}
                                {OFFICE_HOURS.map((hour, idx) =>
                                    <th key={`sun-${idx}`} style={{ minWidth: "25px", textAlign: 'center' }}>
                                        {hour}
                                    </th>
                                )}
                            </tr>
                        </TableHead>
                        <TableBody>
                            {rows.map((row, idx) =>
                                <SortableRow key={idx} id={`${row.id}`} row={row} />
                            )}
                        </TableBody>
                        <DragOverlay dropAnimation={dropAnimation}>
                            {selectedRow ?
                                <SortableRow id={`${selectedRow.id}`} row={selectedRow} />
                                : null}
                        </DragOverlay>
                    </Table>
                </DndContext >
            }
            {
                selectedStudent &&
                <StudentModal
                    mode={'edit'}
                    student={selectedStudent!}
                    open={selectedStudent !== null}
                    onClose={() => setSelectedStudent(null)}
                    onChange={() => setSelectedStudent(null)} />
            }
        </>
    )
};
