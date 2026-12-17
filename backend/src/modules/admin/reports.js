import { AuditLog, Complaint, Donation, ImpactRecord, User } from '../../models/index.js';

const MAX = 20_000;
const name = (u) => u?.ngo?.orgName ?? u?.name;
const who = 'name ngo.orgName';

export const REPORTS = {
  donations: async (range) => [
    ['id', 'title', 'status', 'servings', 'kg', 'food_type', 'city', 'donor', 'ngo', 'volunteer', 'created_at', 'expires_at'],
    (await Donation.find(range).sort('-createdAt').limit(MAX).populate([{ path: 'donor', select: who }, { path: 'ngo', select: who }, { path: 'volunteer', select: who }]).lean())
      .map((d) => [String(d._id), d.title, d.status, d.servings, d.quantityKg, d.foodType, d.city, name(d.donor), name(d.ngo), name(d.volunteer), d.createdAt, d.expiresAt]),
  ],
  users: async (range) => [
    ['id', 'name', 'email', 'role', 'city', 'verification', 'trust', 'active', 'created_at'],
    (await User.find(range).sort('-createdAt').limit(MAX).lean()).map((u) => [String(u._id), name(u), u.email, u.role, u.city, u.verificationStatus, u.trustScore, u.isActive, u.createdAt]),
  ],
  impact: async (range) => [
    ['certificate', 'city', 'meals', 'kg', 'co2e_kg_estimate', 'water_l_estimate', 'donor', 'ngo', 'volunteer', 'completed_at'],
    (await ImpactRecord.find(range).sort('-createdAt').limit(MAX).populate([{ path: 'donor', select: who }, { path: 'ngo', select: who }, { path: 'volunteer', select: who }]).lean())
      .map((i) => [i.certificateId, i.city, i.meals, i.kg, i.co2eKg, i.waterL, name(i.donor), name(i.ngo), name(i.volunteer), i.createdAt]),
  ],
  complaints: async (range) => [
    ['id', 'category', 'status', 'raised_by', 'against', 'description', 'resolution', 'created_at'],
    (await Complaint.find(range).sort('-createdAt').limit(MAX).populate([{ path: 'raisedBy', select: who }, { path: 'against', select: who }]).lean())
      .map((c) => [String(c._id), c.category, c.status, name(c.raisedBy), name(c.against), c.description, c.resolution, c.createdAt]),
  ],
  audit: async (range) => [
    ['at', 'admin', 'action', 'target_type', 'target_id', 'before', 'after', 'ip'],
    (await AuditLog.find(range).sort('-createdAt').limit(MAX).populate('admin', 'name').lean())
      .map((a) => [a.createdAt, a.admin?.name, a.action, a.targetType, a.targetId && String(a.targetId), a.before && JSON.stringify(a.before), a.after && JSON.stringify(a.after), a.ip]),
  ],
};
