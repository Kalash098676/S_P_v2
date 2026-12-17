import { Router } from 'express';
import { z } from 'zod';
import { countable } from '../../config/demo.js';
import { Fridge } from '../../models/index.js';
import { authenticate, requireApproved, requireRole } from '../../middleware/auth.js';
import { idParam, validate } from '../../middleware/validate.js';
import { audit } from '../../services/audit.js';
import { notFound } from '../../utils/errors.js';
import { distanceKm, point } from '../../utils/geo.js';
import { photo } from '../donations/schema.js';
import { locationSchema, text } from '../users/schema.js';

const STATUS = z.enum(['stocked', 'low', 'empty', 'out_of_service']);
const view = (f, from) => {
  const last = f.updates?.at(-1);
  return {
    id: String(f._id), name: f.name, address: f.address, lng: f.location.coordinates[0], lat: f.location.coordinates[1], status: f.status, isActive: f.isActive,
    lastUpdate: last && { status: last.status, photo: last.photo, at: last.at },
    ...(from && { km: Number(distanceKm(from, f.location.coordinates).toFixed(1)) }),
  };
};

export const fridgesRouter = Router();
fridgesRouter.use(authenticate);
fridgesRouter.get('/', async (req, res) => {
  const here = req.user.location?.coordinates;
  const list = (await Fridge.find(req.user.role === 'admin' ? {} : { isActive: true, ...countable() }).limit(500).lean()).map((f) => view(f, here));
  res.json({ fridges: list.sort((a, b) => (a.km ?? 0) - (b.km ?? 0)) });
});
fridgesRouter.get('/:id', validate({ params: idParam }), async (req, res) => {
  const f = await Fridge.findById(req.valid.params.id).lean();
  if (!f) throw notFound('Fridge');
  res.json({ fridge: { ...view(f), updates: f.updates.slice(-20).reverse().map(({ status, photo: p, at }) => ({ status, photo: p, at })) } });
});
fridgesRouter.post('/:id/updates', requireRole('volunteer'), requireApproved, validate({ params: idParam, body: z.object({ status: STATUS, photo: z.string('Add a photo').pipe(photo) }) }), async (req, res) => {
  const { status, photo: p } = req.valid.body;
  const f = await Fridge.findOneAndUpdate({ _id: req.valid.params.id, isActive: true }, { status, $push: { updates: { $each: [{ status, photo: p, by: req.user._id }], $slice: -100 } } }, { returnDocument: 'after' }).lean();
  if (!f) throw notFound('Fridge');
  res.status(201).json({ fridge: view(f) });
});

export const adminFridgesRouter = Router();
const body = z.object({ name: text(3, 100, 'Name the fridge'), address: text(3, 250, 'Enter the address'), location: locationSchema });
adminFridgesRouter.post('/', validate({ body }), async (req, res) => {
  const { location, ...rest } = req.valid.body;
  const f = await Fridge.create({ ...rest, location: point(location.lng, location.lat) });
  await audit(req, 'fridge.create', { type: 'Fridge', id: f._id, after: rest });
  res.status(201).json({ fridge: view(f) });
});
adminFridgesRouter.patch('/:id', validate({ params: idParam, body: body.partial().extend({ isActive: z.boolean().optional(), status: STATUS.optional() }) }), async (req, res) => {
  const { location, ...rest } = req.valid.body;
  const before = await Fridge.findByIdAndUpdate(req.valid.params.id, { ...rest, ...(location && { location: point(location.lng, location.lat) }) });
  if (!before) throw notFound('Fridge');
  await audit(req, 'fridge.update', { type: 'Fridge', id: before._id, before: { name: before.name, status: before.status, isActive: before.isActive }, after: rest });
  res.json({ fridge: view(await Fridge.findById(before._id).lean()) });
});
