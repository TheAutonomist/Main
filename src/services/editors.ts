import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/boot/firebase';
import type { Editor, EditorDraft } from '@/types/models';

const col = collection(db, 'editors');

export async function listEditors(): Promise<Editor[]> {
  const snap = await getDocs(query(col, orderBy('order')));
  return snap.docs.map((s) => {
    const d = s.data();
    return {
      id: s.id,
      name: d.name ?? '',
      title: d.title ?? '',
      bio: d.bio ?? '',
      photo: d.photo ?? '',
      photoX: d.photoX ?? 50,
      photoY: d.photoY ?? 50,
      photoZoom: d.photoZoom ?? 1,
      order: d.order ?? 0,
    };
  });
}

export async function createEditor(data: EditorDraft, order: number, byUid: string) {
  const ref = await addDoc(col, {
    ...data,
    order,
    updatedAt: serverTimestamp(),
    updatedBy: byUid,
  });
  return ref.id;
}

export async function updateEditor(id: string, data: EditorDraft, byUid: string) {
  await updateDoc(doc(col, id), { ...data, updatedAt: serverTimestamp(), updatedBy: byUid });
}

export async function deleteEditor(id: string) {
  await deleteDoc(doc(col, id));
}

/** Persist display order as the array index */
export async function reorderEditors(ids: string[]) {
  const batch = writeBatch(db);
  ids.forEach((id, i) => batch.update(doc(col, id), { order: i }));
  await batch.commit();
}
