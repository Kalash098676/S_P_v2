import { Notification, User } from '../../models/index.js';
import { emitTo } from '../../realtime/io.js';

export const toNotification = (n) => ({ id: String(n._id), type: n.type, params: n.params ?? {}, link: n.link, readAt: n.readAt, createdAt: n.createdAt });

/**
 * Saves and pushes a notification. Only a type and its values are stored;
 * the app turns them into text, so they follow the reader's language.
 */
export async function notify(userIds, type, params = {}, link) {
  const ids = [...new Set([userIds].flat().filter(Boolean).map(String))];
  if (!ids.length) return;
  try {
    const docs = await Notification.insertMany(ids.map((user) => ({ user, type, params, link })));
    for (const d of docs) emitTo(d.user, 'notification:new', toNotification(d));
  } catch (err) {
    // A lost notification must not undo the status change that caused it.
    console.error('[notify]', type, err.message);
  }
}

export async function notifyAdmins(type, params, link) {
  const admins = await User.find({ role: 'admin', isActive: true }).distinct('_id');
  await notify(admins, type, params, link);
}
