import { AuditLog } from '../models/index.js';

export async function recordAudit({ actorUserId = null, actorRole = 'SYSTEM', action, entityType, entityId, req = null, details = {} }) {
  try {
    await AuditLog.create({
      actorUserId,
      actorRole,
      action,
      entityType,
      entityId: String(entityId),
      requestId: req?.requestId || '',
      ipAddress: req?.ip || '',
      details,
    });
  } catch {
    // Non-blocking audit log write
  }
}

