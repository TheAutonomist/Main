import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { getServerDocs } from '@/services/query';
import { db } from '@/boot/firebase';
import type { Role, UserProfile } from '@/types/models';

export async function listUsers(): Promise<UserProfile[]> {
  const snap = await getServerDocs(collection(db, 'users'));
  return snap.docs.map((s) => {
    const d = s.data();
    return {
      uid: s.id,
      email: d.email ?? '',
      displayName: d.displayName ?? '',
      photoURL: d.photoURL ?? '',
      role: d.role ?? 'user',
      disabled: !!d.disabled,
      createdAt: d.createdAt ?? null,
      lastLoginAt: d.lastLoginAt ?? null,
    };
  });
}

export async function setUserRole(uid: string, role: Role, byUid: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { role, updatedAt: serverTimestamp(), updatedBy: byUid });
}

export async function setUserDisabled(uid: string, disabled: boolean, byUid: string) {
  await updateDoc(doc(db, 'users', uid), {
    disabled,
    updatedAt: serverTimestamp(),
    updatedBy: byUid,
  });
}

export async function deleteUserProfile(uid: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid));
}
