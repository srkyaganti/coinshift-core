const Joi = require('@hapi/joi');

module.exports = {
  createRole: Joi.object().keys({ role: Joi.string().required() }).required(),
  createResourceWithActions: Joi.array()
    .items(
      Joi.object()
        .keys({
          resourceName: Joi.string().required(),
          resourceActions: Joi.array().items(
            Joi.object()
              .keys({
                actionName: Joi.string().required(),
                actionType: Joi.string().required(),
                allowedFields: Joi.array().items(Joi.string().required()).required(),
              })
              .required()
          ),
        })
        .required()
    )
    .required(),
};
