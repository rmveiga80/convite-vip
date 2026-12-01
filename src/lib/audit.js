// Histórico de operações (quem fez o quê, quando e de onde).
import { q } from '../db.js';

export async function audit({ actorType = 'sistema', actorId = null, actorLabel = null, action, entity = null, entityId = null, details = null, ip = null, companyId = null }) {
  await q.run('INSERT INTO audit_log (company_id, actor_type, actor_id, actor_label, action, entity, entity_id, details, ip) VALUES (?,?,?,?,?,?,?,?,?)',
    companyId, actorType, actorId, actorLabel, action, entity, entityId, details ? JSON.stringify(details) : null, ip);
}

export function auditAdmin(req, action, entity, entityId, details) {
  return audit({ actorType: 'admin', actorId: req.user?.id ?? null, actorLabel: req.user?.email ?? null, action, entity, entityId, details, ip: req.ip, companyId: req.companyId ?? null });
}
