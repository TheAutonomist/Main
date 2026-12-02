import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { getServerDocs } from '@/services/query';
import { db } from '@/boot/firebase';
import { createArticle, type Actor } from '@/services/articles';
import { makeExcerpt, textToHtml } from '@/utils/html';
import type { CategoryKey, Contribution } from '@/types/models';

const col = collection(db, 'contributions');

function toContribution(id: string, d: DocumentData): Contribution {
  return {
    id,
    title: d.title ?? '',
    category: d.category ?? 'letters',
    content: d.content ?? '',
    penName: d.penName ?? '',
    contact: d.contact ?? '',
    links: d.links ?? '',
    authorUid: d.authorUid ?? '',
    authorEmail: d.authorEmail ?? '',
    status: d.status ?? 'pending',
    reviewNote: d.reviewNote ?? '',
    reviewedBy: d.reviewedBy ?? '',
    reviewedAt: d.reviewedAt ?? null,
    articleId: d.articleId ?? '',
    createdAt: d.createdAt ?? null,
  };
}

export interface ContributionInput {
  title: string;
  category: CategoryKey;
  content: string;
  penName: string;
  contact: string;
  links: string;
}

export async function submitContribution(
  input: ContributionInput,
  author: { uid: string; email: string },
): Promise<string> {
  const ref = await addDoc(col, {
    ...input,
    title: input.title.trim(),
    content: input.content.trim(),
    authorUid: author.uid,
    authorEmail: author.email,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function listMyContributions(uid: string): Promise<Contribution[]> {
  const snap = await getServerDocs(
    query(col, where('authorUid', '==', uid), orderBy('createdAt', 'desc'), limit(100)),
  );
  return snap.docs.map((s) => toContribution(s.id, s.data()));
}

export async function listAllContributions(): Promise<Contribution[]> {
  const snap = await getServerDocs(query(col, orderBy('createdAt', 'desc'), limit(300)));
  return snap.docs.map((s) => toContribution(s.id, s.data()));
}

export async function withdrawContribution(id: string): Promise<void> {
  await deleteDoc(doc(db, 'contributions', id));
}

/** Accept: create an article draft and return the article id */
export async function acceptContribution(c: Contribution, by: Actor): Promise<string> {
  const content = textToHtml(c.content);
  const articleId = await createArticle(
    by,
    {
      title: c.title,
      category: c.category,
      content,
      excerpt: makeExcerpt(content),
      authorName: c.penName || '投稿者',
      sourceContributionId: c.id,
    },
    'import',
  );
  await updateDoc(doc(db, 'contributions', c.id), {
    status: 'accepted',
    articleId,
    reviewedBy: by.name,
    reviewedAt: serverTimestamp(),
  });
  return articleId;
}

export async function rejectContribution(id: string, note: string, by: Actor): Promise<void> {
  await updateDoc(doc(db, 'contributions', id), {
    status: 'rejected',
    reviewNote: note.trim(),
    reviewedBy: by.name,
    reviewedAt: serverTimestamp(),
  });
}

export async function reopenContribution(id: string): Promise<void> {
  await updateDoc(doc(db, 'contributions', id), {
    status: 'pending',
    reviewNote: '',
  });
}

export async function countPending(): Promise<number> {
  const snap = await getCountFromServer(query(col, where('status', '==', 'pending')));
  return snap.data().count;
}
