function localBoundary(value: string, nextDay: boolean) {
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error('Vnesite veljaven datum.');
  }
  if (nextDay) date.setUTCDate(date.getUTCDate() + 1);
  const day = date.toISOString().split('T')[0];
  return new Date(`${day}T00:00:00`).toISOString();
}

export function historyDateQuery(from: string, to: string) {
  const query = new URLSearchParams();
  if (from && to && from > to) throw new Error('Datum Od mora biti pred datumom Do ali enak.');
  if (from) query.set('from', localBoundary(from, false));
  if (to) query.set('before', localBoundary(to, true));
  return query.toString();
}
