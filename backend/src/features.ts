import { Router, type Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { historyPageSize, isUuid, parseHistoryQuery } from './workout-history.js';
import { progressDayFormat, progressPages } from './workout-progress.js';

export function databaseResponse(
  res: Response,
  result: { data: unknown; error: { code?: string; message: string } | null },
  status = 200,
) {
  if (result.error) {
    const code = result.error.code ?? '';
    const forbidden = code === '42501';
    const schemaMissing = [
      'PGRST202',
      'PGRST200',
      'PGRST204',
      'PGRST205',
      '42P01',
      '42703',
      '42883',
    ].includes(code);
    const invalid = code.startsWith('22') || code.startsWith('23') || code === 'P0001';
    res.status(forbidden ? 403 : invalid ? 400 : 503).json({
      error:
        forbidden || code === '22023' || code === 'P0001'
          ? result.error.message
          : invalid
            ? 'Preverite vnesene podatke in izbrane zapise.'
            : schemaMissing
              ? 'Podatkovna baza še ni posodobljena za to dejanje.'
              : 'Podatkov trenutno ni mogoče obdelati.',
      code: code || 'DATABASE_UNAVAILABLE',
    });
  } else {
    res.status(status).json(result.data);
  }
}

export function featureRoutes() {
  const router = Router();
  const client = (res: Response) => res.locals.client as SupabaseClient;

  router.get('/exercises', async (_req, res) => {
    databaseResponse(res, await client(res).from('exercises').select('*').order('name'));
  });
  router.use('/progress', (_req, res, next) => {
    if (res.locals.profile.role !== 'stranka') {
      res.status(403).json({ error: 'Graf napredka je na voljo strankam.' });
      return;
    }
    next();
  });
  router.get('/progress/exercises', async (_req, res) => {
    const exercises = new Map<string, { id: string; name: string }>();
    for await (const result of progressPages(client(res), res.locals.profile.id)) {
      if (result.error) {
        databaseResponse(res, result);
        return;
      }
      for (const { exercises: exercise } of result.data) exercises.set(exercise.id, exercise);
    }
    res.json([...exercises.values()].sort((a, b) => a.name.localeCompare(b.name, 'sl')));
  });
  router.get('/progress/exercises/:id', async (req, res) => {
    const format = progressDayFormat(req.query.timeZone ?? 'UTC');
    if (!isUuid(req.params.id) || !format) {
      res.status(400).json({ error: 'Preverite ID vaje in časovni pas.' });
      return;
    }
    const dailyWeights = new Map<string, number>();
    for await (const result of progressPages(client(res), res.locals.profile.id, req.params.id)) {
      if (result.error) {
        databaseResponse(res, result);
        return;
      }
      for (const { workout_sessions: session, weight_kg: weight } of result.data) {
        const date = format.format(new Date(session.completed_at));
        dailyWeights.set(date, Math.max(dailyWeights.get(date) ?? weight, weight));
      }
    }
    res.json(
      [...dailyWeights]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, weight_kg]) => ({
          date,
          weight_kg,
        })),
    );
  });
  router.get('/programs', async (_req, res) => {
    databaseResponse(
      res,
      await client(res)
        .from('workout_programs')
        .select('*,program_exercises(*,exercises(*))')
        .order('created_at', { ascending: false }),
    );
  });
  router.post('/programs', async (req, res) => {
    databaseResponse(res, await client(res).rpc('save_program', { payload: req.body }), 201);
  });
  router.put('/programs/:id', async (req, res) => {
    databaseResponse(
      res,
      await client(res).rpc('save_program', { payload: req.body, program: req.params.id }),
    );
  });
  router.get('/connections', async (_req, res) => {
    databaseResponse(res, await client(res).rpc('list_connections'));
  });
  router.post('/connections', async (req, res) => {
    databaseResponse(
      res,
      await client(res).rpc('invite_client', { email_address: req.body?.email }),
      201,
    );
  });
  router.patch('/connections/:id', async (req, res) => {
    databaseResponse(
      res,
      await client(res).rpc('respond_invitation', {
        invitation: req.params.id,
        decision: req.body?.status,
      }),
    );
  });
  router.get('/clients/:id', async (req, res) => {
    databaseResponse(res, await client(res).rpc('get_client_profile', { client: req.params.id }));
  });
  router.get('/assignments', async (_req, res) => {
    databaseResponse(
      res,
      await client(res)
        .from('program_assignments')
        .select('*,workout_programs(*,program_exercises(*,exercises(*)))')
        .order('assigned_at', { ascending: false }),
    );
  });
  router.post('/assignments', async (req, res) => {
    databaseResponse(
      res,
      await client(res).rpc('assign_program', {
        program: req.body?.program_id,
        trainee: req.body?.trainee_id,
      }),
      201,
    );
  });
  router.get('/sessions', async (_req, res) => {
    databaseResponse(
      res,
      await client(res)
        .from('workout_sessions')
        .select('*,workout_sets(*),workout_records(*,exercises(name))')
        .eq('trainee_id', res.locals.profile.id)
        .order('started_at', { ascending: false })
        .limit(50),
    );
  });
  router.use('/sessions/history', (_req, res, next) => {
    if (res.locals.profile.role !== 'stranka') {
      res.status(403).json({ error: 'Zgodovina treningov je na voljo strankam.' });
      return;
    }
    next();
  });
  router.get('/sessions/history', async (req, res) => {
    const filters = parseHistoryQuery(req.query);
    if (!filters) {
      res.status(400).json({ error: 'Preverite datumski filter in stran zgodovine.' });
      return;
    }
    const query = client(res)
      .from('workout_sessions')
      .select('id,program_name,completed_at')
      .eq('trainee_id', res.locals.profile.id)
      .not('completed_at', 'is', null);
    if (filters.from) query.gte('completed_at', filters.from);
    if (filters.before) query.lt('completed_at', filters.before);
    if (filters.after) {
      const { completedAt, id } = filters.after;
      // The cursor keeps the database timestamp precision, including fractions below a millisecond.
      query.or(
        `completed_at.lt."${completedAt}",and(completed_at.eq."${completedAt}",id.lt.${id})`,
      );
    }
    const result = await query
      .order('completed_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(historyPageSize + 1);
    if (result.error) {
      databaseResponse(res, result);
      return;
    }
    const sessions = result.data.slice(0, historyPageSize);
    const last = sessions.at(-1);
    const nextCursor =
      last && result.data.length > historyPageSize ? `${last.completed_at}|${last.id}` : null;
    res.json({ sessions, nextCursor });
  });
  router.get('/sessions/history/:id', async (req, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Neveljaven ID treninga.' });
      return;
    }
    const result = await client(res)
      .from('workout_sessions')
      .select(
        'id,program_name,completed_at,program_snapshot,program_snapshot_reconstructed,total_volume_kg,workout_sets(id,exercise_position,set_number,reps,weight_kg)',
      )
      .eq('trainee_id', res.locals.profile.id)
      .not('completed_at', 'is', null)
      .eq('id', req.params.id)
      .maybeSingle();
    if (!result.error && !result.data) {
      res.status(404).json({ error: 'Zaključenega treninga ni mogoče najti.' });
      return;
    }
    databaseResponse(res, result);
  });
  router.get('/clients/:id/sessions', async (req, res) => {
    const permission = await client(res).rpc('get_client_profile', { client: req.params.id });
    if (permission.error) {
      databaseResponse(res, permission);
      return;
    }
    databaseResponse(
      res,
      await client(res)
        .from('workout_sessions')
        .select('*,workout_sets(*),workout_records(*,exercises(name))')
        .eq('trainee_id', req.params.id)
        .order('started_at', { ascending: false })
        .limit(50),
    );
  });
  router.post('/sessions', async (req, res) => {
    databaseResponse(
      res,
      await client(res).rpc('start_workout', {
        program: req.body?.program_id,
        request_id: req.body?.request_id,
      }),
      201,
    );
  });
  router.post('/sessions/:id/sets', async (req, res) => {
    databaseResponse(
      res,
      await client(res).rpc('save_workout_set', {
        p_session: req.params.id,
        p_position: req.body?.exercise_position,
        p_reps: req.body?.reps,
        p_weight: req.body?.weight_kg,
      }),
      201,
    );
  });
  router.put('/sessions/:id/sets/:setId', async (req, res) => {
    databaseResponse(
      res,
      await client(res).rpc('save_workout_set', {
        p_session: req.params.id,
        p_set: req.params.setId,
        p_position: req.body?.exercise_position,
        p_reps: req.body?.reps,
        p_weight: req.body?.weight_kg,
      }),
    );
  });
  router.delete('/sessions/:id/sets/:setId', async (req, res) => {
    databaseResponse(
      res,
      await client(res).rpc('delete_workout_set', {
        p_session: req.params.id,
        p_set: req.params.setId,
      }),
    );
  });
  router.post('/sessions/:id/complete', async (req, res) => {
    databaseResponse(res, await client(res).rpc('complete_workout', { p_session: req.params.id }));
  });
  return router;
}
