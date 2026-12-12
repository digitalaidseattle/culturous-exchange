import { describe, expect, it, vi } from 'vitest';
import { SupabaseConfiguration, SupabaseDAO } from '@digitalaidseattle/supabase';
import { CEStudentListDao } from './ceStudentListDao';

describe('CEStudentListDao', () => {
  it('uses the computed name for name sorting and preserves other sort fields', async () => {
    vi.spyOn(SupabaseConfiguration, 'getInstance').mockReturnValue({ getSupabaseClient: () => ({}) } as never);
    const find = vi.spyOn(SupabaseDAO.prototype, 'find').mockResolvedValue({ rows: [], totalRowCount: 0 });
    const dao = CEStudentListDao.getInstance();
    const query = { page: 1, pageSize: 25, sortField: 'name', sortDirection: 'asc' };

    await dao.find(query);
    expect(find).toHaveBeenLastCalledWith({ ...query, sortField: 'display_name' }, undefined);
    await dao.find({ ...query, sortField: 'email' });
    expect(find).toHaveBeenLastCalledWith({ ...query, sortField: 'email' }, undefined);
    expect(query.sortField).toBe('name');
    vi.restoreAllMocks();
  });
});
