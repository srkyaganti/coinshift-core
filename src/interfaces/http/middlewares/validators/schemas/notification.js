const Joi = require('joi');
const { notifications } = require('src/constants');

module.exports = {
  testNotification: Joi.object().required().keys({
    notificationName: Joi.string().required(),
    notificationType: Joi.string().required(),
    notificationData: Joi.object().required(),
  }),
  getNotifications: Joi.object().keys({
    renderType: Joi.string().optional(),
    notificationType: Joi.string()
      .valid(...Object.values(notifications.NOTIFICATION_TYPES))
      .optional(),
  }),
  publishNotificationSchema: Joi.object().keys({
    eventName: Joi.string().required(),
    notificationBody: Joi.object().required(),
  }),
};
