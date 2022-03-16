const { define } = require('src/containerHelper');
const expr = require('expression-eval');
const ejs = require('ejs');
const _ = require('lodash');

module.exports = define(
  'notificationService',
  ({
    pushNotificationService,
    notificationConfigService,
    logger,
    constants: { notifications },
    notificationLogsService,
    notificationUtilService,
  }) => {
    const sendNotification = async (notificationName, notificationType, nData) => {
      let notificationTrackingId = null;
      // fetching notification config from notificaton config table based on notificaton name and type
      let notificationConfigs = await notificationConfigService.getNotificationConfigForNameType(notificationName, notificationType);
      let notificationData = _.cloneDeep(nData);
      let notificationLogContext = {
        recieverId: notificationData.userId || notificationData.user_id,
        organisationId: notificationData.organisationId || notificationData.organisation_id,
        notificationName: notificationName,
        notificationType: notificationType,
      };
      // If no notification config found with specific name and type we record a entry in the notification log table with skipped status
      if (!notificationConfigs.length) {
        notificationLogContext.status = notifications.NOTIFICATION_STATUS.SKIPPED;
        notificationLogContext.subStatus = notifications.NOTIFICATION_SUB_STATUS.NO_CONFIG_FOUND;
        notificationLogContext.reason = notifications.REASONS.NO_CONFIG_FOUND;
        await notificationLogsService.createNotificationLog(notificationLogContext);
        return;
      }

      logger.info(
        `notification log INIT : notfication Name : ${notificationName} : notification Type : ${notificationType} : notification data : ${JSON.stringify(
          notificationData
        )}`
      );
      try {
        notificationData['notificationLogContext'] = notificationLogContext;
        let notificationDataInitPayload = { ...notificationLogContext, status: notifications.NOTIFICATION_STATUS.INIT };
        const notificationLogCreated = await notificationLogsService.createNotificationLog(notificationDataInitPayload);
        if (notificationLogCreated) {
          notificationTrackingId = notificationLogCreated.id;
          notificationData['notificationTrackingId'] = notificationTrackingId;
        }
      } catch (err) {
        logger.error(`Error while creating notification Log init ${err}`);
      }
      let isEligibleToSend = false;
      for (let i in notificationConfigs) {
        const ast = expr.parse(notificationConfigs[i].rule);
        isEligibleToSend = expr.eval(ast, notificationData);
        console.log('isEligibleToSend', isEligibleToSend);
        if (!isEligibleToSend) {
          continue;
        }
        logger.info(`Eligible rule found to send notfication : rule :  ${notificationConfigs[i].rule} `);
        await sendNotificationAux(notificationName, notificationType, notificationConfigs[i].get({ plain: true }), notificationData);
      }
      if (!isEligibleToSend) {
        let updatedNotificationLogData = {
          status: notifications.NOTIFICATION_STATUS.SKIPPED,
          subStatus: notifications.NOTIFICATION_SUB_STATUS.NO_ELIGIBLE_RULE,
          reason: notifications.REASONS.NO_ELIGIBLE_RULE,
        };
        return notificationLogsService.updateNotificationLogById(updatedNotificationLogData, notificationTrackingId);
      }
    };

    // Based on the notificaiton type call the respective method.
    const sendNotificationAux = async (notificationName, notificationType, processedNotifConfig, notificationData) => {
      switch (notificationType) {
        case 'email':
          await sendEmail(notificationName, processedNotifConfig, notificationData);
          break;
        case 'sms':
          await sendSMS(notificationName, processedNotifConfig, notificationData);
          break;
        case 'ivr':
          await sendIVR(notificationName, processedNotifConfig, notificationData);
          break;
        case 'whatsapp':
          await sendWhatsapp(notificationName, processedNotifConfig, notificationData);
          break;
        case 'push':
          await sendPushNotification(notificationName, notificationType, processedNotifConfig, notificationData);
      }
    };

    const sendEmail = async (notificationName, notificationType, notificationData) => {};
    const sendSMS = async (notificationName, notificationConfig, notificationData) => {};
    const sendWhatsapp = async (notificationName, notificationType, notificationData) => {};
    const sendIVR = async (notificationName, notificationType, notificationData) => {};

    // Method to send push notitification
    const sendPushNotification = async (notificationName, notificationType, notificationConfig, notificationData) => {
      logger.info(`Sending push notification. Notification name : ${notificationName} : notification Type : ${notificationType}`);
      const nConfig = await notificationUtilService.parseConfig(notificationConfig, notificationData);
      let message = '';
      let nconfigVariables;
      if (nConfig.variables && notificationConfig && notificationConfig.template) {
        nconfigVariables = nConfig.variables;
        logger.info(
          `notificationConfig.template value : ${notificationConfig.template}, nconfig.variables value : ${JSON.stringify(nConfig.variables)}`
        );
        message = ejs.render(notificationConfig.template, nconfigVariables);
      } else {
        logger.info(
          `nconfig.variables or template not found while sending push notification. Notification name : ${notificationName} : notificationConfig.template : ${notificationConfig.template} : nConfig.variables : ${nConfig.variables}`
        );
      }
      // check for connection Id in the notification data if it is not there than we wont be able to send push notifications.
      if (nconfigVariables && nconfigVariables.connectionId) {
        let response;
        try {
          const connectionId = nconfigVariables.connectionId;
          response = await pushNotificationService.sendPushNotification(connectionId, message, notificationName, nConfig, notificationData);
        } catch (e) {
          throw e;
        }
      } else {
        logger.error(`Push notification was not sent beacuse connectionId was not available`);
      }
    };

    return {
      sendNotification,
    };
  }
);
