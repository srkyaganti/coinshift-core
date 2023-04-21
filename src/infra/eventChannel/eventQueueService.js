const { define } = require('src/containerHelper');

module.exports = define('eventQueueService', ({ awsService }) => {
  const bindEmitterWithSQS = awsService.registerSQSPooling;
  const sendEventToSQS = async (queueUrl, eventName, data, opts) => awsService.sendToQueue(queueUrl, { eventName, data }, opts);
  return {
    bindEmitterWithSQS,
    sendEventToSQS,
  };
});
