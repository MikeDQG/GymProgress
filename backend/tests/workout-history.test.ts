import { createClient } from '@supabase/supabase-js';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { ids } from './helpers/database';

const path = '/api/sessions/history';
const timestamp = '2026-04-02T18:32:15.123456+00:00';
const id = (number: number) => `20000000-0000-0000-0000-${String(number).padStart(12, '0')}`;
const session = (number: number) => ({
  id: id(number),
  program_name: `Program ${number}`,
  completed_at: timestamp,
});

function setup(role = 'client') {
  const sessions = vi.fn<(query: URLSearchParams) => unknown>(() => []);
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(input.toString());
    if (url.pathname === '/auth/v1/user') return Response.json({ id: ids.client });
    if (url.pathname === '/rest/v1/users') return Response.json([{ id: ids.client, role }]);
    expect(url.pathname).toBe('/rest/v1/workout_sessions');
    return Response.json(sessions(url.searchParams));
  };
  const client = createClient('https://gymprogress.example', 'test-key', {
    global: { fetch: fetcher },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const http = request(createApp(() => client));
  return {
    sessions,
    http,
    get: (url = path) => http.get(url).auth('test-token', { type: 'bearer' }),
  };
}

describe('US-08 API zgodovine treningov', () => {
  it('omeji seznam na zaključene lastne treninge in ohrani natančnost kazalca pri enakem času', async () => {
    const { get, sessions } = setup();
    const sameTime = Array.from({ length: 26 }, (_, index) => session(26 - index));
    sessions.mockReturnValueOnce(sameTime).mockReturnValueOnce([sameTime[25]]);

    const first = await get(`${path}?trainee_id=${ids.other}`);
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      sessions: sameTime.slice(0, 25),
      nextCursor: `${timestamp}|${id(2)}`,
    });
    const query = sessions.mock.calls[0][0];
    expect(query.get('trainee_id')).toBe(`eq.${ids.client}`);
    expect(query.get('completed_at')).toBe('not.is.null');
    expect(query.get('select')).toBe('id,program_name,completed_at');
    expect(query.get('order')).toBe('completed_at.desc,id.desc');
    expect(query.get('limit')).toBe('26');

    const next = await get().query({ cursor: first.body.nextCursor });
    expect(next.status).toBe(200);
    expect(next.body).toEqual({ sessions: [sameTime[25]], nextCursor: null });
    expect(sessions.mock.calls[1][0].get('or')).toBe(
      `(completed_at.lt."${timestamp}",and(completed_at.eq."${timestamp}",id.lt.${id(2)}))`,
    );
  });

  it('pošlje vključujočo in izključujočo mejo v bazo, tudi za stare zapise', async () => {
    const { get, sessions } = setup();
    const from = '2024-02-29T00:00:00.000Z';
    const before = '2024-03-01T00:00:00.000Z';
    const older = { ...session(1), completed_at: from };
    sessions.mockReturnValueOnce([older]);

    const result = await get().query({ from, before });
    expect(result.status).toBe(200);
    expect(result.body).toEqual({ sessions: [older], nextCursor: null });
    expect(sessions.mock.calls[0][0].getAll('completed_at')).toEqual([
      'not.is.null',
      `gte.${from}`,
      `lt.${before}`,
    ]);
    expect((await get().query({ before })).body).toEqual({ sessions: [], nextCursor: null });
    expect(sessions.mock.calls[1][0].getAll('completed_at')).toEqual([
      'not.is.null',
      `lt.${before}`,
    ]);
  });

  it.each([
    { from: '2026-02-29T00:00:00.000Z' },
    { before: '2026-04-02T24:00:00.000Z' },
    { from: '2026-04-03T00:00:00.000Z', before: '2026-04-02T00:00:00.000Z' },
    { from: ['2026-04-02T00:00:00.000Z', '2026-04-03T00:00:00.000Z'] },
    { cursor: `${timestamp}|${id(2)}|${id(3)}` },
    { cursor: `${timestamp},id.eq.${id(2)}|${id(2)}` },
  ])('zavrne neveljavne parametre pred poizvedbo', async (query) => {
    const { get, sessions } = setup();
    expect((await get().query(query)).status).toBe(400);
    expect(sessions).not.toHaveBeenCalled();
  });

  it('pri podrobnostih uporabi ID, lastništvo in zaključenost ter vrne shranjen posnetek', async () => {
    const { get, sessions } = setup();
    const detail = {
      ...session(1),
      program_snapshot: [{ name: 'Počep', position: 1 }],
      program_snapshot_reconstructed: false,
      total_volume_kg: 400,
      workout_sets: [{ id: id(10), exercise_position: 1, set_number: 1, reps: 8, weight_kg: 50 }],
    };
    sessions.mockReturnValueOnce([detail]);
    const own = await get(`${path}/${id(1)}`);
    expect(own.status).toBe(200);
    expect(own.body).toEqual(detail);
    const query = sessions.mock.calls[0][0];
    expect(query.get('id')).toBe(`eq.${id(1)}`);
    expect(query.get('trainee_id')).toBe(`eq.${ids.client}`);
    expect(query.get('completed_at')).toBe('not.is.null');
    expect(query.get('select')).toContain('workout_sets(');

    const foreign = await get(`${path}/${id(2)}`);
    const active = await get(`${path}/${id(3)}`);
    const missing = await get(`${path}/${id(4)}`);
    expect([foreign.status, active.status, missing.status]).toEqual([404, 404, 404]);
    expect(foreign.body).toEqual(missing.body);
    expect(active.body).toEqual(missing.body);
    expect((await get(`${path}/bad-id`)).status).toBe(400);
  });

  it('zavrne neprijavljenega uporabnika in trenerja pred branjem treningov', async () => {
    const { http, get, sessions } = setup('trainer');
    expect((await http.get(path)).status).toBe(401);
    expect((await get()).status).toBe(403);
    expect((await get(`${path}/${id(1)}`)).status).toBe(403);
    expect(sessions).not.toHaveBeenCalled();
  });

  it('pri obstoječi poti za beleženje še vedno vrne aktivno sejo', async () => {
    const { get, sessions } = setup();
    const active = { ...session(1), completed_at: null, workout_sets: [] };
    sessions.mockReturnValueOnce([active]);
    expect((await get('/api/sessions')).body).toEqual([active]);
    const query = sessions.mock.calls[0][0];
    expect(query.get('order')).toBe('started_at.desc');
    expect(query.get('completed_at')).toBeNull();
    expect(query.get('limit')).toBe('50');
  });
});
