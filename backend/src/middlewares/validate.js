/**
 * Request validation via Zod.
 *
 * validate({ body, params, query }) parses each present section and REPLACES
 * req.<section> with the parsed (coerced, stripped) value, so controllers only
 * ever see validated input. A failure raises a ValidationError whose details
 * are a flat field -> messages map (safe to return to the client).
 *
 * Note: Express 4's req.query is a getter; we assign to req.validatedQuery to
 * avoid "cannot set property" issues across versions, while body/params are
 * replaced in place.
 */
import { ValidationError } from '../lib/errors.js';

function formatZodError(error) {
  const fieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '(root)';
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}

export function validate(schemas) {
  return function validator(req, _res, next) {
    try {
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) req.validatedQuery = schemas.query.parse(req.query);
      if (schemas.body) req.body = schemas.body.parse(req.body);
      next();
    } catch (err) {
      if (err?.name === 'ZodError') {
        next(new ValidationError('Request validation failed', formatZodError(err)));
        return;
      }
      next(err);
    }
  };
}

export default validate;
