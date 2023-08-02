const { define } = require('src/containerHelper');

module.exports = define('postcardClient', ({ notificationMsgFactory, postcardNotificationSender }) => {
  const notifyTransactionStateProgressed = async ({ transactionInfo, user }) => {
    const message = await notificationMsgFactory.generateTransactionNotificationMsg({ transactionInfo, user });
    await postcardNotificationSender.publish(message.notificationType, message);
    return message;
  };
  return {
    notifyTransactionStateProgressed,
  };
});
