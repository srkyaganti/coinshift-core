const { define } = require('src/containerHelper');

module.exports = define(
  'eventService',
  ({
    logger,
    eventQueueService: { bindEmitterWithSQS, sendEventToSQS },
    CustomEvent,
    config: { aws, isEventServiceEnabled },
  }) => {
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
        getQueueName: () => aws.sqs.appEventSqsName,
        getEventType: () => 'APP_EVENT', // hardcore for now
      };
    })();

    const forwardEventToSQS = async (queueName, eventName, data, opts) =>
      sendEventToSQS(queueName, eventName, data, opts);

    const subscribeEvent = async function (eventNameOrEventArray, fn, opts) {
      const eventInstance = this.getEventInstance();
      const eventNameArray = Array.isArray(eventNameOrEventArray)
        ? eventNameOrEventArray
        : [eventNameOrEventArray];
      if (eventNameArray && eventNameArray.length) {
        Array(...eventNameArray).forEach(async (eventName) => {
          // fn.fnName = opts?.fnName || Symbol(eventName)
          const handlerOpt = {
            apply: async (...args) => {
              // logger.info(`eventName :: ${eventName}, ${console.time(eventName)}`)
              const result = await Reflect.apply(...args).catch((e) => {
                logger.info(
                  `eventName :: ${eventName}, args :: ${args} Error:: `,
                  e
                );
                throw e;
              });
              // logger.info(`eventName :: ${eventName}, ${console.timeEnd(eventName)}`)
              await eventInstance.emit(`${eventName}-done`);
              return result;
            },
          };
          const pFn = new Proxy(fn, handlerOpt);
          await eventInstance.subscribeEvent(eventName, pFn).catch((e) => {
            logger.info(
              `Failed to subscribe eventName :: ${eventName}, Error ::`,
              e
            );
          });
        });
      }
      return fn;
    };
    const subscribeToAppEvent = subscribeEvent.bind(appEventInstanceWrapper);

    const publishEvent = async function (eventName, data, opts) {
      const eventInstance = this.getEventInstance();
      const eventType = this.getEventType();
      logger.info(
        `Publishing Event :: ${eventName}, Type:: ${
          this.getEventType
        }, Data: ${JSON.stringify(data)}, opts: ${opts}`
      );
      if (opts?.isInternalEvent) {
        return eventInstance.publishEvent(eventName, data);
      }
      const messageReceipt = await forwardEventToSQS(
        this.getQueueName(),
        eventName,
        data,
        opts
      );
      return {
        messageId: messageReceipt?.MessageId,
      };
    };
    const publishAppEvent = publishEvent.bind(appEventInstanceWrapper);

    const publishFromAppQueue = async ({ eventName, data, opts }) => {
      const eventInstance = appEventInstanceWrapper.getEventInstance();
      if (opts?.executeAllSync) {
        const results = [];
        const listenersArry = eventInstance.rawListeners(eventName);
        if (listenersArry && listenersArry.length) {
          for await (const listenerWrapper of listenersArry) {
            const result = await listenerWrapper({ eventName, data }).catch(
              async (err) => {
                logger.error(
                  `${listenersArry.length}/${
                    listenersArry.indexOf(listenerWrapper) + 1
                  } :: AppEvent eventName ${eventName}, data :: ${JSON.stringify(
                    data
                  )}, Exec Sync Failed with :: fnName :: ${
                    listenerWrapper.name || null
                  } Error :: `,
                  err
                );
                throw err;
              }
            );
            logger.info(` Successfully Consumed ${eventName}`);
            results.push(result);
          }
          return results;
        }
        logger.warn(`No Listener Registered For ${eventName} App Event`);
      }
      return eventInstance.publishEvent(`${eventName}`, data);
    };
    const initAppEvents = async () => {
      if (isEventServiceEnabled && isEventServiceEnabled === 'true') {
        return bindEmitterWithSQS(publishFromAppQueue, aws.sqs.appEventSqsName);
      }
    };

    return {
      subscribeToAppEvent,
      publishAppEvent,
      initAppEvents,
    };
  }
);
