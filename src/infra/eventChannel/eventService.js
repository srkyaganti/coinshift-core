const { define } = require('src/containerHelper');

module.exports = define(
  'eventService',
  ({ logger, eventQueueService: { bindEmitterWithSQS, sendEventToSQS }, CustomEvent, config: { aws, isEventServiceEnabled } }) => {
    const appEventInstanceWrapper = (() => {
      let _appEventInstance = null;
      return {
        getEventInstance: () => {
          if (_appEventInstance) {
            return _appEventInstance;
          }
          _appEventInstance = new CustomEvent();
          return _appEventInstance;
        },
        getQueueUrl: () => aws.sqs.appEventSqsUrl,
      };
    })();

    // eslint-disable-next-line no-unused-vars
    const subscribeEvent = async function (eventNameOrEventArray, fn) {
      const eventInstance = this.getEventInstance();
      const eventNameArray = Array.isArray(eventNameOrEventArray) ? eventNameOrEventArray : [eventNameOrEventArray];
      if (eventNameArray && eventNameArray.length) {
        Array(...eventNameArray).forEach(async (eventName) => {
          // fn.fnName = opts?.fnName || Symbol(eventName)
          const handlerOpt = {
            apply: async (...args) => {
              // logger.info(`eventName :: ${eventName}, ${console.time(eventName)}`)
              const result = await Reflect.apply(...args).catch((e) => {
                logger.info(`eventName :: ${eventName}, args :: ${args} Error:: `, e);
                throw e;
              });
              await eventInstance.emit(`${eventName}-done`);
              return result;
            },
          };
          const pFn = new Proxy(fn, handlerOpt);
          await eventInstance.subscribeEvent(eventName, pFn).catch((e) => {
            logger.info(`Failed to subscribe eventName :: ${eventName}, Error ::`, e);
          });
        });
      }
      return fn;
    };
    const subscribeToAppEvent = subscribeEvent.bind(appEventInstanceWrapper);

    const publishEvent = async function (eventName, data) {
      logger.info(`Publishing Event :: ${eventName}, Data: ${JSON.stringify(data)}`);
      const messageReceipt = await sendEventToSQS(this.getQueueUrl(), eventName, data);
      return { messageId: messageReceipt?.MessageId };
    };

    const publishAppEvent = publishEvent.bind(appEventInstanceWrapper);

    const publishFromAppQueue = async ({ eventName, data }) => {
      await appEventInstanceWrapper.getEventInstance().publishEvent(eventName, { data });
    };

    const initAppEvents = async () => {
      if (isEventServiceEnabled && isEventServiceEnabled === 'true') {
        bindEmitterWithSQS(publishFromAppQueue, aws.sqs.appEventSqsUrl);
      }
    };

    return {
      subscribeToAppEvent,
      publishAppEvent,
      initAppEvents,
    };
  }
);
