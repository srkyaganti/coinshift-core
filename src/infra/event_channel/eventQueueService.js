const { define } = require('src/containerHelper');

module.exports = define('eventQueueService', ({ awsService }) => {
  const bindEmitterWithSQS = async (eventPublisher, queueName) =>
    awsService.registerSQSPooling(eventPublisher, queueName);
  const sendEventToSQS = async (queueName, eventName, data, opts) =>
    awsService.sendToQueue(queueName, { eventName, data }, opts);
  return {
    bindEmitterWithSQS,
    sendEventToSQS,
  };
});
