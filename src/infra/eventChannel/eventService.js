const { define } = require('src/containerHelper');

module.exports = define('eventService', ({ awsService, config: { aws }, logger }) => {
  const eventCallbackFns = new Map();

  const subscribeToAppEvent = (eventNames, callbackFns) => {
    logger.info(`Subscribing to app event: ${eventNames}`);
    (Array.isArray(eventNames) ? eventNames : [eventNames]).forEach((eventName) => {
      if (!eventCallbackFns.has(eventName)) {
        eventCallbackFns.set(eventName, []);
      }

      (Array.isArray(callbackFns) ? callbackFns : [callbackFns]).forEach((callbackFn) => {
        if (typeof callbackFn !== 'function') {
          throw new Error('callbackFn must be a function');
        }
        eventCallbackFns.get(eventName).push(callbackFn);
      });
    });
  };

  const publishAppEvent = async (eventNames, data) => {
    const messages = (Array.isArray(eventNames) ? eventNames : [eventNames]).map((eventName) => ({
      eventName,
      data,
    }));

    logger.info(`Publishing app event: ${JSON.stringify(messages)}`);
    await awsService.sendMessagesToQueue({ queueUrl: aws.sqs.appEventSqsUrl, messages });
  };

  const batchPublishAppEvents = async (batch) => {
    const messages = Array.isArray(batch) ? batch : [batch];
    await awsService.sendMessagesToQueue({ queueUrl: aws.sqs.appEventSqsUrl, messages });
  };

  const process = async ({ eventName, data }) => {
    if (!eventCallbackFns.has(eventName)) {
      return;
    }

    const callbackFns = eventCallbackFns.get(eventName);
    logger.info(`processing ${callbackFns.length} functions for event: ${eventName}`);
    for (const callbackFn of callbackFns) {
      await callbackFn({ eventName, data });
    }
  };

  const init = async () => {
    await awsService.registerSQSPolling({
      queueUrl: aws.sqs.appEventSqsUrl,
      callback: process,
    });
  };

  return {
    subscribeToAppEvent,
    publishAppEvent,
    batchPublishAppEvents,
    process,
    init,
  };
});
