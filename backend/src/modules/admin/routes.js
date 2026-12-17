import { Router } from 'express';
import { z } from 'zod';
import { sameWorld } from '../../config/demo.js';
import { AuditLog, Complaint, Donation, Offer, TrustEvent, User, UserBadge, Verification } from '../../models/index.js';
import { ACTIVE } from '../../models/Donation.js';
import { DONOR_TYPES, ROLES } from '../../models/User.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { idParam, objectId, validate } from '../../middleware/validate.js';
import { disconnectUser } from '../../realtime/io.js';
import { audit } from '../../services/audit.js';
import { documentUrl } from '../../services/storage.js';
import { conflict, forbidden, notFound } from '../../utils/errors.js';
import { toCsv } from '../../utils/csv.js';
import { istDay } from '../../utils/time.js';
import { assignVolunteer, offerToNextVolunteer, unassign } from '../matching/service.js';
import { rolePreview } from '../dashboard/routes.js';
import { adminFridgesRouter } from '../fridges/routes.js';
import { totalsFor } from '../impact/service.js';
import { notify } from '../notifications/service.js';
import { addTrust } from '../trust/service.js';
import { text } from '../users/schema.js';
import { ACTIONS, decide, withdrawFromWork } from '../verification/service.js';
import { REPORTS } from './reports.js';
import { getSettings, saveSettings } from './settings.js';

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole('admin'));

const paging = { page: z.coerce.number().int().min(1).max(10_000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) };
const page = async (Model, filter, { page: p, limit, sort = '-createdAt', populate = [], select }) => {
  const [items, total] = await Promise.all([Model.find(filter).sort(sort).skip((p - 1) * limit).limit(limit).populate(populate).select(select).lean(), Model.countDocuments(filter)]);
  return { items, total, page: p, pages: Math.ceil(total / limit) };
};
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const display = (u) => u && { id: String(u._id), name: u.ngo?.orgName ?? u.name, email: u.email, role: u.role };

adminRouter.use('/fridges', adminFridgesRouter);

// ---- Users
const userView = (u) => ({ ...display(u), contact: u.name, phone: u.phone, city: u.city, trustScore: u.trustScore, verificationStatus: u.verificationStatus, emailVerified: u.emailVerified, isActive: u.isActive, createdAt: u.createdAt, busy: Boolean(u.volunteer?.activeTask) });
adminRouter.get('/users', validate({ query: z.object({ ...paging, q: z.string().trim().max(80).optional(), role: z.enum(ROLES).optional(), active: z.enum(['true', 'false']).optional(), verification: z.enum(['none', 'pending', 'approved', 'rejected', 'suspended']).optional() }) }), async (req, res) => {
  const { q, role, active, verification, ...p } = req.valid.query;
  const re = q && new RegExp(escapeRe(q), 'i');
  const r = await page(User, { ...(role && { role }), ...(active && { isActive: active === 'true' }), ...(verification && { verificationStatus: verification }), ...(re && { $or: [{ name: re }, { email: re }, { 'ngo.orgName': re }, { city: re }] }) }, p);
  const counts = await User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]);
  res.json({ ...r, items: r.items.map(userView), counts: Object.fromEntries(counts.map((c) => [c._id, c.count])) });
});
adminRouter.get('/users/:id', validate({ params: idParam }), async (req, res) => {
  const u = await User.findById(req.valid.params.id).lean();
  if (!u) throw notFound('User');
  const mine = { $or: ['donor', 'ngo', 'volunteer'].map((r) => ({ [r]: u._id })) }; // also from before a role change
  const [verification, donations, complaints, totals, badges, rescues, reports, trust, log] = await Promise.all([
    Verification.findOne({ user: u._id }).select('_id').lean(),
    Donation.countDocuments(mine), Complaint.countDocuments({ against: u._id }), totalsFor(mine), UserBadge.countDocuments({ user: u._id }),
    Donation.find(mine).sort('-createdAt').limit(8).select('title status servings city createdAt').lean(),
    Complaint.find({ $or: [{ against: u._id }, { raisedBy: u._id }] }).sort('-createdAt').limit(5).select('category status against createdAt').lean(),
    TrustEvent.find({ user: u._id }).sort('-createdAt').limit(5).select('reason delta scoreAfter createdAt').lean(),
    AuditLog.find({ targetType: 'User', targetId: u._id, action: { $ne: 'user.view' } }).sort('-createdAt').limit(8).populate('admin', 'name').lean(),
  ]);
  await audit(req, 'user.view', { type: 'User', id: u._id });
  res.set('Cache-Control', 'no-store');
  res.json({
    user: { ...userView(u), donations, complaints, verificationId: verification && String(verification._id), donorType: u.donorType, capacity: u.role === 'ngo' ? u.ngo?.dailyCapacity : undefined, vehicle: u.role === 'volunteer' ? u.volunteer?.vehicle : undefined },
    totals, badges,
    rescues: rescues.map((d) => ({ id: String(d._id), title: d.title, status: d.status, servings: d.servings, city: d.city, at: d.createdAt })),
    reports: reports.map((c) => ({ id: String(c._id), category: c.category, status: c.status, against: String(c.against) === String(u._id), at: c.createdAt })),
    trust: trust.map((e) => ({ reason: e.reason, delta: e.delta, scoreAfter: e.scoreAfter, at: e.createdAt })),
    log: log.map((a) => ({ action: a.action, admin: a.admin?.name, reason: a.after?.reason, at: a.createdAt })),
  });
});
adminRouter.patch('/users/:id/status', validate({ params: idParam, body: z.object({ isActive: z.boolean(), reason: text(3, 300, 'Give a reason') }) }), async (req, res) => {
  const { isActive, reason } = req.valid.body;
  const u = await User.findById(req.valid.params.id);
  if (!u) throw notFound('User');
  if (u.role === 'admin') throw forbidden('Admin accounts are managed from the command line');
  if (u.isActive === isActive) throw conflict('Nothing to change', 'NO_CHANGE');
  await User.updateOne({ _id: u._id }, { isActive, ...(!isActive && { 'volunteer.isAvailable': false, $inc: { tokenVersion: 1 } }) });
  if (!isActive) { disconnectUser(u._id); await withdrawFromWork(u._id, req.user._id); }
  await audit(req, isActive ? 'user.activate' : 'user.deactivate', { type: 'User', id: u._id, before: { isActive: u.isActive }, after: { isActive, reason } });
  res.json({ user: userView(await User.findById(u._id).lean()) });
});

const roleBody = z.object({ role: z.enum(ROLES.filter((r) => r !== 'admin')), reason: text(3, 300, 'Give a reason') });
/** Moves someone to another role. Work in progress must end first, and NGOs and volunteers are checked again. */
adminRouter.patch('/users/:id/role', validate({ params: idParam, body: roleBody }), async (req, res) => {
  const { role, reason } = req.valid.body;
  const u = await User.findById(req.valid.params.id);
  if (!u) throw notFound('User');
  if (u.role === 'admin') throw forbidden('Admin accounts are managed from the command line');
  if (u.role === role) throw conflict('Nothing to change', 'NO_CHANGE');
  if (u.verificationStatus === 'suspended') throw conflict('Reinstate this account before changing its role', 'VERIFICATION_SUSPENDED');
  if (u.volunteer?.activeTask || await Donation.exists({ [u.role]: u._id, status: { $in: ACTIVE } })) throw conflict('This person has a rescue in progress', 'ROLE_BUSY');
  const before = { role: u.role, verificationStatus: u.verificationStatus };
  await withdrawFromWork(u._id, req.user._id);
  const note = 'The role of this account changed, so new documents are needed';
  const old = await Verification.findOneAndUpdate({ user: u._id }, { $set: { status: 'rejected', rejectionCount: 0, reason: note, canResubmitAt: new Date() }, $push: { history: { status: 'rejected', reason: note, by: req.user._id } } });
  const verificationStatus = role !== 'donor' && old ? 'rejected' : 'none';
  // Names are public by role: an organisation name must not stay on a private person, or the other way round.
  await User.updateOne({ _id: u._id }, {
    $set: { role, verificationStatus, 'volunteer.isAvailable': false, ...(role === 'donor' && { donorType: DONOR_TYPES[0] }), ...(role === 'ngo' && { 'ngo.orgName': u.name }) },
    $unset: { ...(role !== 'donor' && { donorType: 1 }), ...(role !== 'ngo' && { 'ngo.orgName': 1 }) },
    $inc: { tokenVersion: 1 },
  });
  disconnectUser(u._id);
  await audit(req, 'user.role', { type: 'User', id: u._id, before, after: { role, verificationStatus, reason } });
  res.json({ user: userView(await User.findById(u._id).lean()) });
});

/** Shows what a role sees, without signing in as anyone. */
adminRouter.get('/preview/:role', validate({ params: z.object({ role: z.enum(['donor', 'ngo', 'volunteer']) }) }), async (req, res) => {
  const { role } = req.valid.params;
  const preview = await rolePreview(role);
  await audit(req, 'preview.view', { type: 'Role', after: { role } });
  res.json({ preview });
});

// ---- Verification
const verificationView = (v, full) => ({
  id: String(v._id), status: v.status, reason: v.reason, rejectionCount: v.rejectionCount, submittedAt: v.submittedAt, actions: ACTIONS[v.status],
  user: { ...display(v.user), contact: v.user?.name, city: v.user?.city, registrationNo: v.user?.ngo?.registrationNo, phone: v.user?.phone },
  documentCount: v.documents.length,
  ...(full && { documents: v.documents.map((d) => ({ label: d.label, format: d.format, url: documentUrl(d) })), history: v.history }),
});
const vUser = { path: 'user', select: 'name email role city phone ngo' };
adminRouter.get('/verifications', validate({ query: z.object({ ...paging, status: z.enum(['pending', 'approved', 'rejected', 'suspended']).default('pending') }) }), async (req, res) => {
  const { status, ...p } = req.valid.query;
  const r = await page(Verification, { status }, { ...p, sort: status === 'pending' ? 'submittedAt' : '-updatedAt', populate: [vUser] });
  res.json({ ...r, items: r.items.filter((v) => v.user).map((v) => verificationView(v)) });
});
adminRouter.get('/verifications/:id', validate({ params: idParam }), async (req, res) => {
  const v = await Verification.findById(req.valid.params.id).populate([vUser, { path: 'history.by', select: 'name' }]).lean();
  if (!v) throw notFound('Verification');
  await audit(req, 'verification.view', { type: 'Verification', id: v._id });
  res.set('Cache-Control', 'no-store');
  res.json({ verification: verificationView(v, true) });
});
const reason = z.object({ reason: text(5, 500, 'Give a reason the user will understand') });
for (const [action, body] of [['approve', z.object({})], ['reject', reason], ['suspend', reason], ['reinstate', z.object({})]]) {
  adminRouter.post(`/verifications/:id/${action}`, validate({ params: idParam, body }), async (req, res) => {
    const r = await decide(req.valid.params.id, action, { admin: req.user, reason: req.valid.body.reason });
    await audit(req, `verification.${action}`, { type: 'Verification', id: r.verification._id, before: r.before, after: { status: r.verification.status, reason: req.valid.body.reason } });
    res.json({ verification: verificationView(await r.verification.populate(vUser)) });
  });
}

// ---- Donations
adminRouter.get('/donations/:id/volunteers', validate({ params: idParam }), async (req, res) => {
  const d = await Donation.findById(req.valid.params.id);
  if (!d) throw notFound('Donation');
  const { maxMatchRadiusKm } = await getSettings();
  const list = await User.aggregate([
    { $geoNear: { near: d.location, distanceField: 'meters', maxDistance: maxMatchRadiusKm * 1000, spherical: true, query: { role: 'volunteer', isActive: true, verificationStatus: 'approved', 'volunteer.activeTask': null, ...sameWorld(d) } } },
    { $limit: 20 },
  ]);
  res.json({ volunteers: list.map((u) => ({ id: String(u._id), name: u.name, km: Number((u.meters / 1000).toFixed(1)), available: u.volunteer.isAvailable, vehicle: u.volunteer.vehicle, trustScore: u.trustScore })) });
});
adminRouter.post('/donations/:id/reassign', validate({ params: idParam, body: z.object({ volunteerId: objectId.optional() }) }), async (req, res) => {
  const { id } = req.valid.params;
  const { volunteerId } = req.valid.body;
  const d = await Donation.findById(id);
  if (!d) throw notFound('Donation');
  if (!['accepted', 'volunteer_assigned'].includes(d.status)) throw conflict('Only a rescue waiting for pickup can be reassigned', 'TOO_LATE');
  const volunteer = volunteerId && await User.findOne({ _id: volunteerId, role: 'volunteer', isActive: true, ...sameWorld(d) });
  if (volunteerId && !volunteer) throw notFound('Volunteer');
  if (volunteer?.volunteer.activeTask) throw conflict('This volunteer already has an active pickup', 'ALREADY_BUSY');
  if (d.status === 'volunteer_assigned') await unassign(id, { by: req.user._id, reason: 'admin_reassigned', lookForNext: !volunteer });
  if (volunteer) {
    try {
      await assignVolunteer(id, volunteer, req.user._id);
      await notify(volunteer._id, 'offer_volunteer', { title: d.title, km: 0 }, `/app/donations/${id}`);
    } catch (err) { await offerToNextVolunteer(id); throw err; }
  } else if (d.status === 'accepted') {
    await Offer.updateMany({ donation: id, kind: 'volunteer', status: 'pending' }, { status: 'withdrawn' });
    await offerToNextVolunteer(id);
  }
  await audit(req, 'donation.reassign', { type: 'Donation', id: d._id, before: { volunteer: d.volunteer }, after: { volunteer: volunteer?._id ?? null } });
  res.json({ ok: true });
});

// ---- Complaints
const complaintView = (c) => ({ id: String(c._id), category: c.category, description: c.description, evidence: c.evidence, status: c.status, resolution: c.resolution, createdAt: c.createdAt, raisedBy: display(c.raisedBy), against: display(c.against), donation: c.donation && { id: String(c.donation._id), title: c.donation.title } });
const cPop = [{ path: 'raisedBy', select: 'name email role ngo' }, { path: 'against', select: 'name email role ngo' }, { path: 'donation', select: 'title' }];
adminRouter.get('/complaints', validate({ query: z.object({ ...paging, status: z.enum(['open', 'investigating', 'upheld', 'dismissed']).optional() }) }), async (req, res) => {
  const { status, ...p } = req.valid.query;
  const r = await page(Complaint, status ? { status } : {}, { ...p, populate: cPop });
  res.json({ ...r, items: r.items.map(complaintView) });
});
const complaintUpdate = z.object({ status: z.enum(['investigating', 'upheld', 'dismissed']), resolution: z.string().trim().max(1000).optional() })
  .refine((v) => v.status === 'investigating' || v.resolution?.length >= 5, { path: ['resolution'], message: 'Explain the decision' });
adminRouter.patch('/complaints/:id', validate({ params: idParam, body: complaintUpdate }), async (req, res) => {
  const before = await Complaint.findOneAndUpdate({ _id: req.valid.params.id, status: { $in: ['open', 'investigating'] } }, req.valid.body);
  if (!before) throw conflict('This complaint is already closed', 'TOO_LATE');
  if (req.valid.body.status === 'upheld' && before.against) await addTrust(before.against, 'complaint_upheld', before.donation);
  await notify(before.raisedBy, 'complaint_updated', {}, '/app/complaints');
  await audit(req, 'complaint.update', { type: 'Complaint', id: before._id, before: { status: before.status }, after: req.valid.body });
  res.json({ complaint: complaintView(await Complaint.findById(before._id).populate(cPop)) });
});

// ---- Settings, audit log, reports
const weight = z.number().min(0).max(1);
const settingsBody = z.object({
  ngoOfferMinutes: z.number().int().min(1).max(60), volunteerOfferMinutes: z.number().int().min(1).max(60), urgentMinutes: z.number().int().min(15).max(720),
  maxMatchRadiusKm: z.number().min(1).max(100), co2ePerKg: z.number().min(0).max(50), waterLPerKg: z.number().min(0).max(20_000),
  weights: z.object({ distance: weight, time: weight, capacity: weight, trust: weight }).refine((w) => Object.values(w).some((n) => n > 0), 'At least one weight must be above zero'),
}).partial();
adminRouter.get('/settings', async (_req, res) => res.json({ settings: await getSettings() }));
adminRouter.patch('/settings', validate({ body: settingsBody }), async (req, res) => {
  const before = await getSettings();
  const settings = await saveSettings(req.valid.body);
  await audit(req, 'settings.update', { type: 'Setting', before, after: settings });
  res.json({ settings });
});
adminRouter.get('/audit-logs', validate({ query: z.object({ ...paging, action: z.string().trim().max(40).optional() }) }), async (req, res) => {
  const { action, ...p } = req.valid.query;
  const r = await page(AuditLog, action ? { action: new RegExp(`^${escapeRe(action)}`) } : {}, { ...p, populate: [{ path: 'admin', select: 'name' }] });
  res.json({ ...r, items: r.items.map((a) => ({ id: String(a._id), admin: a.admin?.name, action: a.action, targetType: a.targetType, targetId: a.targetId && String(a.targetId), before: a.before, after: a.after, ip: a.ip, at: a.createdAt })) });
});
adminRouter.get('/reports/:type.csv', validate({ params: z.object({ type: z.enum(Object.keys(REPORTS)) }), query: z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }) }), async (req, res) => {
  const { type } = req.valid.params;
  const { from, to } = req.valid.query;
  const range = from || to ? { createdAt: { ...(from && { $gte: from }), ...(to && { $lte: to }) } } : {};
  const [headers, rows] = await REPORTS[type](range);
  await audit(req, 'report.export', { type: 'Report', after: { type, rows: rows.length } });
  res.type('text/csv').attachment(`shareplate-${type}-${istDay()}.csv`).send(toCsv(headers, rows));
});
