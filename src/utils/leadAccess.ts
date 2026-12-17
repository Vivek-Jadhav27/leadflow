import type { Lead } from '@/types/crm';

interface AccessUser {
  uid?: string | null;
  email?: string | null;
}

/**
 * Matches the workspace and role-based lead visibility rules used across the CRM UI:
 * admins see all workspace leads; reps see leads assigned to or captured by them.
 */
export function isLeadVisibleToUser(
  lead: Lead,
  user: AccessUser | null | undefined,
  isAdmin: boolean,
  workspaceId?: string | null
): boolean {
  if (workspaceId && lead.workspaceId && lead.workspaceId !== workspaceId) {
    return false;
  }
  if (isAdmin) return true;

  const userEmailNorm = (user?.email || '').toLowerCase().trim();
  const leadAssignedEmail = (lead.assignedToEmail || '').toLowerCase().trim();
  const leadCapturedEmail = (lead.capturedBy || '').toLowerCase().trim();
  return Boolean(
    (user?.uid && lead.assignedToId === user.uid) ||
      (user?.uid && lead.capturedByUid === user.uid) ||
      (userEmailNorm && leadAssignedEmail && leadAssignedEmail === userEmailNorm) ||
      (userEmailNorm && leadCapturedEmail && leadCapturedEmail === userEmailNorm)
  );
}
