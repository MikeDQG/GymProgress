import { createClient } from '@supabase/supabase-js';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { ids } from './helpers/database';

const path = '/api/progress/exercises';
const squat = { id: '30000000-0000-0000-0000-000000000001', name: 'Počep' };
const press = { id: '30000000-0000-0000-0000-000000000002', name: 'Potisk' };
const deadlift = { id: '30000000-0000-0000-0000-000000000003', name: 'Mrtvi dvig' };
const setId = (index: number) => `20000000-0000-0000-0000-${String(index).padStart(12, '0')}`;

function set(
  index: number,
  completedAt: string | null,
  weight: number,
  exercise = squat,
  traineeId = ids.client,
) {
  return {
    id: setId(index),
    exercises: exercise,
    weight_kg: weight,
    workout_sessions: { trainee_id: traineeId, completed_at: completedAt },
  };
}

function setup(rows: ReturnType<typeof set>[] = [], role = 'client') {
  const sets = vi.fn((query: URLSearchParams) => {
    expect(query.get('select')).toContain('workout_sessions!inner(completed_at)');
    expect(query.get('workout_sessions.trainee_id')).toBe(`eq.${ids.client}`);
    expect(query.get('workout_sessions.completed_at')).toBe('not.is.null');
    expect(query.get('order')).toBe('id.asc');
    const after = query.get('id')?.slice(3) ?? '';
    const exercise = query.get('exercise_id')?.slice(3);
    return (
      rows
        .filter(
          (row) =>
            row.id > after &&
            row.workout_sessions.trainee_id === ids.client &&
            row.workout_sessions.completed_at !== null &&
            (!exercise || row.exercises.id === exercise),
        )
        // Simulira omejitev strani, ki je manjša od zahtevane.
        .slice(0, 2)
    );
  });
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(input.toString());
    if (url.pathname === '/auth/v1/user') return Response.json({ id: ids.client });
    if (url.pathname === '/rest/v1/users') return Response.json([{ id: ids.client, role }]);
    expect(url.pathname).toBe('/rest/v1/workout_sets');
    return Response.json(sets(url.searchParams));
  };
  const client = createClient('https://gymprogress.example', 'test-key', {
    global: { fetch: fetcher },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const http = request(createApp(() => client));
  return { sets, http, get: (url = path) => http.get(url).auth('test-token', { type: 'bearer' }) };
}

describe('US-09 API napredka', () => {
  const firstDay = '2026-04-02T21:59:59Z';
  const nextDay = '2026-04-02T22:00:00Z';
  const fixtures = [
    set(1, nextDay, 95.5),
    set(2, nextDay, 70),
    set(3, '2026-04-03T08:30:00Z', 80),
    set(4, firstDay, 50),
    set(5, '2022-01-01T10:00:00Z', 0),
    set(6, nextDay, 120, squat, ids.other),
    set(7, null, 130),
    set(8, nextDay, 40, press),
    set(9, null, 60, deadlift),
    set(10, nextDay, 90, deadlift, ids.other),
  ];

  it('vrne samo različne vaje iz lastnih zaključenih treningov', async () => {
    const { get, sets } = setup(fixtures);
    const result = await get().query({ trainee_id: ids.other });
    expect(result.status).toBe(200);
    expect(result.body).toEqual([squat, press]);
    expect(sets.mock.calls[1][0].get('id')).toBe(`gt.${setId(2)}`);
  });

  it('vrne dnevne maksimume za izbrano vajo tudi čez več strani in mejo lokalnega dne', async () => {
    const { get, sets } = setup(fixtures);
    const result = await get(`${path}/${squat.id}`).query({ timeZone: 'Europe/Ljubljana' });
    expect(result.status).toBe(200);
    expect(result.body).toEqual([
      { date: '2022-01-01', weight_kg: 0 },
      { date: '2026-04-02', weight_kg: 50 },
      { date: '2026-04-03', weight_kg: 95.5 },
    ]);
    expect(sets.mock.calls[0][0].get('exercise_id')).toBe(`eq.${squat.id}`);
    expect((await get(`${path}/${deadlift.id}`)).body).toEqual([]);
    expect((await get(`${path}/${squat.id}`)).body).toEqual([
      { date: '2022-01-01', weight_kg: 0 },
      { date: '2026-04-02', weight_kg: 95.5 },
      { date: '2026-04-03', weight_kg: 80 },
    ]);
  });

  it('zavrne neveljaven ID in časovni pas pred branjem serij', async () => {
    const { get, sets } = setup();
    expect((await get(`${path}/neveljaven`)).status).toBe(400);
    expect((await get(`${path}/${squat.id}`).query({ timeZone: 'Neveljaven/Pas' })).status).toBe(
      400,
    );
    expect((await get(`${path}/${squat.id}?timeZone=UTC&timeZone=UTC`)).status).toBe(400);
    expect(sets).not.toHaveBeenCalled();
  });

  it('zavrne neprijavljenega uporabnika in trenerja pred branjem serij', async () => {
    const { http, get, sets } = setup(fixtures, 'trainer');
    expect((await http.get(path)).status).toBe(401);
    expect((await get()).status).toBe(403);
    expect((await get(`${path}/${squat.id}`)).status).toBe(403);
    expect(sets).not.toHaveBeenCalled();
  });
});
