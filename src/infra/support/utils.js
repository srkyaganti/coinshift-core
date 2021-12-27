const { v4: uuidv4 } = require('uuid');
const { backOff } = require('exponential-backoff');

module.exports = ({ logger }) => {
  const getUUID = () => uuidv4();

  const chunk = (items, size = 1000) => {
    const chunks = [];
    // eslint-disable-next-line no-param-reassign
    items = [].concat(...items);
    while (items.length) {
      chunks.push(items.splice(0, size));
    }

    return chunks;
  };

  const pagination = (page, pageSize) => {
    const offset = (page - 1) * pageSize;
    const limit = offset + pageSize;
    return {
      offset,
      limit,
    };
  };

  const retryApi = (apiName, fn) =>
    backOff(async () => fn, {
      jitter: 'full',
      numOfAttempts: 3,
      startingDelay: 1,
      retry: async (e, attemptNumber) => {
        logger.error(
          `${apiName} API failed with exception: ${e}, attemptNumber: ${attemptNumber}`
        );
        return true;
      },
    });

  return {
    chunk,
    getUUID,
    retryApi,
    pagination,
  };
};
