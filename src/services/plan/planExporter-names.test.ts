/**
 * planExporter-names.test.ts
 *
 * CEMT-355: the plan export has separate First Name and Last Name columns.
 *
 * @copyright 2026 Digital Aid Seattle
 */
import { describe, expect, it } from 'vitest';
import { Plan } from '../../api/types';
import { PlanExporter } from './planExporter';

const plan = {
    groups: [{
        id: 'g1',
        name: 'Group 1',
        time_windows: [],
        assignments: [{ facilitator: { name: 'Jane Smith', email: 'j@x.org', timeWindows: [] } }],
        placements: [
            { group_id: 'g1', student: { name: 'Anna de la Cruz', first_name: 'Anna', last_name: 'de la Cruz', timeWindows: [] } },
            { group_id: 'g1', student: { name: 'Legacy Student', first_name: '', last_name: '', timeWindows: [] } },
        ],
    }],
    placements: [
        { group_id: null, student: { name: 'Wait Listed', first_name: 'Wait', last_name: 'Listed', timeWindows: [] } },
    ],
} as unknown as Plan;

describe('PlanExporter first and last name columns', () => {
    const rows = PlanExporter.getInstance().profileRows(plan);

    it('replaces the Name column with First Name and Last Name', () => {
        for (const row of rows) {
            expect(row).not.toHaveProperty('Name');
            expect(row).toHaveProperty('First Name');
            expect(row).toHaveProperty('Last Name');
        }
    });

    it('puts a facilitator\'s full name under First Name', () => {
        expect(rows[0]['First Name']).toBe('Jane Smith');
        expect(rows[0]['Last Name']).toBe('');
    });

    it('splits student names, including waitlisted students', () => {
        expect(rows[1]['First Name']).toBe('Anna');
        expect(rows[1]['Last Name']).toBe('de la Cruz');
        expect(rows[3]['First Name']).toBe('Wait');
        expect(rows[3]['Last Name']).toBe('Listed');
    });

    it('falls back to the full name for students without first and last name', () => {
        expect(rows[2]['First Name']).toBe('Legacy Student');
        expect(rows[2]['Last Name']).toBe('');
    });
});
