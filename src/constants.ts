import type { Access, ArticleStatus, CategoryKey, ContributionStatus, LogAction, Role } from '@/types/models';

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
