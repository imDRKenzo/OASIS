/** Stable action codes stored in `AuditLog.action` and used for filtering. */
export const AUDIT_ACTION = {
  AUTH_LOGIN_FAILED: 'AUTH_LOGIN_FAILED',
  USER_CREATED: 'USER_CREATED',
  USER_UPDATED: 'USER_UPDATED',
  USER_DELETED: 'USER_DELETED',
  ITEM_CREATED: 'ITEM_CREATED',
  ITEM_UPDATED: 'ITEM_UPDATED',
  ITEM_DISCARDED: 'ITEM_DISCARDED',
  ITEM_RESTORED: 'ITEM_RESTORED',
  ITEM_ACCOUNTABILITY_TRANSFERRED: 'ITEM_ACCOUNTABILITY_TRANSFERRED',
  DEPLOYMENT_CREATED: 'DEPLOYMENT_CREATED',
  DEPLOYMENT_UPDATED: 'DEPLOYMENT_UPDATED',
} as const;

export type AuditActionCode = (typeof AUDIT_ACTION)[keyof typeof AUDIT_ACTION];

export const AUDIT_ENTITY = {
  AUTH: 'AUTH',
  USER: 'USER',
  ITEM: 'ITEM',
  DEPLOYMENT: 'DEPLOYMENT',
} as const;

/** Human labels for admin filter dropdown (order is UI order). */
export const AUDIT_ACTION_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: AUDIT_ACTION.AUTH_LOGIN_FAILED, label: 'Failed login' },
  { value: AUDIT_ACTION.USER_CREATED, label: 'User created' },
  { value: AUDIT_ACTION.USER_UPDATED, label: 'User updated' },
  { value: AUDIT_ACTION.USER_DELETED, label: 'User deleted' },
  { value: AUDIT_ACTION.ITEM_CREATED, label: 'Item created' },
  { value: AUDIT_ACTION.ITEM_UPDATED, label: 'Item updated' },
  { value: AUDIT_ACTION.ITEM_DISCARDED, label: 'Item discarded' },
  { value: AUDIT_ACTION.ITEM_RESTORED, label: 'Item restored' },
  {
    value: AUDIT_ACTION.ITEM_ACCOUNTABILITY_TRANSFERRED,
    label: 'Custody transferred',
  },
  { value: AUDIT_ACTION.DEPLOYMENT_CREATED, label: 'Deployment created' },
  { value: AUDIT_ACTION.DEPLOYMENT_UPDATED, label: 'Deployment updated' },
];
