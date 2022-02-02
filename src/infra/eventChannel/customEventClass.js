const { EventEmitter, captureRejectionSymbol } = require('events');

module.exports = () => {
  class CustomEvent extends EventEmitter {
    constructor() {
      super({ captureRejections: true });
    }

    [captureRejectionSymbol](err, event, ...args) {
      console.log('Rejection happened for ', event, 'with', err, ...args);
    }

    async publishEvent(eventName, message) {
      this.emit(eventName, message);
    }

    async subscribeEvent(eventName, fn) {
      this.on(eventName, fn);
    }

    async unsubscribeEvent(eventName, fn) {
      this.off(eventName, fn);
    }
  }

  return CustomEvent;
};
