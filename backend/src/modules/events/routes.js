import { Router } from 'express';
import { z } from 'zod';
import { Event } from '../../models/index.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { idParam, validate } from '../../middleware/validate.js';
import { conflict, notFound } from '../../utils/errors.js';
import { point } from '../../utils/geo.js';
import { MIN } from '../../utils/time.js';
import { locationSchema, text } from '../users/schema.js';

export const eventsRouter = Router();
eventsRouter.use(authenticate, requireRole('donor'));

const view = (e) => ({ id: String(e._id), name: e.name, type: e.type, guests: e.guests, foodType: e.foodType, startsAt: e.startsAt, endsAt: e.endsAt, address: e.address, location: { lng: e.location.coordinates[0], lat: e.location.coordinates[1] }, status: e.status, alertedCount: e.alertedCount, donationId: e.donation && String(e.donation) });
const body = z.object({
  name: text(2, 100, 'Name the event'),
  type: z.enum(['wedding', 'function', 'corporate', 'festival', 'other'], 'Choose a type'),
  guests: z.number('Enter how many guests you expect').int().min(5, 'At least 5 guests').max(50_000),
  foodType: z.enum(['veg', 'nonveg', 'egg']).default('veg'),
  startsAt: z.coerce.date('Choose a date and time'),
  endsAt: z.coerce.date('Choose a date and time'),
  address: text(5, 250, 'Enter the address'),
  location: locationSchema,
});
const checkTimes = (v, ctx) => {
  if (v.endsAt <= v.startsAt) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'The event must end after it starts' });
  if (v.endsAt < Date.now() + 10 * MIN) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Choose a time in the future' });
};

eventsRouter.get('/', async (req, res) => res.json({ events: (await Event.find({ donor: req.user._id }).sort('-endsAt').limit(50).lean()).map(view) }));
eventsRouter.post('/', validate({ body: body.superRefine(checkTimes) }), async (req, res) => {
  const { location, ...rest } = req.valid.body;
  const e = await Event.create({ ...rest, demo: req.user.demo, donor: req.user._id, location: point(location.lng, location.lat) });
  res.status(201).json({ event: view(e) });
});

const own = async (req) => {
  const e = await Event.findOne({ _id: req.valid.params.id, donor: req.user._id });
  if (!e) throw notFound('Event');
  return e;
};
eventsRouter.get('/:id', validate({ params: idParam }), async (req, res) => res.json({ event: view(await own(req)) }));
eventsRouter.patch('/:id', validate({ params: idParam, body: body.superRefine(checkTimes) }), async (req, res) => {
  const e = await own(req);
  if (e.status !== 'scheduled') throw conflict('Alerts were already sent, so this can no longer change', 'TOO_LATE');
  const { location, ...rest } = req.valid.body;
  e.set({ ...rest, location: point(location.lng, location.lat) });
  await e.save();
  res.json({ event: view(e) });
});
eventsRouter.post('/:id/cancel', validate({ params: idParam }), async (req, res) => {
  const e = await own(req);
  if (!['scheduled', 'alerted'].includes(e.status)) throw conflict('This event is already closed', 'TOO_LATE');
  e.status = 'cancelled';
  await e.save();
  res.json({ event: view(e) });
});
