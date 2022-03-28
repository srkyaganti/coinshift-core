const Joi = require('joi');

module.exports = {
  listUsers: Joi.object().optional().keys({
    name: Joi.string().optional(),
    email: Joi.string().optional(),
    role: Joi.string().optional(),
    status: Joi.string().optional(),
  }),
};
