import { Router } from 'express';
import multer from 'multer';
import { env } from '../../config/env.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { uploadLimiter } from '../../middleware/rateLimit.js';
import { devFile, saveDocument, saveImage } from '../../services/storage.js';
import { documentTicket } from '../verification/routes.js';
import { badRequest, notFound } from '../../utils/errors.js';

const single = (mb) => multer({ storage: multer.memoryStorage(), limits: { fileSize: mb * 1024 * 1024, files: 1, fields: 5 } }).single('file');
const needFile = (req, _res, next) => next(req.file ? undefined : badRequest('Choose a file first', 'NO_FILE'));

export const uploadsRouter = Router();

if (!env.isProd) {
  uploadsRouter.get('/dev/:id', (req, res) => {
    const f = devFile(req.params.id);
    if (!f) throw notFound('File');
    res.type(f.type).send(f.buffer);
  });
}
uploadsRouter.use(authenticate, uploadLimiter);
uploadsRouter.post('/image', single(6), needFile, async (req, res) => res.status(201).json(await saveImage(req.file.buffer)));
uploadsRouter.post('/document', requireRole('ngo', 'volunteer'), single(8), needFile, async (req, res) => res.status(201).json({ ticket: documentTicket(req.user._id, await saveDocument(req.file.buffer)) }));
