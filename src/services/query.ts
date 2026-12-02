import { getDocs, type DocumentData, type Query, type QuerySnapshot } from 'firebase/firestore';

/**
 * getDocs that treats an empty offline cache as "unavailable" rather than "no results",
 * so pages show a retry state instead of a misleading empty list.
 */
export async function getServerDocs<T = DocumentData>(q: Query<T>): Promise<QuerySnapshot<T>> {
  const snap = await getDocs(q);
  if (snap.empty && snap.metadata.fromCache) {
    throw Object.assign(new Error('Firestore unreachable'), { code: 'unavailable' });
  }
  return snap;
}
