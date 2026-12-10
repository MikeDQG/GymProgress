import { useEffect, useState } from 'react';
import { errorMessage, type Api } from './api';
import { PageHeading } from './PageHeading';
import { ProgressChart, type ProgressPoint } from './ProgressChart';

type Exercise = { id: string; name: string };
const exercisesPath = '/progress/exercises';

function ExerciseProgress({ api, exercise }: { api: Api; exercise: Exercise }) {
  const [points, setPoints] = useState<ProgressPoint[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const query = new URLSearchParams({ timeZone });
    api<ProgressPoint[]>(`${exercisesPath}/${encodeURIComponent(exercise.id)}?${query}`).then(
      (data) => {
        if (!active) return;
        setPoints(data);
        setError('');
      },
      (cause: unknown) => {
        if (active) setError(errorMessage(cause));
      },
    );
    return () => {
      active = false;
    };
  }, [api, exercise.id]);

  if (error) return <p role="alert">{error}</p>;
  if (!points) return <p role="status">Nalagam rezultate …</p>;
  if (!points.length) return <p className="empty-state">Za izbrano vajo še ni rezultatov.</p>;
  return <ProgressChart points={points} exerciseName={exercise.name} />;
}

export function WorkoutProgress({ api }: { api: Api }) {
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<Exercise[]>(exercisesPath).then(
      (data) => {
        if (!active) return;
        setExercises(data);
        setSelectedId((id) =>
          data.some((exercise) => exercise.id === id) ? id : (data[0]?.id ?? ''),
        );
        setError('');
      },
      (cause: unknown) => {
        if (active) setError(errorMessage(cause));
      },
    );
    return () => {
      active = false;
    };
  }, [api]);

  const selected = exercises?.find((exercise) => exercise.id === selectedId);
  return (
    <>
      <PageHeading
        title="Napredek"
        description="Spremljajte največjo težo pri vaji po dnevih zaključenih treningov."
      />
      <section className="panel" aria-label="Napredek pri vaji">
        {error ? (
          <p role="alert">{error}</p>
        ) : !exercises ? (
          <p role="status">Nalagam vaje …</p>
        ) : exercises.length === 0 ? (
          <p className="empty-state">Za prikaz napredka zabeležite serijo in zaključite trening.</p>
        ) : (
          <>
            <label htmlFor="progress-exercise">Vaja</label>
            <select
              className="progress-exercise"
              id="progress-exercise"
              value={selectedId}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {exercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </select>
            {selected && <ExerciseProgress key={selected.id} api={api} exercise={selected} />}
          </>
        )}
      </section>
    </>
  );
}
