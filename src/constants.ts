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
