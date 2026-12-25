import type { AnyRow } from '@oevbody/core/sync/rows';
import type { SupabaseClient } from '@supabase/supabase-js';

import { PAGE, Refused, type Cloud } from './engine';

/** The schema `body` in oevDB. It fills in the person, and keeps the newest version of a row. */
export function cloudOf(client: SupabaseClient<any, 'body'>, check: () => void): Cloud {
  return {
    async pull(table, after) {
      check();
      const { data, error } = await client.from(table).select('*').gt('rev', after).order('rev').limit(PAGE);
      if (error) throw error;
      return data as AnyRow[];
    },
    async push(table, rows) {
      check();
      const { error } = await client.from(table).upsert(rows, { onConflict: 'user_id,id' });
      // Classes 22 and 23 of Postgres: a value that it does not take.
      if (error && /^2[23]/.test(error.code)) throw new Refused(error.message);
      if (error) throw error;
    },
  };
}
