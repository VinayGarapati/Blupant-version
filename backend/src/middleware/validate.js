import { AppError } from '../utils/errors.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', issues));
    }
    req[source] = parsed.data;
    return next();
  };
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!/^[a-fA-F0-9]{24}$/.test(String(value || ''))) {
      return next(new AppError(`Invalid identifier for ${paramName}`, 400, 'INVALID_ID'));
    }
    return next();
  };
}

