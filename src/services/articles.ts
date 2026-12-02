import {
  addDoc,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { getServerDocs } from '@/services/query';
import { db } from '@/boot/firebase';
import type {
  Article,
  ArticleDraft,
  ArticleLog,
  ArticleStatus,
  CategoryKey,
  LogAction,
} from '@/types/models';

const articlesCol = collection(db, 'articles');

/** Draft fields plus an optional publish time (null clears it) */
export type ArticlePatch = ArticleDraft & { publishedAt?: Date | null };

export interface Actor {
  uid: string;
  name: string;
}

export function toArticle(id: string, d: DocumentData): Article {
  return {
    id,
    title: d.title ?? '',
    subtitle: d.subtitle ?? '',
    category: d.category ?? 'commentary',
    content: d.content ?? '',
    appendix: d.appendix ?? '',
    excerpt: d.excerpt ?? '',
    coverUrl: d.coverUrl ?? '',
    coverCaption: d.coverCaption ?? '',
    instagramUrl: d.instagramUrl ?? '',
    threadsUrl: d.threadsUrl ?? '',
    authorName: d.authorName ?? '',
    status: d.status ?? 'draft',
    publishedAt: d.publishedAt ?? null,
    createdAt: d.createdAt ?? null,
    updatedAt: d.updatedAt ?? null,
    createdBy: d.createdBy ?? '',
    updatedBy: d.updatedBy ?? '',
    sourceContributionId: d.sourceContributionId ?? '',
  };
}

export type Cursor = QueryDocumentSnapshot<DocumentData> | null;

export async function listPublished(opts: {
  category?: CategoryKey | undefined;
  pageSize?: number;
  after?: Cursor;
}): Promise<{ items: Article[]; cursor: Cursor; done: boolean }> {
  const size = opts.pageSize ?? 12;
  const c: QueryConstraint[] = [where('status', '==', 'published')];
  if (opts.category) c.push(where('category', '==', opts.category));
  c.push(orderBy('publishedAt', 'desc'));
  if (opts.after) c.push(startAfter(opts.after));
  c.push(limit(size));
  const snap = await getServerDocs(query(articlesCol, ...c));
  return {
    items: snap.docs.map((s) => toArticle(s.id, s.data())),
    cursor: snap.docs.at(-1) ?? null,
    done: snap.size < size,
  };
}

export async function countPublished(category: CategoryKey): Promise<number> {
  const snap = await getCountFromServer(
    query(articlesCol, where('status', '==', 'published'), where('category', '==', category)),
  );
  return snap.data().count;
}

/** Returns null if the article does not exist or cannot be read */
export async function getArticle(id: string): Promise<Article | null> {
  try {
    const snap = await getDoc(doc(db, 'articles', id));
    return snap.exists() ? toArticle(snap.id, snap.data()) : null;
  } catch (e) {
    if ((e as { code?: string }).code === 'permission-denied') return null;
    throw e;
  }
}

/** Editor desk: all articles */
export async function listAllArticles(): Promise<Article[]> {
  const snap = await getServerDocs(query(articlesCol, orderBy('updatedAt', 'desc'), limit(500)));
  return snap.docs.map((s) => toArticle(s.id, s.data()));
}

function logRef(articleId: string) {
  return doc(collection(db, 'articles', articleId, 'logs'));
}

function logData(action: LogAction, by: Actor) {
  return { action, byUid: by.uid, byName: by.name, at: serverTimestamp() };
}

export async function createArticle(
  by: Actor,
  init: Partial<ArticleDraft> & { sourceContributionId?: string } = {},
  action: LogAction = 'create',
): Promise<string> {
  const ref = await addDoc(articlesCol, {
    title: '',
    subtitle: '',
    category: 'commentary',
    content: '',
    appendix: '',
    excerpt: '',
    coverUrl: '',
    coverCaption: '',
    instagramUrl: '',
    threadsUrl: '',
    authorName: by.name,
    sourceContributionId: '',
    ...init,
    status: 'draft',
    publishedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: by.uid,
    updatedBy: by.uid,
  });
  await addDoc(collection(db, 'articles', ref.id, 'logs'), logData(action, by));
  return ref.id;
}

export async function saveArticle(id: string, patch: ArticlePatch, by: Actor): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'articles', id), {
    ...patch,
    updatedAt: serverTimestamp(),
    updatedBy: by.uid,
  });
  batch.set(logRef(id), logData('update', by));
  await batch.commit();
}

export async function setArticleStatus(
  article: Pick<Article, 'id' | 'status' | 'publishedAt'>,
  status: ArticleStatus,
  by: Actor,
  patch?: ArticlePatch,
): Promise<void> {
  const action: LogAction =
    status === 'published'
      ? 'publish'
      : status === 'archived'
        ? 'archive'
        : article.status === 'archived'
          ? 'restore'
          : 'unpublish';
  // Publishing without a publish time stamps it with the server time
  const publishedAt =
    patch && patch.publishedAt !== undefined ? patch.publishedAt : article.publishedAt;
  const batch = writeBatch(db);
  batch.update(doc(db, 'articles', article.id), {
    ...(patch ?? {}),
    status,
    ...(status === 'published' && !publishedAt ? { publishedAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
    updatedBy: by.uid,
  });
  batch.set(logRef(article.id), logData(action, by));
  await batch.commit();
}

export async function deleteArticle(id: string): Promise<void> {
  const logs = await getDocs(collection(db, 'articles', id, 'logs'));
  const batch = writeBatch(db);
  logs.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'articles', id));
  await batch.commit();
}

export async function listLogs(id: string): Promise<ArticleLog[]> {
  const snap = await getDocs(
    query(collection(db, 'articles', id, 'logs'), orderBy('at', 'desc'), limit(50)),
  );
  return snap.docs.map((s) => {
    const d = s.data();
    return {
      id: s.id,
      action: d.action,
      byUid: d.byUid ?? '',
      byName: d.byName ?? '',
      at: d.at ?? null,
    };
  });
}
