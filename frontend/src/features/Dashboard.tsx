import { useMemo, useState } from 'react';
import { createApi } from './api';
import { Programs } from './Programs';
import { Connections } from './Connections';
import { Assignments } from './Assignments';
import { Workouts } from './Workouts';
import { WorkoutHistory } from './WorkoutHistory';
import { WorkoutProgress } from './WorkoutProgress';

export function Dashboard({
  token,
  userId,
  role,
}: {
  token: string;
  userId: string;
  role: string;
}) {
  const [tab, setTab] = useState('programs');
  const api = useMemo(() => createApi(token), [token]);
  return (
    <div className="dashboard">
      <nav className="main-nav" aria-label="Funkcionalnosti">
        <button
          className="secondary"
          aria-pressed={tab === 'programs'}
          onClick={() => setTab('programs')}
        >
          Programi
        </button>
        <button
          className="secondary"
          aria-pressed={tab === 'connections'}
          onClick={() => setTab('connections')}
        >
          Povezave
        </button>
        <button
          className="secondary"
          aria-pressed={tab === 'assignments'}
          onClick={() => setTab('assignments')}
        >
          Dodelitve
        </button>
        <button
          className="secondary"
          aria-pressed={tab === 'workouts'}
          onClick={() => setTab('workouts')}
        >
          Treningi
        </button>
        {role === 'stranka' && (
          <button
            className="secondary"
            aria-pressed={tab === 'history'}
            onClick={() => setTab('history')}
          >
            Zgodovina
          </button>
        )}
        {role === 'stranka' && (
          <button
            className="secondary"
            aria-pressed={tab === 'progress'}
            onClick={() => setTab('progress')}
          >
            Napredek
          </button>
        )}
      </nav>
      {tab === 'programs' && <Programs api={api} userId={userId} />}
      {tab === 'assignments' && <Assignments api={api} role={role} userId={userId} />}
      {tab === 'connections' && <Connections api={api} role={role} />}
      {tab === 'workouts' && <Workouts api={api} />}
      {tab === 'history' && role === 'stranka' && <WorkoutHistory key={userId} api={api} />}
      {tab === 'progress' && role === 'stranka' && <WorkoutProgress key={userId} api={api} />}
    </div>
  );
}
