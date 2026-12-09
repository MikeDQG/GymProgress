export const historyPageSize = 25;

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const timestamp =
  /^(?!0000)\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const utcMilliseconds = /\.\d{3}Z$/;

export function isWorkoutId(value: string) {
  return uuid.test(value);
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !timestamp.test(value) || !Number.isFinite(Date.parse(value))) {
    return false;
  }
  const date = value.slice(0, 10);
  return new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
}

export function parseHistoryQuery(query: Record<string, unknown>) {
  const { from, before, cursor } = query;
  if (from !== undefined && (!isTimestamp(from) || !utcMilliseconds.test(from))) return null;
  if (before !== undefined && (!isTimestamp(before) || !utcMilliseconds.test(before))) return null;
  if (from && before && from >= before) return null;

  if (cursor === undefined) return { from, before };
  if (typeof cursor !== 'string') return null;
  const [completedAt, id, extra] = cursor.split('|');
  if (extra !== undefined || !isTimestamp(completedAt) || !id || !isWorkoutId(id)) return null;

  return { from, before, after: { completedAt, id } };
}
