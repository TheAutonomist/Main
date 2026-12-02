import type {
  Access,
  ArticleStatus,
  CategoryKey,
  ContributionStatus,
  LogAction,
  PollResults,
  PollStatus,
  Role,
  SocialKey,
} from '@/types/models';

export const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'analysis', label: '議題分析' },
  { key: 'observation', label: '即時觀察' },
  { key: 'commentary', label: '評論' },
  { key: 'letters', label: '投書' },
];

export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label])) as Record<
  CategoryKey,
  string
>;

/** Instagram glyph as a QIcon SVG path (Material Design Icons, 24×24) */
export const INSTAGRAM_ICON =
  'M7.8,2H16.2C19.4,2 22,4.6 22,7.8V16.2A5.8,5.8 0 0,1 16.2,22H7.8C4.6,22 2,19.4 2,16.2V7.8A5.8,5.8 0 0,1 7.8,2M7.6,4A3.6,3.6 0 0,0 4,7.6V16.4C4,18.39 5.61,20 7.6,20H16.4A3.6,3.6 0 0,0 20,16.4V7.6C20,5.61 18.39,4 16.4,4H7.6M17.25,5.5A1.25,1.25 0 0,1 18.5,6.75A1.25,1.25 0 0,1 17.25,8A1.25,1.25 0 0,1 16,6.75A1.25,1.25 0 0,1 17.25,5.5M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9Z';

/** Threads glyph as a QIcon SVG path (Simple Icons, 24×24) */
export const THREADS_ICON =
  'M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z';

export interface SocialLink {
  key: SocialKey;
  label: string;
  icon: string;
  /** Accepted hostnames; subdomains such as www. are allowed too */
  hosts: string[];
  /** Input placeholder */
  hint: string;
}

/** Social posts an article can link to, in display order */
export const SOCIAL_LINKS: SocialLink[] = [
  {
    key: 'instagramUrl',
    label: 'Instagram',
    icon: INSTAGRAM_ICON,
    hosts: ['instagram.com', 'instagr.am'],
    hint: 'https://www.instagram.com/p/…',
  },
  {
    key: 'threadsUrl',
    label: 'Threads',
    icon: THREADS_ICON,
    hosts: ['threads.com', 'threads.net'],
    hint: 'https://www.threads.com/@…/post/…',
  },
];

export const isCategory = (v: unknown): v is CategoryKey =>
  typeof v === 'string' && v in CATEGORY_LABEL;

export const ROLES: Role[] = ['developer', 'chief', 'editor', 'user'];

export const ROLE_LABEL: Record<Role, string> = {
  developer: '開發者',
  chief: '主編',
  editor: '編輯',
  user: '會員',
};

export const STAFF_ROLES: Role[] = ['developer', 'chief', 'editor'];
export const ACCOUNT_ADMIN_ROLES: Role[] = ['developer', 'chief'];

export function roleCanAccess(role: Role | null, access: Access | undefined): boolean {
  if (!access) return true;
  if (!role) return false;
  if (access === 'user') return true;
  if (access === 'staff') return STAFF_ROLES.includes(role);
  return ACCOUNT_ADMIN_ROLES.includes(role);
}

export const ARTICLE_STATUS_LABEL: Record<ArticleStatus, string> = {
  draft: '草稿',
  published: '已發布',
  archived: '已封存',
};

export const CONTRIBUTION_STATUS_LABEL: Record<ContributionStatus, string> = {
  pending: '審核中',
  accepted: '已採用',
  rejected: '未採用',
};

export const LOG_LABEL: Record<LogAction, string> = {
  create: '建立',
  update: '儲存',
  publish: '發布',
  unpublish: '取消發布',
  archive: '封存',
  restore: '還原',
  import: '由投稿建立',
};

export const POLL_STATUS_LABEL: Record<PollStatus, string> = {
  draft: '草稿',
  open: '投票中',
  closed: '已截止',
};

export const POLL_RESULTS: { value: PollResults; label: string }[] = [
  { value: 'live', label: '即時公開' },
  { value: 'closed', label: '截止後公開' },
  { value: 'hidden', label: '不公開' },
];
