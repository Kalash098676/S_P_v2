import { Router } from 'express';
import { z } from 'zod';
import { Notification } from '../../models/index.js';
import { authenticate } from '../../middleware/auth.js';
import { idParam, validate } from '../../middleware/validate.js';
import { toNotification } from './service.js';

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

const unread = (user) => Notification.countDocuments({ user: user._id, readAt: null });

notificationsRouter.get('/', validate({ query: z.object({ before: z.coerce.date().optional(), limit: z.coerce.number().int().min(1).max(50).default(20) }) }), async (req, res) => {
  const { before, limit } = req.valid.query;
  const list = await Notification.find({ user: req.user._id, ...(before && { createdAt: { $lt: before } }) }).sort('-createdAt').limit(limit + 1).lean();
  res.json({ notifications: list.slice(0, limit).map(toNotification), hasMore: list.length > limit, unread: await unread(req.user) });
});
notificationsRouter.get('/unread-count', async (req, res) => res.json({ unread: await unread(req.user) }));
notificationsRouter.patch('/read-all', async (req, res) => {
  await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
  res.json({ unread: 0 });
});
notificationsRouter.patch('/:id/read', validate({ params: idParam }), async (req, res) => {
  await Notification.updateOne({ _id: req.valid.params.id, user: req.user._id, readAt: null }, { readAt: new Date() });
  res.json({ unread: await unread(req.user) });
});
