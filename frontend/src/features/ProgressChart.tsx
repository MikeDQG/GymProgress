import { useEffect, useRef } from 'react';

export type ProgressPoint = { date: string; weight_kg: number };

const dayMs = 86_400_000;
const dateLabel = new Intl.DateTimeFormat('sl-SI', { dateStyle: 'short', timeZone: 'UTC' });
const weightLabel = new Intl.NumberFormat('sl-SI', { maximumFractionDigits: 3 });
const dateMs = (date: string) => Date.parse(`${date}T00:00:00Z`);

function drawProgress(canvas: HTMLCanvasElement, points: ProgressPoint[]) {
  const context = canvas.getContext('2d');
  const { width, height } = canvas.getBoundingClientRect();
  if (!context || width < 100 || height < 100) return;

  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.scale(pixelRatio, pixelRatio);
  context.font = '12px system-ui';

  const left = 58;
  const right = width - 34;
  const top = 36;
  const bottom = height - 33;
  const firstDay = dateMs(points[0].date);
  const lastDay = dateMs(points[points.length - 1].date);
  const maxWeight = points.reduce((max, point) => Math.max(max, point.weight_kg), 0);
  const weightStep = Math.max(1, Math.ceil(maxWeight / 4));
  const x = (day: number) =>
    firstDay === lastDay
      ? (left + right) / 2
      : left + ((day - firstDay) / (lastDay - firstDay)) * (right - left);
  const y = (weight: number) => bottom - (weight / (weightStep * 4)) * (bottom - top);

  context.fillStyle = '#424242';
  context.fillText('Teža (kg)', 8, 17);
  context.textAlign = 'right';
  context.textBaseline = 'middle';
  context.strokeStyle = '#d4d4d4';
  context.lineWidth = 1;
  for (let tick = 0; tick <= 4; tick++) {
    const weight = tick * weightStep;
    context.fillText(weightLabel.format(weight), left - 8, y(weight));
    context.beginPath();
    context.moveTo(left, y(weight));
    context.lineTo(right, y(weight));
    context.stroke();
  }

  context.textAlign = 'center';
  const days = (lastDay - firstDay) / dayMs;
  const intervals = Math.min(days, width < 500 ? 2 : 4);
  for (let tick = 0; tick <= intervals; tick++) {
    const day = firstDay + Math.round((tick * days) / (intervals || 1)) * dayMs;
    context.fillText(dateLabel.format(day), x(day), bottom + 19);
  }

  context.strokeStyle = '#15645b';
  context.fillStyle = '#15645b';
  context.lineWidth = 2;
  context.beginPath();
  points.forEach((point, index) => {
    const px = x(dateMs(point.date));
    const py = y(point.weight_kg);
    if (index === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  });
  context.stroke();
  for (const point of points) {
    context.beginPath();
    context.arc(x(dateMs(point.date)), y(point.weight_kg), 3, 0, Math.PI * 2);
    context.fill();
  }
}

export function ProgressChart({
  points,
  exerciseName,
}: {
  points: ProgressPoint[];
  exerciseName: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const render = () => drawProgress(element, points);
    render();
    const observer = new ResizeObserver(render);
    observer.observe(element);
    return () => observer.disconnect();
  }, [points]);

  return (
    <>
      <canvas
        className="progress-chart"
        ref={canvas}
        role="img"
        aria-label={`Graf največje teže po dnevih za vajo ${exerciseName}`}
      />
      <details>
        <summary>Podatki grafa</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Datum</th>
                <th scope="col">Največja teža (kg)</th>
              </tr>
            </thead>
            <tbody>
              {points.map(({ date, weight_kg }) => (
                <tr key={date}>
                  <td>{dateLabel.format(dateMs(date))}</td>
                  <td>{weightLabel.format(weight_kg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
