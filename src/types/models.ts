import type { Timestamp } from 'firebase/firestore';

export type Role = 'developer' | 'chief' | 'editor' | 'user';
export type CategoryKey = 'analysis' | 'observation' | 'commentary' | 'letters';
export type ArticleStatus = 'draft' | 'published' | 'archived';
export type ContributionStatus = 'pending' | 'accepted' | 'rejected';
export type Access = 'user' | 'staff' | 'accounts';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: Role;
  disabled: boolean;
  createdAt: Timestamp | null;
  lastLoginAt: Timestamp | null;
}

export interface Article {
  id: string;
  title: string;
  subtitle: string;
  category: CategoryKey;
  content: string;
  /** Optional section shown below the body (charts, sources…); the only place images belong */
  appendix: string;
  excerpt: string;
  coverUrl: string;
  coverCaption: string;
  /** Link to the article's Instagram post ('' when none) */
  instagramUrl: string;
  authorName: string;
  status: ArticleStatus;
  publishedAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  createdBy: string;
  updatedBy: string;
  sourceContributionId: string;
}

export type ArticleDraft = Pick<
  Article,
  | 'title'
  | 'subtitle'
  | 'category'
  | 'content'
  | 'appendix'
  | 'excerpt'
  | 'coverUrl'
  | 'coverCaption'
  | 'instagramUrl'
  | 'authorName'
>;

export type LogAction =
  | 'create'
  | 'update'
  | 'publish'
  | 'unpublish'
  | 'archive'
  | 'restore'
  | 'import';

export interface ArticleLog {
  id: string;
  action: LogAction;
  byUid: string;
  byName: string;
  at: Timestamp | null;
}

export interface Contribution {
  id: string;
  title: string;
  category: CategoryKey;
  content: string;
  penName: string;
  contact: string;
  links: string;
  authorUid: string;
  authorEmail: string;
  status: ContributionStatus;
  reviewNote: string;
  reviewedBy: string;
  reviewedAt: Timestamp | null;
  articleId: string;
  createdAt: Timestamp | null;
}

export interface AboutContent {
  content: string;
  email: string;
  instagram: string;
}

export interface Photo {
  path: string;
  url: string;
  name: string;
  width?: number;
  height?: number;
  addedAt?: string;
}

export interface Editor {
  id: string;
  name: string;
  title: string;
  bio: string;
  /** Data URL of an uploaded photo, or an image URL from the photo library */
  photo: string;
  /** Focal point of the photo in percent (0–100), used as object-position */
  photoX: number;
  photoY: number;
  /** Zoom factor (1–3) applied around the focal point */
  photoZoom: number;
  order: number;
}

export type EditorDraft = Pick<
  Editor,
  'name' | 'title' | 'bio' | 'photo' | 'photoX' | 'photoY' | 'photoZoom'
>;
