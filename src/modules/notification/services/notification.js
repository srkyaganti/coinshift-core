const { define } = require('src/containerHelper');
const expr = require('expression-eval');
const ejs = require('ejs');
const { clone } = require('ramda');

module.exports = define(
  'notificationService',
  ({
    pushNotificationService,
    notificationConfigService,
    logger,
    constants: { notifications },
    notificationLogService,
    notificationUtilService,
    slackNotificationService,
  }) => {
    const sendEmail = async (notificationName, notificationType, notificationData) => {};
    const sendSMS = async (notificationName, notificationConfig, notificationData) => {};
    const sendWhatsapp = async (notificationName, notificationType, notificationData) => {};
    const sendIVR = async (notificationName, notificationType, notificationData) => {};
    const sendSlackNotification = async (notificationName, notificationType, notificationConfig, notificationData) => {
      const nConfig = await notificationUtilService.parseConfig(notificationConfig, notificationData);
      const nVariables = clone(nConfig.variables);
      const messageData = await notificationUtilService.enrichSlackNotificationData(nVariables, notificationData);
      await slackNotificationService.sendNotification({ msg: messageData, notificationData });
    };

    // Method to send push notitification
    const sendPushNotification = async (notificationName, notificationType, notificationConfig, notificationData) => {
      let actionObject;
      logger.info(`Sending push notification. Notification name : ${notificationName} : notification Type : ${notificationType}`);
      const nConfig = await notificationUtilService.parseConfig(notificationConfig, notificationData);
      if (notificationConfig.actionConfig) {
        actionObject = await notificationUtilService.parseActionConfig(
          notificationConfig.actionConfig,
          notificationData,
          notificationName,
          notificationType
        );
      }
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
      logger.info(`Final Parsed Value config ${JSON.stringify(nconfigVariables)}`);
      if (nconfigVariables && nconfigVariables.userId) {
        const { connectionId } = nconfigVariables;
        await pushNotificationService.sendPushNotification(connectionId, notificationName, nConfig, notificationData, actionObject, message);
      } else {
        logger.error(`Push notification was not sent because userId was not available`);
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
        case 'slack':
          await sendSlackNotification(notificationName, notificationType, processedNotifConfig, notificationData);
          break;
        case 'push':
          await sendPushNotification(notificationName, notificationType, processedNotifConfig, notificationData);
          break;
        default:
          logger.info('no notification type found');
          break;
      }
    };

    const sendNotification = async (notificationName, notificationType, nData) => {
      let notificationTrackingId = null;
      // fetching notification config from notificaton config table based on notificaton name and type
      const notificationConfigs = await notificationConfigService.getNotificationConfigForNameType(notificationName, notificationType);
      const notificationData = clone(nData);
      const notificationLogContext = {
        receiverId: notificationData.userId || notificationData.user_id,
        organisationId: notificationData.organisationId || notificationData.organisation_id,
        payload: notificationData.payload,
        notificationName,
        notificationType,
      };
      // If no notification config found with specific name and type we record a entry in the notification log table with skipped status
      if (!notificationConfigs.length) {
        notificationLogContext.status = notifications.NOTIFICATION_STATUS.SKIPPED;
        notificationLogContext.subStatus = notifications.NOTIFICATION_SUB_STATUS.NO_CONFIG_FOUND;
        notificationLogContext.reason = notifications.REASONS.NO_CONFIG_FOUND;
        await notificationLogService.createNotificationLog(notificationLogContext);
        return;
      }

      logger.info(
        `notification log INIT : notfication Name : ${notificationName} : notification Type : ${notificationType} : notification data : ${JSON.stringify(
          notificationData
        )}`
      );
      try {
        notificationData.notificationLogContext = notificationLogContext;
        const notificationDataInitPayload = { ...notificationLogContext, status: notifications.NOTIFICATION_STATUS.INIT };
        const notificationLogCreated = await notificationLogService.createNotificationLog(notificationDataInitPayload);
        if (notificationLogCreated) {
          notificationTrackingId = notificationLogCreated.id;
          notificationData.notificationTrackingId = notificationTrackingId;
        }
      } catch (err) {
        logger.error(`Error while creating notification Log init ${err}`);
      }
      let isEligibleToSend = false;
      for (const i in notificationConfigs) {
        const ast = expr.parse(notificationConfigs[i].rule);
        isEligibleToSend = expr.eval(ast, notificationData);
        if (!isEligibleToSend) {
          continue;
        }
        logger.info(`Eligible rule found to send notfication : rule :  ${notificationConfigs[i].rule} `);
        logger.info(`notification log START : notfication Name : ${notificationName} : notification Type : ${notificationType} `);
        await sendNotificationAux(notificationName, notificationType, notificationConfigs[i].get({ plain: true }), notificationData);
      }
      if (!isEligibleToSend) {
        const updatedNotificationLogData = {
          status: notifications.NOTIFICATION_STATUS.SKIPPED,
          subStatus: notifications.NOTIFICATION_SUB_STATUS.NO_ELIGIBLE_RULE,
          reason: notifications.REASONS.NO_ELIGIBLE_RULE,
        };
        await notificationLogService.updateNotificationLogById(updatedNotificationLogData, notificationTrackingId);
      }
    };

    const publishNotification = async (notificationName, notificationType, notificationData) => {
      // TODO: enrich notification body
      const enrichedNotificationData = await notificationUtilService.enrichNotificationData(notificationData);

      return enrichedNotificationData;
    };

    return {
      sendNotification,
      publishNotification,
    };
  }
);
