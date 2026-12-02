const MESSAGES: Record<string, string> = {
  'auth/user-disabled': '帳號已停用',
  'auth/too-many-requests': '嘗試次數過多，請稍後再試',
  'auth/network-request-failed': '網路連線失敗',
  'auth/popup-blocked': '彈出視窗被封鎖',
  'auth/account-exists-with-different-credential': '此電子郵件已使用其他方式註冊',
  'auth/unauthorized-domain': '此網域未獲授權登入',
  'permission-denied': '沒有權限',
  'unavailable': '網路連線失敗',
  'not-found': '資料不存在',
};

export const SILENT_ERRORS = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

export function errorCode(e: unknown): string {
  return (e as { code?: string })?.code ?? '';
}

export function errorMessage(e: unknown, fallback = '操作失敗'): string {
  return MESSAGES[errorCode(e)] ?? fallback;
}
