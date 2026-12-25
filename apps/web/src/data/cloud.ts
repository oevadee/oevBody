import type { AnyRow } from '@oevbody/core/sync/rows';

import { supabase } from '../account/client';

import { PAGE, type Cloud } from './store';

/** The schema `body` in oevDB. It fills in the person, and keeps the newest version of a row. */
export const cloud: Cloud = {
  async pull(table, after) {
    const { data, error } = await supabase.from(table).select('*').gt('rev', after).order('rev').limit(PAGE);
    if (error) throw error;
    return data as AnyRow[];
  },
  async push(table, rows) {
    // The person is left to the database, so a row that came from it goes back without.
    const { error } = await supabase.from(table).upsert(rows.map(({ user_id: _, ...row }) => row), { onConflict: 'user_id,id' });
    if (error) throw error;
  },
};
