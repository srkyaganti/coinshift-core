const Joi = require('joi');

module.exports = {
  createTags: Joi.object()
    .required()
    .keys({
      tags: Joi.array().required().items(Joi.string().required()),
    }),
};
