import multer from 'multer';
import { env } from '../config/env.js';

export const notFoundHandler = (_req, res) =>
  res.status(404).json({ error: { code: 'ROUTE_NOT_FOUND', message: 'This endpoint does not exist' } });

// Express recognises error handlers by their four arguments.
export function errorHandler(err, req, res, _next) {
  let { status = 500, code = 'SERVER_ERROR', message, details } = err;
  if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'This file is too large' : 'This upload could not be read';
  } else if (err.code === 11000) {
    status = 409;
    code = 'DUPLICATE';
    message = 'This already exists';
  } else if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    code = 'BAD_BODY';
    message = 'The request could not be read';
  }
  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.path}`, err);
    message = 'Something went wrong on our side. Please try again in a minute.';
    code = 'SERVER_ERROR';
    details = undefined;
  }
  if (res.headersSent) return res.end();
  res.status(status).json({ error: { code, message, ...details } });
}
