const { v4: uuidv4 } = require('uuid');
const { backOff } = require('exponential-backoff');

module.exports = ({ logger }) => {
  const getUUID = () => uuidv4();

  const constructNetworkTokenId = () => uuidv4();

  const retryApi = (apiName, fn) => {
    return backOff(async () => fn, {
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
  };

  return {
    getUUID,
    retryApi,
  };
};
