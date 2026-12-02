import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '@/boot/firebase';
import { getServerDocs } from '@/services/query';
import type { Honoree, HonoreeDraft } from '@/types/models';

const col = collection(db, 'honorees');

interface Row {
  honoree: Honoree;
  createdAt: number;
}

function toRow(id: string, d: DocumentData): Row {
  return {
    honoree: {
      id,
      year: d.year ?? new Date().getFullYear(),
      name: d.name ?? '',
      title: d.title ?? '',
      citation: d.citation ?? '',
      articleId: d.articleId ?? '',
      pollId: d.pollId ?? '',
      published: d.published === true,
      photo: d.photo ?? '',
      photoX: d.photoX ?? 50,
      photoY: d.photoY ?? 50,
      photoZoom: d.photoZoom ?? 1,
      updatedAt: d.updatedAt ?? null,
    },
    createdAt: d.createdAt?.toMillis?.() ?? 0,
  };
}

/** Newest year first; several honorees in one year keep the order they were added */
function sorted(rows: Row[]): Honoree[] {
  return rows
    .sort((a, b) => b.honoree.year - a.honoree.year || a.createdAt - b.createdAt)
    .map((r) => r.honoree);
}

export async function listPublishedHonorees(): Promise<Honoree[]> {
  const snap = await getServerDocs(query(col, where('published', '==', true)));
  return sorted(snap.docs.map((s) => toRow(s.id, s.data())));
}

export async function listAllHonorees(): Promise<Honoree[]> {
  const snap = await getServerDocs(col);
  return sorted(snap.docs.map((s) => toRow(s.id, s.data())));
}

export async function createHonoree(data: HonoreeDraft, byUid: string): Promise<string> {
  const ref = await addDoc(col, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: byUid,
  });
  return ref.id;
}

export async function updateHonoree(id: string, data: HonoreeDraft, byUid: string): Promise<void> {
  await updateDoc(doc(col, id), { ...data, updatedAt: serverTimestamp(), updatedBy: byUid });
}

export async function setHonoreePublished(id: string, published: boolean, byUid: string) {
  await updateDoc(doc(col, id), { published, updatedAt: serverTimestamp(), updatedBy: byUid });
}

export async function deleteHonoree(id: string): Promise<void> {
  await deleteDoc(doc(col, id));
}
