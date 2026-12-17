export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
export const badRequest = (m, code = 'BAD_REQUEST', d) => new ApiError(400, code, m, d);
export const unauthorized = (m = 'Please log in to continue', code = 'UNAUTHORIZED') => new ApiError(401, code, m);
export const forbidden = (m = 'You do not have access to this', code = 'FORBIDDEN') => new ApiError(403, code, m);
export const notFound = (what = 'Item') => new ApiError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (m, code = 'CONFLICT') => new ApiError(409, code, m);
