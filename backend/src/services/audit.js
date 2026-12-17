import { AuditLog } from '../models/index.js';

/** Every admin action goes through here. Awaited, so nothing goes unlogged. */
export const audit = (req, action, { type, id, before, after } = {}) =>
  AuditLog.create({ admin: req.user._id, action, targetType: type, targetId: id, before, after, ip: req.ip });
