const Joi = require('joi');

module.exports = {
  testNotification: Joi.object().required().keys({
    notificationName: Joi.string().required(),
    notificationType: Joi.string().required(),
    notificationData: Joi.object().required(),
  }),
};
