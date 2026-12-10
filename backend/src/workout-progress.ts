import type { SupabaseClient } from '@supabase/supabase-js';

type ResultSet = {
  id: string;
  weight_kg: number;
  exercises: { id: string; name: string };
  workout_sessions: { completed_at: string };
};

const pageSize = 500;

export async function* progressPages(
  client: SupabaseClient,
  traineeId: string,
  exerciseId?: string,
) {
  let after: string | undefined;
  for (;;) {
    const query = client
      .from('workout_sets')
      .select('id,weight_kg,exercises!inner(id,name),workout_sessions!inner(completed_at)')
      .eq('workout_sessions.trainee_id', traineeId)
      .not('workout_sessions.completed_at', 'is', null)
      .order('id')
      .limit(pageSize);
    if (exerciseId) query.eq('exercise_id', exerciseId);
    if (after) query.gt('id', after);

    const result = await query.overrideTypes<ResultSet[], { merge: false }>();
    yield result;
    if (!result.data?.length) return;
    after = result.data[result.data.length - 1].id;
  }
}

export function progressDayFormat(timeZone: unknown) {
  if (typeof timeZone !== 'string' || !/^[A-Za-z][A-Za-z0-9_+/-]{0,99}$/.test(timeZone)) {
    return null;
  }
  try {
    return new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short' });
  } catch {
    return null;
  }
}
