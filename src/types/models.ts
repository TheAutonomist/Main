import type { Timestamp } from 'firebase/firestore';

export type Role = 'developer' | 'chief' | 'editor' | 'user';
export type CategoryKey = 'analysis' | 'observation' | 'commentary' | 'letters';
export type ArticleStatus = 'draft' | 'published' | 'archived';
export type ContributionStatus = 'pending' | 'accepted' | 'rejected';
export type Access = 'user' | 'staff' | 'accounts';
export type SocialKey = 'instagramUrl' | 'threadsUrl';
export type PollStatus = 'draft' | 'open' | 'closed';
/** When a poll's vote counts become public */
export type PollResults = 'live' | 'closed' | 'hidden';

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
  /** Links to the article's social posts ('' when none) */
  instagramUrl: string;
  threadsUrl: string;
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
  | 'threadsUrl'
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

/** A portrait shown in a circle by EditorPhoto */
export interface PhotoCrop {
  /** Data URL of an uploaded photo, or an image URL from the photo library */
  photo: string;
  /** Focal point of the photo in percent (0–100), used as object-position */
  photoX: number;
  photoY: number;
  /** Zoom factor (1–3) applied around the focal point */
  photoZoom: number;
}

export interface Editor extends PhotoCrop {
  id: string;
  name: string;
  title: string;
  bio: string;
  order: number;
}

export type EditorDraft = Pick<
  Editor,
  'name' | 'title' | 'bio' | 'photo' | 'photoX' | 'photoY' | 'photoZoom'
>;

// ── Person of the year (年度人物) ─────────────────────

export interface Poll {
  id: string;
  year: number;
  title: string;
  description: string;
  status: PollStatus;
  results: PollResults;
  /** Voting stops automatically at this time (null = until closed by hand) */
  closesAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type PollDraft = Pick<Poll, 'year' | 'title' | 'description' | 'results'> & {
  closesAt: Date | null;
};

export interface Nominee extends PhotoCrop {
  id: string;
  name: string;
  title: string;
  bio: string;
  order: number;
}

export type NomineeDraft = Omit<Nominee, 'id' | 'order'>;

export interface Honoree extends PhotoCrop {
  id: string;
  year: number;
  name: string;
  title: string;
  /** Rich-text citation shown on the 年度人物 page */
  citation: string;
  /** Feature article and the poll the honoree came from ('' when none) */
  articleId: string;
  pollId: string;
  published: boolean;
  updatedAt: Timestamp | null;
}

export type HonoreeDraft = Omit<Honoree, 'id' | 'updatedAt'>;
