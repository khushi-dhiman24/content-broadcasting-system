'use strict';

const ApiError = require('../utils/ApiError');

// Validates a single source (body | query | params) against a Joi schema.
// Reassigns the parsed value back so downstream handlers get coerced types.
const validate = (schema, source = 'body') => (req, _res, next) => {
  if (!schema) return next();
  const { value, error } = schema.validate(req[source], {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });
  if (error) {
    return next(
      ApiError.unprocessable(
        'Validation failed',
        error.details.map((d) => ({ path: d.path.join('.'), message: d.message })),
      ),
    );
  }
  req[source] = value;
  next();
};

module.exports = validate;
