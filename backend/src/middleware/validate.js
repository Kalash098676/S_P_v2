import { z } from 'zod';
import { badRequest } from '../utils/errors.js';

// Missing fields read as a person would say it, not as a type error.
z.config({ customError: (i) => (i.code === 'invalid_type' && i.input === undefined ? 'This is required' : undefined) });

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const idParam = z.object({ id: objectId });

/** Parsed input lands on req.valid; handlers never read raw req.body/query. */
export const validate = (schemas) => (req, _res, next) => {
  req.valid = {};
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const fields = {};
      for (const i of result.error.issues) fields[i.path.join('.') || part] ??= i.message;
      return next(badRequest('Please check the highlighted fields', 'VALIDATION_ERROR', { fields }));
    }
    req.valid[part] = result.data;
  }
  next();
};
