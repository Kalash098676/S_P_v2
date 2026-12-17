import { Router } from 'express';
import { z } from 'zod';
import { Complaint, Donation } from '../../models/index.js';
import { authenticate } from '../../middleware/auth.js';
import { idParam, objectId, validate } from '../../middleware/validate.js';
import { badRequest, forbidden, notFound } from '../../utils/errors.js';
import { photo } from '../donations/schema.js';
import { notifyAdmins } from '../notifications/service.js';
import { text } from '../users/schema.js';

export const complaintsRouter = Router();
complaintsRouter.use(authenticate);

const view = (c) => ({ id: String(c._id), category: c.category, description: c.description, evidence: c.evidence, status: c.status, resolution: c.resolution, createdAt: c.createdAt, donation: c.donation && { id: String(c.donation._id), title: c.donation.title }, against: c.against?.ngo?.orgName ?? c.against?.name });
const POP = [{ path: 'donation', select: 'title' }, { path: 'against', select: 'name ngo.orgName' }];

const body = z.object({
  donationId: objectId.optional(),
  against: z.enum(['donor', 'ngo', 'volunteer']).optional(),
  category: z.enum(['food_quality', 'no_show', 'behaviour', 'wrong_info', 'other'], 'Choose what went wrong'),
  description: text(10, 1500, 'Tell us a little more (at least 10 characters)'),
  evidence: z.array(photo).max(4).default([]),
});
complaintsRouter.post('/', validate({ body }), async (req, res) => {
  const { donationId, against, ...rest } = req.valid.body;
  let target;
  if (donationId) {
    const d = await Donation.findById(donationId);
    if (!d || ![d.donor, d.ngo, d.volunteer].some((u) => String(u) === String(req.user._id))) throw forbidden('You can only report a rescue you were part of');
    target = against && d[against];
    if (against && (!target || String(target) === String(req.user._id))) throw badRequest('Choose someone else on this rescue', 'VALIDATION_ERROR', { fields: { against: 'Choose someone else on this rescue' } });
  }
  const c = await Complaint.create({ ...rest, raisedBy: req.user._id, donation: donationId, against: target });
  await notifyAdmins('admin_complaint', { name: req.user.ngo?.orgName ?? req.user.name }, '/app/admin/complaints');
  res.status(201).json({ complaint: view(await c.populate(POP)) });
});
complaintsRouter.get('/', async (req, res) => {
  const list = await Complaint.find({ raisedBy: req.user._id }).sort('-createdAt').limit(50).populate(POP);
  res.json({ complaints: list.map(view) });
});
complaintsRouter.get('/:id', validate({ params: idParam }), async (req, res) => {
  const c = await Complaint.findOne({ _id: req.valid.params.id, raisedBy: req.user._id }).populate(POP);
  if (!c) throw notFound('Complaint');
  res.json({ complaint: view(c) });
});
