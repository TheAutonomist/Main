import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '@/boot/firebase';
import { getServerDocs } from '@/services/query';
import type { Nominee, NomineeDraft, Poll, PollDraft, PollStatus } from '@/types/models';

const pollsCol = collection(db, 'polls');
const nomineesCol = (pollId: string) => collection(db, 'polls', pollId, 'nominees');
const talliesCol = (pollId: string) => collection(db, 'polls', pollId, 'tallies');
const ballotRef = (pollId: string, uid: string) => doc(db, 'polls', pollId, 'votes', uid);

function toPoll(id: string, d: DocumentData): Poll {
  return {
    id,
    year: d.year ?? new Date().getFullYear(),
    title: d.title ?? '',
    description: d.description ?? '',
    status: d.status ?? 'draft',
    results: d.results ?? 'closed',
    closesAt: d.closesAt ?? null,
    createdAt: d.createdAt ?? null,
    updatedAt: d.updatedAt ?? null,
  };
}

function toNominee(id: string, d: DocumentData): Nominee {
  return {
    id,
    name: d.name ?? '',
    title: d.title ?? '',
    bio: d.bio ?? '',
    photo: d.photo ?? '',
    photoX: d.photoX ?? 50,
    photoY: d.photoY ?? 50,
    photoZoom: d.photoZoom ?? 1,
    order: d.order ?? 0,
  };
}

/** Newest year first; within a year, the most recently created first */
const newestFirst = (a: Poll, b: Poll) =>
  b.year - a.year || (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0);

// ── Phase ────────────────────────────────────────────

/** Where the poll actually is: an open poll past its deadline counts as closed */
export function pollPhase(p: Poll, now = Date.now()): PollStatus {
  if (p.status !== 'open') return p.status;
  return p.closesAt && p.closesAt.toMillis() <= now ? 'closed' : 'open';
}

/** Whether visitors may see the vote counts (mirrors resultsPublic() in firestore.rules) */
export function resultsPublic(p: Poll, now = Date.now()): boolean {
  const phase = pollPhase(p, now);
  if (p.results === 'live') return phase !== 'draft';
  if (p.results === 'closed') return phase === 'closed';
  return false;
}

// ── Polls ────────────────────────────────────────────

/** Open and closed polls (drafts are staff-only) */
export async function listPublicPolls(): Promise<Poll[]> {
  const snap = await getServerDocs(query(pollsCol, where('status', 'in', ['open', 'closed'])));
  return snap.docs.map((s) => toPoll(s.id, s.data())).sort(newestFirst);
}

export async function listAllPolls(): Promise<Poll[]> {
  const snap = await getServerDocs(pollsCol);
  return snap.docs.map((s) => toPoll(s.id, s.data())).sort(newestFirst);
}

export async function getPoll(id: string): Promise<Poll | null> {
  const snap = await getDoc(doc(pollsCol, id));
  return snap.exists() ? toPoll(snap.id, snap.data()) : null;
}

export async function createPoll(data: PollDraft, byUid: string): Promise<string> {
  const ref = await addDoc(pollsCol, {
    ...data,
    status: 'draft',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: byUid,
  });
  return ref.id;
}

export async function updatePoll(id: string, data: PollDraft, byUid: string): Promise<void> {
  await updateDoc(doc(pollsCol, id), { ...data, updatedAt: serverTimestamp(), updatedBy: byUid });
}

export async function setPollStatus(id: string, status: PollStatus, byUid: string): Promise<void> {
  await updateDoc(doc(pollsCol, id), { status, updatedAt: serverTimestamp(), updatedBy: byUid });
}

/**
 * Removes the poll with its nominees and counts. Ballots are readable only by their
 * voters, so they can't be listed here and stay behind, unreachable.
 */
export async function deletePoll(id: string): Promise<void> {
  const [nominees, tallies] = await Promise.all([
    getDocs(nomineesCol(id)),
    getDocs(talliesCol(id)),
  ]);
  const refs = [...nominees.docs, ...tallies.docs].map((s) => s.ref);
  // Batches hold at most 500 writes
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((r) => batch.delete(r));
    await batch.commit();
  }
  await deleteDoc(doc(pollsCol, id));
}

// ── Nominees ─────────────────────────────────────────

export async function listNominees(pollId: string): Promise<Nominee[]> {
  const snap = await getDocs(query(nomineesCol(pollId), orderBy('order')));
  return snap.docs.map((s) => toNominee(s.id, s.data()));
}

/** Adds a nominee together with its tally, which rules only let start at zero */
export async function createNominee(
  pollId: string,
  data: NomineeDraft,
  order: number,
  byUid: string,
): Promise<string> {
  const ref = doc(nomineesCol(pollId));
  const batch = writeBatch(db);
  batch.set(ref, { ...data, order, updatedAt: serverTimestamp(), updatedBy: byUid });
  batch.set(doc(talliesCol(pollId), ref.id), { count: 0 });
  await batch.commit();
  return ref.id;
}

export async function updateNominee(
  pollId: string,
  id: string,
  data: NomineeDraft,
  byUid: string,
): Promise<void> {
  await updateDoc(doc(nomineesCol(pollId), id), {
    ...data,
    updatedAt: serverTimestamp(),
    updatedBy: byUid,
  });
}

export async function deleteNominee(pollId: string, id: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(nomineesCol(pollId), id));
  batch.delete(doc(talliesCol(pollId), id));
  await batch.commit();
}

/** Persist display order as the array index */
export async function reorderNominees(pollId: string, ids: string[]): Promise<void> {
  const batch = writeBatch(db);
  ids.forEach((id, i) => batch.update(doc(nomineesCol(pollId), id), { order: i }));
  await batch.commit();
}

// ── Votes ────────────────────────────────────────────

/** Vote count per nominee id */
export async function getTallies(pollId: string): Promise<Record<string, number>> {
  const snap = await getDocs(talliesCol(pollId));
  return Object.fromEntries(snap.docs.map((s) => [s.id, Number(s.data().count) || 0]));
}

/** The nominee this account voted for, or null if it hasn't voted */
export async function getMyVote(pollId: string, uid: string): Promise<string | null> {
  const snap = await getDoc(ballotRef(pollId, uid));
  return snap.exists() ? ((snap.data().nomineeId as string) ?? '') : null;
}

/** Casts the ballot and counts it in one batch; rules check that both happen together */
export async function castVote(pollId: string, uid: string, nomineeId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.set(ballotRef(pollId, uid), { nomineeId, at: serverTimestamp() });
  batch.update(doc(talliesCol(pollId), nomineeId), { count: increment(1) });
  await batch.commit();
}
