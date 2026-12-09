import { useEffect, useRef, useState, type FormEvent } from 'react';
import { errorMessage, type Api } from './api';
import { historyDateQuery } from './history-dates';
import { PageHeading } from './PageHeading';
import type { WorkoutSession, WorkoutSet } from './types';

type HistorySummary = Pick<WorkoutSession, 'id' | 'program_name'> & { completed_at: string };
type HistorySet = Omit<WorkoutSet, 'exercise_position'> & { exercise_position: number | null };
type HistoryDetail = HistorySummary &
  Pick<
    WorkoutSession,
    'program_snapshot' | 'program_snapshot_reconstructed' | 'total_volume_kg'
  > & {
    workout_sets: HistorySet[];
  };
type HistoryPage = { sessions: HistorySummary[]; nextCursor: string | null };
const emptyPage: HistoryPage = { sessions: [], nextCursor: null };
const historyPath = '/sessions/history';

function SetList({ sets }: { sets: HistorySet[] }) {
  if (!sets.length) return <p className="muted">Ni zabeleženih serij.</p>;

  return (
    <ol>
      {[...sets]
        .sort((a, b) => a.set_number - b.set_number)
        .map((set) => (
          <li key={set.id} value={set.set_number}>
            {set.reps} pon. × {set.weight_kg} kg
          </li>
        ))}
    </ol>
  );
}

function WorkoutDetails({ api, id }: { api: Api; id: string }) {
  const [detail, setDetail] = useState<HistoryDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<HistoryDetail>(`${historyPath}/${encodeURIComponent(id)}`).then(
      (data) => {
        if (active) setDetail(data);
      },
      (error: unknown) => {
        if (active) setError(errorMessage(error));
      },
    );
    return () => {
      active = false;
    };
  }, [api, id]);

  if (error) return <p role="alert">{error}</p>;
  if (!detail) return <p role="status">Nalaganje podrobnosti …</p>;

  const exercises = [...detail.program_snapshot].sort((a, b) => a.position - b.position);
  const setsByPosition = new Map<number | null, HistorySet[]>();
  const positions = new Set(exercises.map((exercise) => exercise.position));
  for (const set of detail.workout_sets) {
    const position =
      set.exercise_position !== null && positions.has(set.exercise_position)
        ? set.exercise_position
        : null;
    const sets = setsByPosition.get(position) ?? [];
    sets.push(set);
    setsByPosition.set(position, sets);
  }
  const remainingSets = setsByPosition.get(null);

  return (
    <>
      <h3>{detail.program_name}</h3>
      <p>Zaključeno {new Date(detail.completed_at).toLocaleString('sl-SI')}.</p>
      <p>Skupni volumen: {detail.total_volume_kg} kg.</p>
      {detail.program_snapshot_reconstructed && (
        <p className="muted">Načrt tega starejšega treninga je obnovljen iz trenutnega programa.</p>
      )}
      {exercises.map((exercise) => (
        <article key={exercise.position}>
          <h4>{exercise.name}</h4>
          <SetList sets={setsByPosition.get(exercise.position) ?? []} />
        </article>
      ))}
      {remainingSets && (
        <article>
          <h4>Serije brez položaja v načrtu</h4>
          <SetList sets={remainingSets} />
        </article>
      )}
    </>
  );
}

export function WorkoutHistory({ api }: { api: Api }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [request, setRequest] = useState({ dates: '', cursor: null as string | null });
  const [page, setPage] = useState(emptyPage);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [filterError, setFilterError] = useState('');
  const detailPanel = useRef<HTMLElement>(null);
  const selectedButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (selectedId) detailPanel.current?.focus();
  }, [selectedId]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(request.dates);
    if (request.cursor) params.set('cursor', request.cursor);
    const query = params.toString();
    api<HistoryPage>(query ? `${historyPath}?${query}` : historyPath).then(
      (data) => {
        if (!active) return;
        setPage((previous) => ({
          sessions: request.cursor ? [...previous.sessions, ...data.sessions] : data.sessions,
          nextCursor: data.nextCursor,
        }));
        setLoading(false);
      },
      (error: unknown) => {
        if (!active) return;
        setListError(errorMessage(error));
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [api, request]);

  function load(dates: string, cursor: string | null = null) {
    setListError('');
    setLoading(true);
    if (!cursor) {
      setPage(emptyPage);
      setSelectedId(null);
    }
    setRequest({ dates, cursor });
  }

  function applyFilter(event: FormEvent) {
    event.preventDefault();
    try {
      const dates = historyDateQuery(from, to);
      setFilterError('');
      load(dates);
    } catch (error) {
      setFilterError(errorMessage(error));
    }
  }

  function resetFilter() {
    setFrom('');
    setTo('');
    setFilterError('');
    load('');
  }

  return (
    <>
      <PageHeading title="Zgodovina treningov" description="Preglejte svoje zaključene treninge." />
      <div className="panel-grid workout-layout">
        <section className="panel" aria-label="Seznam zaključenih treningov">
          <form onSubmit={applyFilter}>
            <div className="field-row">
              <div>
                <label htmlFor="history-from">Od</label>
                <input
                  id="history-from"
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="history-to">Do</label>
                <input
                  id="history-to"
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                />
              </div>
            </div>
            <div className="actions">
              <button>Uporabi filter</button>
              <button type="button" className="secondary" onClick={resetFilter}>
                Ponastavi
              </button>
            </div>
          </form>
          {filterError && <p role="alert">{filterError}</p>}
          {page.sessions.map((session) => (
            <article key={session.id} className="workout-card">
              <h3>{session.program_name}</h3>
              <time dateTime={session.completed_at}>
                {new Date(session.completed_at).toLocaleString('sl-SI')}
              </time>
              <div className="actions">
                <button
                  type="button"
                  className="secondary"
                  aria-controls="workout-history-details"
                  aria-pressed={selectedId === session.id}
                  onClick={(event) => {
                    selectedButton.current = event.currentTarget;
                    if (selectedId === session.id) detailPanel.current?.focus();
                    setSelectedId(session.id);
                  }}
                >
                  Odpri podrobnosti
                </button>
              </div>
            </article>
          ))}
          {loading && <p role="status">Nalaganje treningov …</p>}
          {listError && <p role="alert">{listError}</p>}
          {!loading && !listError && !page.sessions.length && (
            <p className="empty-state">Ni zaključenih treningov za izbrano obdobje.</p>
          )}
          {page.nextCursor && (
            <button
              type="button"
              className="secondary"
              disabled={loading}
              onClick={() => load(request.dates, page.nextCursor)}
            >
              Naloži starejše
            </button>
          )}
          {listError && !page.sessions.length && (
            <button type="button" className="secondary" onClick={() => load(request.dates)}>
              Poskusi znova
            </button>
          )}
        </section>
        <section
          id="workout-history-details"
          className="panel workout-detail"
          aria-label="Podrobnosti zgodovine"
          ref={detailPanel}
          tabIndex={-1}
        >
          {selectedId ? (
            <>
              <WorkoutDetails key={selectedId} api={api} id={selectedId} />
              <button
                type="button"
                className="secondary"
                onClick={() => selectedButton.current?.focus()}
              >
                Nazaj na seznam
              </button>
            </>
          ) : (
            <p className="muted">Izberite trening za prikaz podrobnosti.</p>
          )}
        </section>
      </div>
    </>
  );
}
