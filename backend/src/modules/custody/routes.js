import { Router } from 'express';
import { z } from 'zod';
import { Donation, Rating } from '../../models/index.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { idParam, validate } from '../../middleware/validate.js';
import { conflict, forbidden } from '../../utils/errors.js';
import { photo } from '../donations/schema.js';
import { loadDonation } from '../donations/routes.js';
import { linkTo } from '../donations/status.js';
import { toDetail } from '../donations/view.js';
import { notify } from '../notifications/service.js';
import { addTrust } from '../trust/service.js';
import { locationSchema } from '../users/schema.js';
import { complete, custodyCode, deliver, loadTask, pickup } from './service.js';

const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');
const proof = { photo: z.string('Add a photo').pipe(photo), method: z.enum(['otp', 'qr']).default('otp'), location: locationSchema.optional() };

export const custodyRouter = Router();
custodyRouter.use(authenticate);

/** Only the person handing over (donor) or receiving (NGO) may see a code. */
custodyRouter.get('/:id/custody/code', validate({ params: idParam }), async (req, res) => {
  const { donation: d, rel } = await loadDonation(req.valid.params.id, req.user);
  const step = { donor: 'pickup', ngo: 'delivery' }[rel];
  if (!step) throw forbidden();
  if (d.status !== (step === 'pickup' ? 'volunteer_assigned' : 'picked_up')) throw conflict('There is no code for this step right now', 'NO_CODE');
  const value = custodyCode(await loadTask(d), step);
  res.set('Cache-Control', 'no-store');
  res.json({ step, code: value, qr: `SHAREPLATE:${d._id}:${step}:${value}` });
});

const act = (path, schema, role, fn) => custodyRouter.post(`/:id/custody/${path}`, requireRole(role), validate({ params: idParam, body: z.object(schema) }), async (req, res) => {
  const { donation, rel } = await loadDonation(req.valid.params.id, req.user);
  if (rel !== role) throw forbidden();
  await fn(donation, req.user, req.valid.body);
  const fresh = await loadDonation(donation._id, req.user);
  res.json({ donation: await toDetail(fresh.donation, req.user) });
});
act('pickup', { ...proof, code }, 'volunteer', pickup);
act('delivery', { ...proof, code: code.optional() }, 'volunteer', deliver);
act('complete', { photo: photo.optional() }, 'ngo', complete);

const rating = z.object({ to: z.enum(['donor', 'ngo', 'volunteer']), stars: z.number('Choose 1 to 5 stars').int().min(1).max(5), comment: z.string().trim().max(300).optional() });
custodyRouter.post('/:id/ratings', validate({ params: idParam, body: rating }), async (req, res) => {
  const d = await Donation.findById(req.valid.params.id);
  const mine = d && ['donor', 'ngo', 'volunteer'].find((r) => String(d[r]) === String(req.user._id));
  const { to, stars, comment } = req.valid.body;
  if (!mine) throw forbidden();
  if (d.status !== 'completed' || !d[to] || to === mine) throw conflict('You cannot rate this', 'CANNOT_RATE');
  await Rating.create({ donation: d._id, from: req.user._id, to: d[to], stars, comment });
  await addTrust(d[to], `rating_${stars}`, d._id);
  await notify(d[to], 'rated', { title: d.title, stars }, linkTo(d));
  res.status(201).json({ ok: true });
});
