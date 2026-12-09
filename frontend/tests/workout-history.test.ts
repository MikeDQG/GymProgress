// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { historyDateQuery } from '../src/features/history-dates';
import { WorkoutHistory } from '../src/features/WorkoutHistory';

const recent = {
  id: 'recent',
  program_name: 'Novejši trening',
  completed_at: '2026-03-29T08:00:00Z',
};
const older = {
  id: 'older',
  program_name: 'Starejši trening',
  completed_at: '2026-02-01T08:00:00Z',
};
const path = '/sessions/history';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function showHistory(api: (path: string) => Promise<unknown>) {
  render(
    createElement(WorkoutHistory, { api: api as ComponentProps<typeof WorkoutHistory>['api'] }),
  );
}

describe('US-08 datumski filter', () => {
  it('vključuje celoten krajši in daljši dan ob premiku ure', () => {
    vi.stubEnv('TZ', 'Europe/Ljubljana');
    const spring = new URLSearchParams(historyDateQuery('2026-03-29', '2026-03-29'));
    expect(spring.get('from')).toBe('2026-03-28T23:00:00.000Z');
    expect(spring.get('before')).toBe('2026-03-29T22:00:00.000Z');
    const autumn = new URLSearchParams(historyDateQuery('2026-10-25', '2026-10-25'));
    expect(autumn.get('from')).toBe('2026-10-24T22:00:00.000Z');
    expect(autumn.get('before')).toBe('2026-10-25T23:00:00.000Z');
  });

  it('sprejme eno ali nobene meje ter zavrne neveljavne in obrnjene datume', () => {
    expect(historyDateQuery('', '')).toBe('');
    expect([...new URLSearchParams(historyDateQuery('2026-02-01', '')).keys()]).toEqual(['from']);
    expect([...new URLSearchParams(historyDateQuery('', '2026-02-01')).keys()]).toEqual(['before']);
    expect(() => historyDateQuery('2026-03-29', '2026-03-28')).toThrow('Datum Od');
    expect(() => historyDateQuery('', '2026-02-29')).toThrow('veljaven datum');
  });
});

describe('US-08 prikaz zgodovine', () => {
  it('naloži starejšo stran in prikaže vaje, urejene serije in shranjen volumen', async () => {
    const api = vi.fn(async (url: string) => {
      if (url === path) return { sessions: [recent], nextCursor: 'first|cursor' };
      if (url === `${path}?cursor=first%7Ccursor`) return { sessions: [older], nextCursor: null };
      expect(url).toBe(`${path}/${older.id}`);
      return {
        ...older,
        total_volume_kg: 840,
        program_snapshot: [
          { name: 'Potisk', position: 2 },
          { name: 'Počep', position: 1 },
        ],
        workout_sets: [
          { id: 'set2', exercise_position: 1, set_number: 2, reps: 8, weight_kg: 55 },
          { id: 'set1', exercise_position: 1, set_number: 1, reps: 8, weight_kg: 50 },
          { id: 'old', exercise_position: null, set_number: 1, reps: 2, weight_kg: 15 },
        ],
      };
    });
    showHistory(api);
    await screen.findByText(recent.program_name);
    fireEvent.click(screen.getByRole('button', { name: 'Naloži starejše' }));
    const olderCard = (await screen.findByText(older.program_name)).closest('article')!;
    fireEvent.click(within(olderCard).getByRole('button', { name: 'Odpri podrobnosti' }));

    const details = within(screen.getByRole('region', { name: 'Podrobnosti zgodovine' }));
    await details.findByText('Skupni volumen: 840 kg.');
    expect(details.getAllByRole('heading', { level: 4 }).map((node) => node.textContent)).toEqual([
      'Počep',
      'Potisk',
      'Serije brez položaja v načrtu',
    ]);
    expect(details.getAllByRole('listitem').map((node) => node.textContent)).toEqual([
      '8 pon. × 50 kg',
      '8 pon. × 55 kg',
      '2 pon. × 15 kg',
    ]);
  });

  it('prikaže prazen rezultat, ponastavi obdobje in prezre pozni odziv starega filtra', async () => {
    let resolveOld!: (page: { sessions: (typeof older)[]; nextCursor: null }) => void;
    const oldRequest = new Promise((resolve) => {
      resolveOld = resolve;
    });
    const api = vi.fn(async (url: string) => {
      if (url === path) return { sessions: [recent], nextCursor: null };
      const day = new URL(url, 'http://localhost').searchParams.get('from');
      if (day === new URLSearchParams(historyDateQuery('2026-02-01', '')).get('from'))
        return oldRequest;
      return { sessions: [], nextCursor: null };
    });
    showHistory(api);
    await screen.findByText(recent.program_name);
    fireEvent.change(screen.getByLabelText('Od'), { target: { value: '2026-02-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Uporabi filter' }));
    fireEvent.change(screen.getByLabelText('Od'), { target: { value: '2026-02-02' } });
    fireEvent.click(screen.getByRole('button', { name: 'Uporabi filter' }));
    await screen.findByText('Ni zaključenih treningov za izbrano obdobje.');
    await act(() => {
      resolveOld({ sessions: [older], nextCursor: null });
    });
    expect(screen.queryByText(older.program_name)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ponastavi' }));
    await screen.findByText(recent.program_name);
    expect((screen.getByLabelText('Od') as HTMLInputElement).value).toBe('');
  });

  it('pozni odziv prej izbranega treninga ne prepiše prikazanih podrobnosti', async () => {
    let resolveRecent!: (detail: unknown) => void;
    const recentRequest = new Promise((resolve) => {
      resolveRecent = resolve;
    });
    const olderDetail = {
      ...older,
      total_volume_kg: 840,
      program_snapshot: [],
      workout_sets: [],
    };
    showHistory(async (url) => {
      if (url === path) return { sessions: [recent, older], nextCursor: null };
      return url === `${path}/${recent.id}` ? recentRequest : olderDetail;
    });
    await screen.findByText(recent.program_name);
    const [openRecent, openOlder] = screen.getAllByRole('button', { name: 'Odpri podrobnosti' });
    fireEvent.click(openRecent);
    fireEvent.click(openOlder);
    const details = within(screen.getByRole('region', { name: 'Podrobnosti zgodovine' }));
    await details.findByText('Skupni volumen: 840 kg.');
    await act(() => {
      resolveRecent({ ...olderDetail, ...recent, total_volume_kg: 220 });
    });
    expect(details.getByText('Skupni volumen: 840 kg.')).toBeTruthy();
    expect(details.queryByText('Skupni volumen: 220 kg.')).toBeNull();
  });
});
