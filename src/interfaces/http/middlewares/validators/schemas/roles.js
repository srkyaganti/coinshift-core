const Joi = require('joi');

module.exports = {
  createRole: Joi.object().keys({ role: Joi.string().required() }).required(),
  createResourceWithActions: Joi.array()
    .required()
    .items(
      Joi.object()
        .required()
        .keys({
          resourceName: Joi.string().required(),
          resourceActions: Joi.array().items(
            Joi.object()
              .required()
              .keys({
                actionName: Joi.string().required(),
                actionType: Joi.string().required(),
                allowedFields: Joi.array().items(Joi.string().required()).required(),
              })
          ),
        })
    ),
  assignResource: Joi.object().keys({
    resources: Joi.array().items(Joi.string().required()).required,
  }),
};
