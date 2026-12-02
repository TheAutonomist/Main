import type { Timestamp } from 'firebase/firestore';

type TimeLike = Timestamp | Date | null | undefined;

const toDate = (t: TimeLike): Date | null => {
  if (!t) return null;
  return t instanceof Date ? t : t.toDate();
};

const pad = (n: number) => String(n).padStart(2, '0');

export function formatDate(t: TimeLike): string {
  const d = toDate(t);
  if (!d) return '';
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

export function formatDateTime(t: TimeLike): string {
  const d = toDate(t);
  if (!d) return '';
  return `${formatDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value for <input type="datetime-local"> in local time */
export function toLocalInput(t: TimeLike): string {
  const d = toDate(t);
  if (!d) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${formatTime(d)}`;
}

export function formatTime(t: TimeLike): string {
  const d = toDate(t);
  if (!d) return '';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function initial(name: string | null | undefined): string {
  const s = (name ?? '').trim();
  return s ? Array.from(s)[0]!.toUpperCase() : '?';
}
