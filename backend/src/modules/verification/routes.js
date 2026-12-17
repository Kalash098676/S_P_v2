import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { Verification } from '../../models/index.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { badRequest } from '../../utils/errors.js';
import { text } from '../users/schema.js';
import { MAX_REJECTIONS, submit, submitState } from './service.js';

/** Proves a document was uploaded by this user, so ids cannot be swapped. */
export const documentTicket = (userId, doc) => jwt.sign({ ...doc, uid: String(userId), use: 'doc' }, env.JWT_SECRET, { expiresIn: '2h' });
function readTicket(ticket, userId) {
  try {
    const { publicId, format, resourceType, uid, use } = jwt.verify(ticket, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (use === 'doc' && uid === String(userId)) return { publicId, format, resourceType };
  } catch { /* reported below */ }
  throw badRequest('Please upload the documents again', 'BAD_DOCUMENT');
}

export const toOwnView = (v) => ({
  status: v?.status ?? 'none',
  reason: v?.reason,
  submittedAt: v?.submittedAt,
  canResubmitAt: v?.canResubmitAt,
  rejectionsLeft: MAX_REJECTIONS - (v?.rejectionCount ?? 0),
  documents: (v?.documents ?? []).map(({ label, format }) => ({ label, format })),
  ...submitState(v),
});

export const verificationRouter = Router();
verificationRouter.use(authenticate, requireRole('ngo', 'volunteer'));

verificationRouter.get('/me', async (req, res) => res.json({ verification: toOwnView(await Verification.findOne({ user: req.user._id }).lean()) }));

const body = z.object({
  registrationNo: text(3, 60, 'Enter the registration number').optional(),
  documents: z.array(z.object({ label: z.enum(['registration', 'identity', 'address', 'licence', 'other']), ticket: z.string().max(2000) })).min(1, 'Add at least one document').max(5),
});
verificationRouter.post('/', validate({ body }), async (req, res) => {
  const { registrationNo, documents } = req.valid.body;
  const docs = documents.map((d) => ({ label: d.label, ...readTicket(d.ticket, req.user._id) }));
  if (req.user.role === 'ngo') {
    if (!registrationNo && !req.user.ngo.registrationNo) throw badRequest('Please check the highlighted fields', 'VALIDATION_ERROR', { fields: { registrationNo: 'Enter the registration number' } });
    if (registrationNo) { req.user.ngo.registrationNo = registrationNo; await req.user.save(); }
  }
  res.status(201).json({ verification: toOwnView(await submit(req.user, docs)) });
});
