/**
 * ceStudentDao-name.test.ts
 *
 * CEMT-355: name is kept as the full name built from first and last name.
 *
 * @copyright 2026 Digital Aid Seattle
 */
import { describe, expect, it } from 'vitest';
import { CEStudentDao } from './ceStudentDao';
import { Student } from './types';

const mapEntity = (student: Partial<Student>) => CEStudentDao.prototype.mapEntity(student);

describe('CEStudentDao.mapEntity name sync', () => {
    it('builds name from first and last name', () => {
        const json = mapEntity({ name: 'old', first_name: 'Ana', last_name: 'de la Cruz' });
        expect(json.name).toBe('Ana de la Cruz');
        expect(json.first_name).toBe('Ana');
        expect(json.last_name).toBe('de la Cruz');
    });

    it('leaves name alone for updates that do not touch first or last name', () => {
        const json = mapEntity({ anchor: true });
        expect(json).toEqual({ anchor: true });
    });

    it('keeps the existing name when first and last name are both empty', () => {
        const json = mapEntity({ name: 'Legacy Name', first_name: '', last_name: '' });
        expect(json.name).toBe('Legacy Name');
    });

    it('still strips time windows', () => {
        const json = mapEntity({ first_name: 'Ana', last_name: 'Lee', timeWindows: [] });
        expect(json.timeWindows).toBeUndefined();
    });
});
