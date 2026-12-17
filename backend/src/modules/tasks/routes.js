import { Router } from 'express';
import { DeliveryTask, Donation } from '../../models/index.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { idParam, validate } from '../../middleware/validate.js';
import { emitTo } from '../../realtime/io.js';
import { notFound } from '../../utils/errors.js';
import { POPULATE, toDetail } from '../donations/view.js';
import { unassign } from '../matching/service.js';
import { locationSchema } from '../users/schema.js';

export const tasksRouter = Router();
tasksRouter.use(authenticate, requireRole('volunteer'));

tasksRouter.get('/active', async (req, res) => {
  const id = req.user.volunteer.activeTask;
  const donation = id && await Donation.findOne({ task: id }).populate(POPULATE);
  res.json({ donation: donation ? await toDetail(donation, req.user) : null });
});

tasksRouter.get('/history', async (req, res) => {
  const tasks = await DeliveryTask.find({ volunteer: req.user._id, status: { $in: ['delivered', 'cancelled'] } }).sort('-createdAt').limit(50).populate('donation', 'title servings').lean();
  res.json({ tasks: tasks.map((t) => ({ id: String(t._id), status: t.status, pickedUpAt: t.pickedUpAt, deliveredAt: t.deliveredAt, createdAt: t.createdAt, title: t.donation?.title, servings: t.donation?.servings })) });
});

tasksRouter.post('/:id/location', validate({ params: idParam, body: locationSchema }), async (req, res) => {
  const p = { ...req.valid.body, at: new Date() };
  const task = await DeliveryTask.findOneAndUpdate(
    { _id: req.valid.params.id, volunteer: req.user._id, status: { $in: ['assigned', 'picked_up'] } },
    { $push: { routePoints: { $each: [p], $slice: -500 } } },
    { returnDocument: 'after' },
  ).populate('donation', 'donor ngo');
  if (!task) throw notFound('Active task');
  emitTo([task.donation.donor, task.donation.ngo], 'task:location', { donationId: String(task.donation._id), ...p });
  res.json({ ok: true });
});

tasksRouter.post('/:id/release', validate({ params: idParam }), async (req, res) => {
  const task = await DeliveryTask.findOne({ _id: req.valid.params.id, volunteer: req.user._id });
  if (!task) throw notFound('Task');
  await unassign(task.donation, { by: req.user._id, reason: 'volunteer_released', penalise: true });
  res.json({ ok: true });
});
