/**
 * ceCohortDao.test.ts
 *
 * Tests for CECohortDao.nameExists (PR #182): the duplicate-cohort-name check
 * used by the Get Started card.
 *
 * @copyright 2026 Digital Aid Seattle
 */
import { describe, expect, it, vi } from 'vitest';

import { CECohortDao } from './ceCohortDao';

// Builds a fake supabase client whose query chain resolves to `resp`
function fakeClient(resp: { data?: any; error?: any }) {
    const chain: any = {};
    chain.from = vi.fn(() => chain);
    chain.select = vi.fn(() => chain);
    chain.ilike = vi.fn(() => chain);
    chain.limit = vi.fn(() => chain);
    chain.then = (resolve: any, reject: any) => Promise.resolve(resp).then(resolve, reject);
    return chain;
}

describe('CECohortDao.nameExists', () => {
    it('returns true when a row matches', async () => {
        const client = fakeClient({ data: [{ id: 'abc' }] });
        const dao = new CECohortDao(client, 'cohort');
        expect(await dao.nameExists('Winter 2025')).toBe(true);
        expect(client.from).toHaveBeenCalledWith('cohort');
        expect(client.select).toHaveBeenCalledWith('id');
        expect(client.limit).toHaveBeenCalledWith(1);
    });

    it('returns false when nothing matches', async () => {
        const dao = new CECohortDao(fakeClient({ data: [] }), 'cohort');
        expect(await dao.nameExists('Nope')).toBe(false);
    });

    it('treats a null data payload as no match', async () => {
        const dao = new CECohortDao(fakeClient({ data: null }), 'cohort');
        expect(await dao.nameExists('Nope')).toBe(false);
    });

    it('matches case-insensitively via ilike on the name column, trimming whitespace', async () => {
        const client = fakeClient({ data: [] });
        await new CECohortDao(client, 'cohort').nameExists('  Winter 2025  ');
        expect(client.ilike).toHaveBeenCalledWith('name', 'Winter 2025');
    });

    it('escapes LIKE wildcards and backslashes so they match literally', async () => {
        const client = fakeClient({ data: [] });
        await new CECohortDao(client, 'cohort').nameExists('100%_done\\x');
        expect(client.ilike).toHaveBeenCalledWith('name', '100\\%\\_done\\\\x');
    });

    it('throws the supabase error so the UI can show "Unable to validate"', async () => {
        const err = { message: 'boom' };
        const dao = new CECohortDao(fakeClient({ error: err }), 'cohort');
        await expect(dao.nameExists('x')).rejects.toBe(err);
    });
});
