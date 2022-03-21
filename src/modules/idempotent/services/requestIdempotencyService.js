const { define } = require('src/containerHelper');

module.exports = define('requestIdempotencyService', ({ requestIdempotencyRepository, logger }) => {
  const create = (data) => {
    logger.info(`Request stored in dynamo`);
    const dataObj = { requestId: data.requestId, payload: JSON.stringify(data.payload) };
    requestIdempotencyRepository.create(dataObj);
    logger.info(`RequestId ${data.requestId} captured initially`);
  };

  const getReponseByRequestId = async (requestId) => {
    const data = await requestIdempotencyRepository.findByRequestId(requestId);
    if (!data) {
      logger.info(`RequestId not captured initially`);
    }
    logger.info(`Request fetched from dynamo successfully`);
    return JSON.parse(data.attrs.payload);
  };

  return {
    create,
    getReponseByRequestId,
  };
});
